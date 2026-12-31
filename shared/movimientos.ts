// Movimientos: tipos y reglas que comparten la web y la app del celular (qué suma, de dónde vino cada uno).
import { findProvider } from "./providers";
import { inCycle, type Cobro } from "./cobro";
import { daysAgoISO } from "./format";
import { aMoneda, cambioEnPesos, montoEn, type Currency } from "./monedas";

export type MovementType = "gasto" | "ingreso";
export type { Currency } from "./monedas";
// Lo que entra y lo que sale. Lo ahorrado va aparte: no es un ingreso ni un gasto (esAhorro).
// manual: lo cargaste vos · legacy: entró por Gmail antes de los avisos verificados · verified: lo avisó el banco (app oficial o mail firmado)
// doubtful: llegó sin un aviso verificado; no suma hasta que lo confirmes.
export type Trust = "manual" | "legacy" | "verified" | "doubtful";
export type Channel = "mail" | "push";
export type Place = { lat: number | null; lng: number | null; accuracy: number | null; name: string | null; address: string | null; at: string | null };
// "amount" siempre está en pesos. Si fue en otra moneda, "original" y "rate" guardan el monto en esa moneda y a cuánto se tomó cada unidad.
export type Movement = {
  id: string; description: string; amount: number; category: string; date: string; createdAt: string; type: MovementType; paid: boolean;
  currency: Currency; original: number | null; rate: number | null; source: string | null; trust: Trust; confirmedAt: string | null; channels: Channel[];
  readByAI: boolean; // Lo leyó la IA de respaldo (ningún lector propio lo reconoció): se avisa siempre.
  fromMail: boolean; // Salió de un mail: se puede volver a leer con los lectores de hoy.
  note: string | null; photoPath: string | null; place: Place; opRef: string | null;
  counterpartyName: string | null; counterpartyRef: string | null; // Con quién fue y su CBU, CVU o alias, si el aviso lo trae.
  excluded: boolean; // «No es un gasto» (pase entre cuentas propias): se ve, pero no suma.
  pagoDe: { cardId: string; month: string } | null; // Es el pago del resumen de una tarjeta.
  yaSumado: number; // De ese pago, lo que ya estaba sumado (compras y fijos): «amount» es solo la diferencia (ver shared/compras-tarjeta.ts).
  fijoDe: { fixedId: string; month: string } | null; // Es el pago de un gasto fijo, marcado en la app.
  pagoCon: string | null; // Lo que contestó la persona: en un fijo, con qué se pagó («mov:<id>», «linea:<…>» o NINGUNO, ver shared/un-pago.ts); en un ingreso, qué gasto le devolvieron.
  mismoQue: { id: string; nombre: string } | null; // Es el pago de ese fijo, que ya suma: este no suma otra vez (se calcula al mostrar).
  unido: { clave: string; texto: string; monto: number; tarjeta: { cardId: string; month: string } | null } | null; // En el fijo: con qué se pagó (se calcula al mostrar). monto: el que tenía cargado.
  compartido?: { descontado: number; partes: { id: string; nombre: string; monto: number; fecha: string }[] } | null; // En un gasto: lo que le devolvieron (se calcula al mostrar, shared/compartidos.ts). «amount» ya es lo que puso la persona.
  devuelve?: { id: string; nombre: string; monto: number; todo: boolean } | null; // En lo que entró: de qué gasto es. todo: se descontó entero y no suma como ingreso.
  propio: boolean; // Pase entre cuentas propias que avisó el banco.
  revisado: boolean; // La persona ya dijo para qué fue (ver shared/repaso.ts).
  cuenta: string | null; // En un pase propio, a qué cuenta entró. En lo cargado a mano, de qué cuenta salió. En lo separado para ahorrar, en cuál está. null: no se sabe.
};
export type NewMovement = { description: string; amount: number; category: string; date: string; type: MovementType; paid: boolean; currency?: Currency; original?: number | null; rate?: number | null; source?: string | null; account?: string | null; excluded?: boolean; pagoCon?: string | null };
export type MovementRow = {
  id: string; description: string; amount: number | string; category: string; movement_type: MovementType; movement_date: string; paid: boolean; created_at: string;
  currency?: string | null; original_amount?: number | string | null; exchange_rate?: number | string | null; source?: string | null; external_id?: string | null;
  note?: string | null; photo_path?: string | null; lat?: number | null; lng?: number | null; accuracy_m?: number | null; place_name?: string | null; place_address?: string | null; located_at?: string | null;
  op_ref?: string | null; counterparty_name?: string | null; counterparty_ref?: string | null; excluded?: boolean | null;
  paid_via?: string | null; own_transfer?: boolean | null; account?: string | null; reviewed_at?: string | null;
  trust?: string | null; confirmed_at?: string | null; incoming_notices?: { channel: string; parser?: string | null }[] | null;
};

// Cada movimiento trae de qué vías llegó (notificación, mail o las dos) y quién leyó cada aviso.
export const MOVEMENT_COLUMNS = "*, incoming_notices(channel, parser)";

// Supabase corta cada pedido en 1000 filas sin avisar: se piden de a 1000 hasta traer todas (si no, el saldo acumulado queda mal).
export const PAGE_SIZE = 1000;
export async function loadAllRows<T, E>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: E | null }>): Promise<{ data: T[]; error: E | null }> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { data: [], error };
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) return { data: all, error: null };
  }
}

const numberOrNull = (value: number | string | null | undefined) => (value === null || value === undefined || value === "" ? null : Number(value));
const TRUSTS: Trust[] = ["manual", "legacy", "verified", "doubtful"];
// «tarjeta:<id>:2026-12» → de qué tarjeta y mes es el pago (lo arma cardExternalId en obligaciones.ts).
const pagoDe = (externalId?: string | null) => { const data = (externalId ?? "").match(/^tarjeta:(.+):(\d{4}-\d{2})$/); return data ? { cardId: data[1], month: data[2] } : null; };

// «fijo:<id>:2026-12» → de qué gasto fijo y mes es el pago (lo arma fixedExternalId en obligaciones.ts).
const fijoDe = (externalId?: string | null) => { const data = (externalId ?? "").match(/^fijo:(.+):(\d{4}-\d{2})$/); return data ? { fixedId: data[1], month: data[2] } : null; };

export const fromRow = (row: MovementRow): Movement => ({
  id: row.id, description: row.description, amount: Number(row.amount), category: row.category, date: row.movement_date, createdAt: row.created_at, type: row.movement_type, paid: row.paid,
  currency: aMoneda(row.currency), original: numberOrNull(row.original_amount), rate: numberOrNull(row.exchange_rate), source: row.source ?? null,
  trust: TRUSTS.includes(row.trust as Trust) ? (row.trust as Trust) : "manual", confirmedAt: row.confirmed_at ?? null,
  channels: [...new Set((row.incoming_notices ?? []).map((notice) => notice.channel))].filter((channel): channel is Channel => channel === "mail" || channel === "push").sort(),
  readByAI: (row.incoming_notices ?? []).some((notice) => notice.parser === "ai") && !(row.incoming_notices ?? []).some((notice) => notice.parser === "rule"),
  fromMail: (row.incoming_notices ?? []).some((notice) => notice.channel === "mail") || (row.external_id ?? "").startsWith("mail:"),
  note: row.note ?? null, photoPath: row.photo_path ?? null, opRef: row.op_ref ?? null, counterpartyName: row.counterparty_name ?? null, counterpartyRef: row.counterparty_ref ?? null, excluded: Boolean(row.excluded), pagoDe: pagoDe(row.external_id), yaSumado: 0,
  fijoDe: fijoDe(row.external_id), pagoCon: row.paid_via ?? null, mismoQue: null, unido: null, compartido: null, devuelve: null, propio: Boolean(row.own_transfer), revisado: Boolean(row.reviewed_at), cuenta: row.account ?? null,
  place: { lat: row.lat ?? null, lng: row.lng ?? null, accuracy: row.accuracy_m ?? null, name: row.place_name ?? null, address: row.place_address ?? null, at: row.located_at ?? null },
});

// Por qué no se pudo volver a leer el mail de un movimiento (lo que contesta la función gmail con accion "releer").
export function rereadErrorMessage(code?: string) {
  if (code === "sin-mail") return "No encontramos el mail de este movimiento: puede que lo hayas borrado de Gmail.";
  if (code === "permiso") return "Google ya no nos deja leer tu Gmail. Volvé a conectarlo.";
  if (code === "no-se-pudo-leer") return "Volvimos a leer el mail y no encontramos el monto. Corregilo a mano.";
  if (code === "sin-cotizacion") return "No pudimos traer la cotización del dólar. Probá en un rato.";
  return "No se pudo volver a leer el mail. Probá en un rato.";
}

// De Gmail y Mercado Pago se leen 60 días, pero nada anterior al 31/12/2026, cuando todas las cuentas arrancaron de cero
// (la misma fecha que supabase/functions/_shared/arranque.ts). Va después de «tus movimientos» o «tus avisos».
export const loQueSeLee = (desde = daysAgoISO(60)) => (desde < "2026-12-31" ? "desde el 31/12" : "de los últimos 60 días");

// Lo que contesta «Volver a leer todo Gmail»: "Listo: releímos tus avisos de los últimos 60 días. 3 movimientos nuevos y 1 corregido."
export function rereadText(result: { movimientos?: number; corregidos?: number }) {
  const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
  const parts = [
    result.movimientos ? count(result.movimientos, "movimiento nuevo", "movimientos nuevos") : "",
    result.corregidos ? count(result.corregidos, "corregido", "corregidos") : "",
  ].filter(Boolean);
  const listo = "Listo: releímos tus avisos " + loQueSeLee();
  return parts.length ? listo + ". " + parts.join(" y ") + "." : listo + " y estaba todo al día.";
}

// Lo dudoso no suma (ni al saldo, ni a los gráficos, ni a la descarga) hasta que lo confirmes.
// Lo marcado «no es un gasto» tampoco suma, pero sigue en la lista para poder deshacerlo.
// Lo que es el pago de un fijo que ya suma, lo mismo: se ve, y no cuenta dos veces.
export const esSeguro = (item: Movement) => item.trust !== "doubtful" || item.confirmedAt !== null;
// Lo que vuelve de un gasto compartido tampoco es un ingreso: ya se descontó de ese gasto.
export const counts = (item: Movement) => !item.excluded && !item.mismoQue && !item.devuelve?.todo && esSeguro(item);
// Lo que entró o salió de verdad, aunque «amount» sea solo la parte que suma.
export const plenoDe = (item: Movement) => Math.round((item.amount + (item.yaSumado ?? 0) + (item.compartido?.descontado ?? 0) + (item.devuelve && !item.devuelve.todo ? item.devuelve.monto : 0)) * 100) / 100;
export const needsReview = (item: Movement) => !item.excluded && !item.mismoQue && !esSeguro(item);
// En la lista, por qué algo no suma (o que falta pagarlo). Vacío si suma como siempre.
export const notaCorta = (item: Movement) => (item.mismoQue ? "Pago de " + item.mismoQue.nombre : item.excluded ? (item.propio ? "Pase entre tus cuentas" : esReserva(item) ? "Ya lo tenías" : "No cuenta") : item.devuelve ? "Devolución de " + item.devuelve.nombre : item.compartido ? "Compartido" : item.type === "gasto" && !item.paid ? "Pendiente" : "");
// ---------- Ahorro ----------
// Lo que se separó y sigue en la cuenta: lo anota la persona desde «Separar para ahorrar». Volver a usarlo es lo mismo, pero como ingreso.
// Con excluded es lo que ya tenía ahorrado al empezar de cero: está en lo ahorrado, pero no sale de lo que entró en ningún mes.
export const RESERVA = "reserva";
export const esAhorro = (item: Pick<Movement, "category">) => item.category === "ahorro";
// Con qué signo se muestra: lo que se separa para ahorrar no entró ni salió.
export const signoDe = (item: Pick<Movement, "category" | "type">) => (esAhorro(item) ? "" : item.type === "ingreso" ? "+" : "−");
// «US$ 200 a $ 1.700». Vacío si fue en pesos.
export const textoDelCambio = (item: Pick<Movement, "currency" | "original" | "rate">) => (item.currency === "ARS" || item.original === null ? "" : montoEn(item.original, item.currency) + (item.rate ? " a " + cambioEnPesos(item.rate) : ""));
export const esReserva = (item: Pick<Movement, "source">) => item.source === RESERVA;
// Cuánto suma a lo ahorrado: lo que se separa suma y lo que se vuelve a usar resta.
export const aporteDe = (item: Pick<Movement, "type" | "amount">) => (item.type === "gasto" ? item.amount : -item.amount);
// Lo que se muestra tachado. Lo que ya tenía ahorrado no suma en el mes, pero la plata está: va como siempre.
export const noSuma = (item: Movement) => (item.excluded && !esReserva(item)) || Boolean(item.mismoQue);
// Con el monto apagado: lo que no suma y lo que ya se descontó de un gasto compartido.
export const apagado = (item: Movement) => noSuma(item) || Boolean(item.devuelve?.todo);
export const isListed = (item: Movement) => counts(item) || item.excluded || Boolean(item.mismoQue || item.devuelve);

// De dónde se leyó, para el detalle: «Mail y aviso del celular», «Carga manual»…
export function readFrom(item: Movement) {
  if (item.channels.length === 2) return "Mail y aviso del celular";
  if (item.channels[0] === "mail") return "Mail";
  if (item.channels[0] === "push") return "Aviso del celular";
  return item.trust === "manual" ? "Carga manual" : "Lectura automática";
}

// Lo que falta ubicar al abrir la app: gastos de las últimas 2 horas sin lugar.
export const unlocated = (list: Movement[], now = Date.now()) => list.filter((item) => item.type === "gasto" && !esAhorro(item) && !item.place.name && now - Date.parse(item.createdAt) < 2 * 3600 * 1000);

// "Verificado · notificación y mail de Galicia", "desde Ualá"…
export function originLabel(item: Movement) {
  const provider = findProvider(item.source)?.name;
  if (!provider) return "";
  const via = item.channels.length === 2 ? "notificación y mail" : item.channels[0] === "push" ? "notificación" : item.channels[0] === "mail" ? "mail" : "";
  if (item.trust === "verified") return "Verificado · " + (via ? via + " de " : "") + provider;
  return (via ? via[0].toUpperCase() + via.slice(1) + " de " + provider : "desde " + provider) + (item.readByAI ? " · leído con IA, revisá el monto" : "");
}

export const sortMovements = (list: Movement[]) => [...list].sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

// "luz", "gas"... sirve para diferenciar dentro de una misma categoría
export const hasDetail = (item: { description: string }, categoryName: string) => {
  const text = item.description.trim().toLowerCase();
  return text !== "" && text !== "gasto" && text !== "ingreso" && text !== "ahorro" && text !== categoryName.toLowerCase();
};

// Lo que entró, lo que salió, lo que se ahorró y lo que queda. Es la única cuenta: Inicio, los gráficos y Pris usan esta.
export function totalesDe(items: Pick<Movement, "type" | "amount" | "category">[]) {
  let income = 0, expense = 0, savings = 0;
  for (const item of items) {
    if (esAhorro(item)) savings += aporteDe(item);
    else if (item.type === "ingreso") income += item.amount;
    else expense += item.amount;
  }
  return { income, expense, savings, available: income - expense - savings };
}

// Totales de un mes (lo que suma): ingresos, gastos, ahorrado, disponible y lo que falta pagar.
// Con día de cobro, el mes va de un cobro al siguiente.
export function monthTotals(movements: Movement[], month: string, cobro?: Cobro | null) {
  const items = movements.filter((item) => counts(item) && inCycle(item.date, month, cobro));
  const pending = items.filter((item) => item.type === "gasto" && !item.paid).reduce((sum, item) => sum + item.amount, 0);
  return { items, ...totalesDe(items), pending };
}
