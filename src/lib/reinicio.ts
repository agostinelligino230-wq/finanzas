import { supabase } from "./supabase";
import { reinicioToRow, type Reinicio } from "../../shared/cobro";

// Desde qué mes cuentan los números y con cuánto arrancaron (shared/reinicio.ts). null: vuelve a contar todo.
export async function guardarReinicio(userId: string, reinicio: Reinicio | null) {
  if (!supabase) return false;
  const { error } = await supabase.from("user_settings").upsert({ user_id: userId, ...reinicioToRow(reinicio), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return !error;
}

// «Ahora no» vale para ese mes: al siguiente se ofrece otra vez.
const CLAVE = "finanzas-reinicio";
export const dijoQueNo = (month: string) => { try { return localStorage.getItem(CLAVE) === month; } catch { return false; } };
export const decirQueNo = (month: string) => { try { localStorage.setItem(CLAVE, month); } catch { /* dura hasta recargar */ } };
