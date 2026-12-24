import { useEffect } from "react";
import { cobroFromRow, cobroToRow, SIN_DIA, type Cobro, type CobroRow } from "../../../shared/cobro";
import { createStore } from "./store";
import { supabase } from "./supabase";

// Día de cobro de la persona. undefined = cargando; null = nunca lo eligió (se le pregunta al entrar).
// Va envuelto: el store devuelve «vacío» para un null guardado (usa ??) y quedaría cargando para siempre.
const store = createStore<{ valor: Cobro | null } | undefined>(undefined);
const loading = new Set<string>();

async function load(userId: string) {
  if (!supabase || loading.has(userId)) return;
  loading.add(userId);
  // Si no se pudo leer (sin conexión, o falta la migración 013), se sigue con el mes de calendario sin trabar la entrada.
  let valor: Cobro | null = SIN_DIA;
  try {
    const { data, error } = await supabase.from("user_settings").select("pay_day, pay_last_business_day").maybeSingle();
    if (!error) valor = data ? cobroFromRow(data as CobroRow) : null;
  } catch {
    // Queda SIN_DIA.
  }
  loading.delete(userId);
  store.set(userId, () => ({ valor }));
}

export function useCobro(userId: string | undefined) {
  const value = store.useValue(userId ?? "");
  useEffect(() => {
    if (userId && !store.has(userId)) load(userId);
  }, [userId]);
  return userId ? value?.valor : undefined;
}

// Para las pantallas de adentro (ya pasaron por el layout de las pestañas, que lo cargó).
export const useMiCobro = (userId: string) => useCobro(userId) ?? SIN_DIA;

// ingreso: en la bienvenida, lo que dijo que le entra por mes. entrar: false deja la app esperando (falta el paso de la meta).
export async function saveCobro(userId: string, cobro: Cobro, { ingreso = null, entrar = true }: { ingreso?: number | null; entrar?: boolean } = {}): Promise<string | null> {
  if (!supabase) return "Falta configurar Supabase.";
  const ajustes: Record<string, unknown> = { user_id: userId, ...cobroToRow(cobro), updated_at: new Date().toISOString() };
  let { error } = await supabase.from("user_settings").upsert(ingreso ? { ...ajustes, monthly_income: ingreso } : ajustes);
  // Si la base todavía no tiene la migración 018, el día de cobro se guarda igual.
  if (error && ingreso) ({ error } = await supabase.from("user_settings").upsert(ajustes));
  if (error) return "No se pudo guardar. Probá de nuevo.";
  if (entrar) entrarCon(userId, cobro);
  return null;
}

export const entrarCon = (userId: string, cobro: Cobro) => store.set(userId, () => ({ valor: cobro }));
