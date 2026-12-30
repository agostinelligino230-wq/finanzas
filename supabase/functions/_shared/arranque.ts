// El 31/12/2026 se borraron los datos de prueba y todas las cuentas arrancaron de cero (scripts/empezar-de-cero.mjs).
// Desde ese momento no se vuelve a cargar nada de antes, aunque siga estando en Gmail o en Mercado Pago.
const ARRANQUE = Date.parse(Deno.env.get("ARRANQUE") ?? "2026-12-31T00:00:00-03:00");
const DIA = 86400000;
const piso = () => (Date.now() >= ARRANQUE ? ARRANQUE : 0); // Hasta ese día se lee como siempre.

export const esDeAntes = (cuando: Date) => cuando.getTime() < piso();

// Cuántos días mirar para atrás sin pasarse del arranque.
export const diasDesdeElArranque = (dias: number) => Math.min(dias, Math.max(1, Math.ceil((Date.now() - piso()) / DIA)));

// Lo mismo para las búsquedas de Gmail, que aceptan el momento exacto en segundos.
export const buscarDesde = (dias: number) => "after:" + Math.floor(Math.max(Date.now() - dias * DIA, piso()) / 1000);
