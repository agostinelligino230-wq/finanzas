import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAuth } from "../components/AuthGate";
import { currentCycle } from "../../shared/cobro";
import { getInflacion, type Inflacion } from "../../shared/inflacion";
import type { Hoy } from "../../shared/metas";
import { supabase } from "./supabase";
import { readCache, writeCache } from "./cache";
import { useCards } from "./cards";
import { useCategories } from "./categories";
import { useCuentas } from "./cuentas";
import { useFixed } from "./fixed";
import { todayISO } from "./format";
import { useMetas } from "./metas";
import { useMovements } from "./movements";
import { analizar, errorDelAsistente, limiteFromRow, type Analisis, type Limite, type LimiteRow } from "../../shared/asistente";
import { useVuelta } from "./vuelta";
// El motor (cuentas y alertas) lo comparten la web y los avisos al celular (shared/asistente.ts).
export * from "../../shared/asistente";

export type AjustesAsistente = { ia: boolean; avisos: boolean };
export type Mensaje = { rol: "persona" | "asistente"; texto: string };
const FALTA_BASE = "Falta actualizar la base de datos (migración 016) para guardar esto.";

export function useLimites(userId: string) {
  const [limites, setLimites] = useState<Limite[]>(() => readCache<Limite[]>("spending_limits", userId) ?? []);
  const [ajustes, setAjustes] = useState<AjustesAsistente | null>(() => readCache<AjustesAsistente>("assistant_settings", userId) ?? null);
  const [ingreso, setIngreso] = useState<number | null>(() => readCache<number | null>("monthly_income", userId) ?? null);
  const [repaso, setRepaso] = useState<boolean | null>(null); // El aviso de las 22. null: todavía no se sabe.
  const [error, setError] = useState("");
  const vuelta = useVuelta();

  useEffect(() => { writeCache("monthly_income", userId, ingreso); }, [ingreso, userId]);
  useEffect(() => { writeCache("spending_limits", userId, limites); }, [limites, userId]);
  useEffect(() => { if (ajustes) writeCache("assistant_settings", userId, ajustes); }, [ajustes, userId]);

  // Si la base todavía no tiene la migración 016, las cuentas andan igual (sin límites propios ni chat).
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from("spending_limits").select("category, amount").then(({ data, error: loadError }) => { if (active && !loadError) setLimites(((data ?? []) as LimiteRow[]).map(limiteFromRow)); });
    supabase.from("user_settings").select("assistant_ai, assistant_alerts").maybeSingle().then(({ data, error: loadError }) => {
      if (active && !loadError) setAjustes({ ia: Boolean(data?.assistant_ai), avisos: data?.assistant_alerts !== false });
    });
    // Aparte, por si la base todavía no tiene la migración 018.
    supabase.from("user_settings").select("monthly_income").maybeSingle().then(({ data, error: loadError }) => { if (active && !loadError) setIngreso(data?.monthly_income ? Number(data.monthly_income) : null); });
    supabase.from("user_settings").select("daily_review").maybeSingle().then(({ data, error: loadError }) => { if (active && !loadError) setRepaso(data?.daily_review !== false); }); // Migración 022.
    return () => { active = false; };
  }, [userId, vuelta]);

  const guardarIngreso = async (amount: number | null) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("user_settings").upsert({ user_id: userId, monthly_income: amount, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (saveError) { setError("No se pudo guardar tu ingreso. Probá de nuevo."); return false; }
    setError("");
    setIngreso(amount);
    return true;
  };

  const prenderRepaso = async (value: boolean) => {
    if (!supabase) return false;
    setRepaso(value);
    const { error: saveError } = await supabase.from("user_settings").upsert({ user_id: userId, daily_review: value, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (saveError) { setRepaso(!value); setError("No se pudo guardar. Probá de nuevo."); return false; }
    setError("");
    return true;
  };

  const guardar = async (nuevos: Limite[]) => {
    if (!supabase || nuevos.length === 0) return false;
    const { error: saveError } = await supabase.from("spending_limits").upsert(nuevos.map((entry) => ({ user_id: userId, category: entry.category, amount: entry.amount, updated_at: new Date().toISOString() })), { onConflict: "user_id,category" });
    if (saveError) { setError(ajustes ? "No se pudo guardar el límite. Probá de nuevo." : FALTA_BASE); return false; }
    setError("");
    setLimites((current) => [...current.filter((entry) => !nuevos.some((nuevo) => nuevo.category === entry.category)), ...nuevos]);
    return true;
  };

  const quitar = async (category: string) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("spending_limits").delete().eq("user_id", userId).eq("category", category);
    if (saveError) { setError("No se pudo quitar el límite. Probá de nuevo."); return false; }
    setError("");
    setLimites((current) => current.filter((entry) => entry.category !== category));
    return true;
  };

  const ajustar = async (cambio: Partial<AjustesAsistente>) => {
    if (!supabase || !ajustes) { setError(FALTA_BASE); return false; }
    const next = { ...ajustes, ...cambio };
    const { error: saveError } = await supabase.from("user_settings").upsert({ user_id: userId, assistant_ai: next.ia, assistant_alerts: next.avisos, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (saveError) { setError("No se pudo guardar. Probá de nuevo."); return false; }
    setError("");
    setAjustes(next);
    return true;
  };

  return { limites, ajustes, ingreso, repaso, error, guardar, quitar, ajustar, guardarIngreso, prenderRepaso };
}

// La inflación se trae sola (shared/inflacion.ts). Mientras llega, o si no se pudo traer, se compara sin ajustar.
export function useInflacion() {
  const [inflacion, setInflacion] = useState<Inflacion | null>(() => readCache<Inflacion>("inflacion", "todos") ?? null);
  useEffect(() => {
    let active = true;
    getInflacion().then((data) => { if (data && active) { writeCache("inflacion", "todos", data); setInflacion(data); } });
    return () => { active = false; };
  }, []);
  return inflacion;
}

// El último análisis, para que la pestaña del asistente sepa si hay algo para mirar sin volver a cargar todo.
let ultimo: { userId: string; analisis: Analisis } | null = null;
const oyentes = new Set<() => void>();
export const publicarAnalisis = (userId: string, analisis: Analisis) => { ultimo = { userId, analisis }; oyentes.forEach((listener) => listener()); };
export const useUltimoAnalisis = (userId: string) => useSyncExternalStore((listener) => { oyentes.add(listener); return () => { oyentes.delete(listener); }; }, () => (ultimo?.userId === userId ? ultimo.analisis : null));

// Todo lo que mira el asistente, ya analizado: lo usan su pantalla, Metas y Sugerencias.
export function useAsistente() {
  const { user, cobro } = useAuth();
  const today = todayISO();
  const { all, loaded, error, add } = useMovements(user.id);
  const { categories } = useCategories(user.id);
  const fixed = useFixed(user.id, currentCycle(cobro, today));
  const { cards, items, statements, payments } = useCards(user.id);
  const limits = useLimites(user.id);
  const inflacion = useInflacion();
  const metas = useMetas(user.id, all, cobro);
  const { plata, listas } = useCuentas(user.id, all, cobro);
  const analisis = useMemo(() => analizar({ movements: all, categories, fijos: fixed.rows, tarjetas: { cards, items, statements, payments }, limites: limits.limites, cobro, inflacion, today, metas: metas.metas, ingresoDeclarado: limits.ingreso, plata }),
    // categories se arma de nuevo en cada render: alcanza con mirar cuántas hay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, categories.length, fixed.rows, cards, items, statements, payments, limits.limites, cobro, inflacion, today, metas.metas, limits.ingreso, plata]);
  const listo = loaded && listas;
  useEffect(() => { if (listo) publicarAnalisis(user.id, analisis); }, [listo, analisis, user.id]);
  const hoy: Hoy = { month: analisis.month, dia: analisis.dia, diasTotal: analisis.diasTotal };
  return { analisis, loaded: listo, error: error || limits.error || metas.error, limits, metas, hoy, cobro, agregar: add };
}

// Una pregunta al asistente, con la charla hasta ahora. Devuelve la respuesta o el problema para mostrar.
export async function preguntar(mensajes: Mensaje[]): Promise<{ respuesta?: string; error?: string }> {
  if (!supabase) return { error: errorDelAsistente() };
  const { data, error } = await supabase.functions.invoke("asistente", { body: { mensajes } });
  if (error || !data?.respuesta) return { error: errorDelAsistente(data?.error) };
  return { respuesta: String(data.respuesta) };
}
