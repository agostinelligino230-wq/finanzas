import { dueDateIn } from "./fijos";
import type { Cobro } from "./cobro";

// Cuándo vence algo que falta pagar, en palabras. «month» es el mes de la persona.
export function cuandoVence(month: string, dueDay: number, today: string, cobro?: Cobro | null) {
  const dias = Math.round((Date.parse(dueDateIn(month, dueDay, cobro)) - Date.parse(today)) / 86400000);
  if (dias < 0) return "Venció el " + dueDay;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return dias <= 7 ? "Vence en " + dias + " días" : "Vence el " + dueDay;
}
