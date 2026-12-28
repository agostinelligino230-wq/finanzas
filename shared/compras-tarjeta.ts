// Tarjetas que avisan cada compra por mail (hoy, Naranja X): esas compras ya suman una por una el día que se hacen,
// así que el pago del resumen solo suma lo que no había entrado. Se calcula al mostrar y corrige también los pagos viejos:
// en la base queda guardado lo que se pagó de verdad.
import { money, monthsBetween, shiftMonth } from "./format";
import { counts, esSeguro, type Movement } from "./movimientos";
import type { CreditCard } from "./tarjetas";

export const COMPRA_POR_COMPRA = ["naranjax"];
type Tarjeta = Pick<CreditCard, "id" | "provider" | "dueDay">;
type Pago = { id: string; month: string; amount: number };

// Lo que escribe el lector de Naranja X: «Comercio en 6 cuotas (Naranja X)». Lo dudoso (lo leyó el genérico o la IA) puede no ser de la tarjeta.
// Una compra que es el pago de un fijo también cuenta acá: ya sumó, por el lado del fijo.
export const esCompraConTarjeta = (item: Movement) => item.type === "gasto" && COMPRA_POR_COMPRA.includes(item.source ?? "") && item.trust !== "doubtful" && item.category !== "transferencias" && !item.excluded && esSeguro(item);
const esCompra = (item: Movement, provider: string) => item.source === provider && esCompraConTarjeta(item);
const cuotasDe = (item: Movement) => Math.max(1, Number(item.description.match(/ en (\d+) cuotas/i)?.[1] ?? 1));

// En qué resumen cae una compra: el del primer vencimiento que esté a una semana o más (antes ya había cerrado).
function primerResumen(date: string, dueDay: number | null) {
  const cierre = new Date(Date.parse(date) + 7 * 86400000).toISOString().slice(0, 10);
  return Number(cierre.slice(8, 10)) <= (dueDay ?? 10) ? cierre.slice(0, 7) : shiftMonth(cierre.slice(0, 7), 1);
}

// De cada pago, cuánto ya estaba sumado. Lo que sobra pasa al resumen siguiente: así no importa si la compra entró
// justo después del cierre, si fue en Plan Z (no se sabe en cuántas cuotas) o si se pagó una parte.
function repartir(compras: Movement[], dueDay: number | null, pagos: Pago[]) {
  const ya = new Map<string, number>();
  let resto = 0;
  for (const month of [...new Set(pagos.map((pago) => pago.month))].sort()) {
    for (const compra of compras) {
      const cuotas = cuotasDe(compra);
      const cuota = monthsBetween(primerResumen(compra.date, dueDay), month) + 1;
      if (cuota >= 1 && cuota <= cuotas) resto += compra.amount / cuotas;
    }
    for (const pago of pagos.filter((entry) => entry.month === month)) {
      const parte = Math.min(pago.amount, Math.round(resto * 100) / 100);
      if (parte > 0) ya.set(pago.id, parte);
      resto -= parte;
    }
  }
  return ya;
}

const grupos = (tarjetas: Tarjeta[]) => COMPRA_POR_COMPRA.map((provider) => ({ provider, cards: tarjetas.filter((card) => card.provider === provider) })).filter((grupo) => grupo.cards.length > 0);
const total = (item: Movement) => item.amount + (item.yaSumado ?? 0); // Sirve igual si la lista ya pasó por acá.
const pagosDe = (movements: Movement[], cards: Tarjeta[]): Pago[] => movements.flatMap((item) => (item.pagoDe && counts(item) && cards.some((card) => card.id === item.pagoDe!.cardId) ? [{ id: item.id, month: item.pagoDe.month, amount: total(item) }] : []));

// La lista de movimientos con cada pago de resumen sumando solo la diferencia.
export function descontarCompras(movements: Movement[], tarjetas: Tarjeta[]): Movement[] {
  const ya = new Map<string, number>();
  for (const { provider, cards } of grupos(tarjetas)) {
    const pagos = pagosDe(movements, cards);
    if (pagos.length > 0) repartir(movements.filter((item) => esCompra(item, provider)), cards[0].dueDay, pagos).forEach((parte, id) => ya.set(id, parte));
  }
  if (ya.size === 0 && !movements.some((item) => item.yaSumado)) return movements;
  return movements.map((item) => {
    const parte = ya.get(item.id) ?? 0;
    return parte === (item.yaSumado ?? 0) ? item : { ...item, amount: Math.round((total(item) - parte) * 100) / 100, yaSumado: parte };
  });
}

// Los gastos fijos que están adentro de ese resumen y ya suman por su cuenta (los une shared/un-pago.ts).
export const fijosDelResumen = (movements: Movement[], cardId: string, month: string) => movements.filter((item) => item.unido?.tarjeta?.cardId === cardId && item.unido.tarjeta.month === month && counts(item));

// De un resumen de «amount», cuánto ya está sumado: compra por compra y en los fijos (esté pagado o todavía no).
export function yaSumadoDelResumen(movements: Movement[], tarjetas: Tarjeta[], cardId: string, month: string, amount: number) {
  const fijos = fijosDelResumen(movements, cardId, month).reduce((sum, item) => sum + item.amount, 0);
  return Math.max(0, Math.min(amount, yaCompraPorCompra(movements, tarjetas, cardId, month, amount) + fijos));
}

function yaCompraPorCompra(movements: Movement[], tarjetas: Tarjeta[], cardId: string, month: string, amount: number) {
  const grupo = grupos(tarjetas).find((entry) => entry.cards.some((card) => card.id === cardId));
  if (!grupo || amount <= 0) return 0;
  const hecho = movements.find((item) => item.pagoDe?.cardId === cardId && item.pagoDe.month === month && counts(item));
  const pagos = pagosDe(movements, grupo.cards);
  const ya = repartir(movements.filter((item) => esCompra(item, grupo.provider)), grupo.cards[0].dueDay, hecho ? pagos : [...pagos, { id: "este", month, amount }]);
  return ya.get(hecho?.id ?? "este") ?? 0;
}

// Para el renglón y el detalle del pago. Vacío si no hay nada que aclarar.
export const notaDelPago = (item: Movement) => (item.yaSumado ? "Pagaste " + money(total(item)) + ": " + money(item.yaSumado) + " ya estaban sumados" : "");
