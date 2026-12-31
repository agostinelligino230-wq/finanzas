import { useCallback, useEffect, useMemo, useState } from "react";
import { analizar, errorDelAsistente, limiteFromRow, type Limite, type LimiteRow } from "../../../shared/asistente";
import { currentCycle } from "../../../shared/cobro";
import { metasConMovimientos } from "../../../shared/ahorro";
import { todayISO } from "../../../shared/format";
import { getInflacion, type Inflacion } from "../../../shared/inflacion";
import { toast } from "../components/Toast";
import { useCards } from "./cards";
import { useCategories } from "./categories";
import { useMiCobro } from "./cobro";
import { useCuentas } from "./cuentas";
import { useFixed } from "./fixed";
import { useMovements } from "./movements";
import { useSavings } from "./savings";
import { createStore } from "./store";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";
// El motor (cuentas y alertas) es el mismo que usa la web (shared/asistente.ts).
export * from "../../../shared/asistente";

export type Mensaje = { rol: "persona" | "asistente"; texto: string };
// ia: null mientras no se sabe, o si la base no tiene la migración 016 (entonces el chat no se ofrece).
// avisos: que el servidor mande avisos del asistente. ingreso: lo que dijo que le entra por mes. repaso: el aviso de las 22 (null: todavía no se sabe).
type Ajustes = { limites: Limite[]; ia: boolean | null; avisos: boolean; ingreso: number | null; repaso: boolean | null };
const ajustes = createStore<Ajustes>({ limites: [], ia: null, avisos: true, ingreso: null, repaso: null });
const inflacionStore = createStore<Inflacion | null>(null);
// La charla dura lo que dure la app abierta: no se guarda en ningún lado.
const charlas = createStore<Mensaje[]>([]);
export const useCharla = (userId: string) => [charlas.useValue(userId), (mensajes: Mensaje[]) => charlas.set(userId, () => mensajes)] as const;

export function useAsistente(userId: string) {
  const today = todayISO();
  const cobro = useMiCobro(userId);
  const movements = useMovements(userId);
  const { categories } = useCategories(userId);
  const fixed = useFixed(userId, currentCycle(cobro, today));
  const { cards, items, statements, payments, reload: reloadCards } = useCards(userId);
  const { limites, ia, avisos, ingreso, repaso } = ajustes.useValue(userId);
  const savings = useSavings(userId);
  const { metas, sinMeta } = useMemo(() => metasConMovimientos(savings.goals, movements.movements, cobro), [savings.goals, movements.movements, cobro]);
  const inflacion = inflacionStore.useValue("todos");
  const cuentas = useCuentas(userId, movements.all, cobro);
  const { plata } = cuentas;
  const [refreshing, setRefreshing] = useState(false);

  const loadAjustes = useCallback(async () => {
    if (!supabase) return;
    const [limits, settings, income, review] = await Promise.all([
      supabase.from("spending_limits").select("category, amount"),
      supabase.from("user_settings").select("assistant_ai, assistant_alerts").maybeSingle(),
      supabase.from("user_settings").select("monthly_income").maybeSingle(), // Aparte, por si falta la migración 018.
      supabase.from("user_settings").select("daily_review").maybeSingle(), // Y esta, por si falta la 022.
    ]);
    ajustes.set(userId, (current) => ({
      limites: limits.error ? current.limites : ((limits.data ?? []) as LimiteRow[]).map(limiteFromRow),
      ia: settings.error ? current.ia : Boolean(settings.data?.assistant_ai),
      avisos: settings.error ? current.avisos : settings.data?.assistant_alerts !== false,
      ingreso: income.error ? current.ingreso : income.data?.monthly_income ? Number(income.data.monthly_income) : null,
      repaso: review.error ? current.repaso : review.data?.daily_review !== false,
    }));
  }, [userId]);

  const vuelta = useVuelta();
  useEffect(() => { loadAjustes(); }, [loadAjustes, vuelta]);
  // Mientras llega la inflación, o si no se pudo traer, se compara sin ajustar.
  useEffect(() => { getInflacion().then((data) => { if (data) inflacionStore.set("todos", () => data); }); }, []);

  const analisis = useMemo(() => analizar({ movements: movements.all, categories, fijos: fixed.rows, tarjetas: { cards, items, statements, payments }, limites, cobro, inflacion, today, metas, ingresoDeclarado: ingreso, plata }),
    // categories se arma de nuevo en cada render: alcanza con mirar cuántas hay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [movements.all, categories.length, fixed.rows, cards, items, statements, payments, limites, cobro, inflacion, today, metas, ingreso, plata]);

  const reload = async () => {
    setRefreshing(true);
    await Promise.all([movements.reload(), fixed.reload(), reloadCards(), loadAjustes(), savings.reload(), cuentas.reload()]);
    setRefreshing(false);
  };

  const guardar = async (columnas: Record<string, unknown>, cambio: Partial<Ajustes>) => {
    if (!supabase) return false;
    const { error } = await supabase.from("user_settings").upsert({ user_id: userId, ...columnas, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) { toast("No se pudo guardar. Revisá tu conexión."); return false; }
    ajustes.set(userId, (current) => ({ ...current, ...cambio }));
    return true;
  };

  return {
    analisis, cuentas, loaded: movements.loaded && cuentas.listas, error: movements.error || savings.error, refreshing, reload, ia, avisos, ingreso, repaso, sinMeta, metas: savings,
    setIa: (value: boolean) => guardar({ assistant_ai: value }, { ia: value }),
    setAvisos: (value: boolean) => guardar({ assistant_alerts: value }, { avisos: value }),
    prenderRepaso: (value: boolean) => guardar({ daily_review: value }, { repaso: value }),
    guardarIngreso: (value: number | null) => guardar({ monthly_income: value }, { ingreso: value }),
  };
}

// Una pregunta al asistente, con la charla hasta ahora. Devuelve la respuesta o el problema para mostrar.
export async function preguntar(mensajes: Mensaje[]): Promise<{ respuesta?: string; error?: string }> {
  if (!supabase) return { error: errorDelAsistente() };
  const { data, error } = await supabase.functions.invoke("asistente", { body: { mensajes } });
  if (error || !data?.respuesta) return { error: errorDelAsistente(data?.error) };
  return { respuesta: String(data.respuesta) };
}
