import { useEffect } from "react";
import { cobroFromRow, COBRO_COLUMNS, COBRO_SIN_REINICIO, cobroToRow, reinicioToRow, SIN_DIA, type Cobro, type CobroRow, type Reinicio } from "../../../shared/cobro";
import { createStore } from "./store";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";

// Día de cobro de la persona. undefined = cargando; null = nunca lo eligió (se le pregunta al entrar).
// Va envuelto: el store devuelve «vacío» para un null guardado (usa ??) y quedaría cargando para siempre.
const store = createStore<{ valor: Cobro | null } | undefined>(undefined);
const loading = new Set<string>();

async function load(userId: string) {
  if (!supabase || loading.has(userId)) return;
  loading.add(userId);
  // undefined: no se pudo leer (sin conexión, o falta la migración 013).
  let valor: Cobro | null | undefined;
  try {
    const base = supabase;
    const leer = (columnas: string) => base.from("user_settings").select(columnas).maybeSingle();
    let respuesta = await leer(COBRO_COLUMNS);
    if (respuesta.error) respuesta = await leer(COBRO_SIN_REINICIO);
    const { data, error } = respuesta;
    if (!error) valor = data ? cobroFromRow(data as unknown as CobroRow) : null;
  } catch {
    // Queda sin leer.
  }
  loading.delete(userId);
  store.set(userId, (actual) => {
    // La primera vez, sin poder leer, se sigue con el mes de calendario sin trabar la entrada.
    if (!actual) return { valor: valor === undefined ? SIN_DIA : valor };
    // Al volver a la app: en la bienvenida, o si no se pudo leer o no cambió, todo sigue igual. Si se borraron sus datos (null), otra vez la bienvenida.
    return actual.valor === null || valor === undefined || JSON.stringify(valor) === JSON.stringify(actual.valor) ? actual : { valor };
  });
}

export function useCobro(userId: string | undefined) {
  const value = store.useValue(userId ?? "");
  const vuelta = useVuelta();
  useEffect(() => {
    if (userId && (vuelta > 0 || !store.has(userId))) load(userId);
  }, [userId, vuelta]);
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

// Desde qué mes cuentan los números y con cuánto arrancaron (shared/reinicio.ts). null: vuelve a contar todo.
export async function guardarReinicio(userId: string, cobro: Cobro, reinicio: Reinicio | null) {
  if (!supabase) return false;
  const { error } = await supabase.from("user_settings").upsert({ user_id: userId, ...reinicioToRow(reinicio), updated_at: new Date().toISOString() });
  if (!error) entrarCon(userId, { ...cobro, reinicio });
  return !error;
}

export const entrarCon = (userId: string, cobro: Cobro) => store.set(userId, () => ({ valor: cobro }));
