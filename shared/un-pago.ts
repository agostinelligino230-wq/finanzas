// Un pago, un solo gasto. Al marcar un gasto fijo como pagado se crea su gasto; si además llegó la transferencia con la que
// se pagó, o el consumo vino adentro del resumen de la tarjeta, es la misma plata y tiene que sumar una sola vez.
// Se calcula al mostrar (en la base no se borra ni se cambia nada): queda el gasto del fijo, que tiene el nombre y la categoría,
// y lo otro se ve en la lista sin sumar. Si es seguro se une solo; si hay duda, se pregunta (shared/preguntas.ts).
import { COMPRA_POR_COMPRA, descontarCompras, esCompraConTarjeta } from "./compras-tarjeta";
import { inCycle, type Cobro } from "./cobro";
import { descontarDevoluciones, sinCompartir } from "./compartidos";
import type { FixedRowView } from "./fijos";
import { esSeguro, plenoDe, type Movement } from "./movimientos";
import { findProvider } from "./providers";
import type { CardStatement, CreditCard } from "./tarjetas";

// Lo que se guarda en «paid_via» cuando la persona dice que son dos gastos distintos.
export const NINGUNO = "ninguno";
type Tarjeta = Pick<CreditCard, "id" | "name" | "provider" | "dueDay">;
// clave: lo que se guarda en «paid_via» del fijo si la persona elige esta.
export type OpcionDePago = { clave: string; monto: number; fecha: string | null; texto: string; tarjeta: { cardId: string; month: string } | null };
export type DudaDePago = { fijo: Movement; opciones: OpcionDePago[] };
export type PendienteConPago = { row: FixedRowView; opciones: OpcionDePago[] };

const CERCA = 7; // Días entre el pago marcado y la transferencia para unirlos solos.
const LEJOS = 20; // Más lejos que eso ya no se pregunta.
const PARECIDO = 0.03; // Un fijo cargado en $ 30.000 y un consumo de $ 30.500: se pregunta.
const CON_NOMBRE = 0.1; // Si además dice el nombre del fijo, puede haber cambiado un poco más el precio.
const DIAS_DE_DUDA = 45; // Lo viejo no se pregunta.

const dias = (a: string, b: string) => Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 86400000));
const limpio = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const GENERICAS = /^(pago|cuota|gasto|servicio|transf|mercado|banco|mensual|tarjeta|debito|total)/;
const nombra = (fijo: string, texto: string) => limpio(fijo).split(/[^a-z0-9]+/).some((word) => word.length >= 4 && !GENERICAS.test(word) && limpio(texto).includes(word));

// Lo que pudo pagar un fijo: un gasto que avisó un banco o una billetera, que no sea ya de otra cosa.
const esSuelto = (item: Movement) => item.type === "gasto" && Boolean(findProvider(item.source)) && !item.fijoDe && !item.pagoDe && !item.propio && !item.excluded && item.pagoCon !== NINGUNO && item.category !== "ahorro" && esSeguro(item);
const opcionDeMovimiento = (item: Movement): OpcionDePago => ({ clave: "mov:" + item.id, monto: plenoDe(item), fecha: item.date, texto: item.description, tarjeta: null });

// Los consumos de cada resumen. Las tarjetas que avisan cada compra ya entraron por mail: esas líneas no se miran.
function lineasDe(statements: CardStatement[], cards: Tarjeta[], movements: Movement[]): OpcionDePago[] {
  const conMails = new Set(movements.filter(esCompraConTarjeta).map((item) => item.source));
  return statements.flatMap((entry) => {
    const card = cards.find((item) => item.id === entry.cardId);
    if (!card || (COMPRA_POR_COMPRA.includes(card.provider ?? "") && conMails.has(card.provider))) return [];
    const vistas = new Map<string, number>();
    return entry.lines.filter((line) => line.kind === "consumo" && line.currency === "ARS" && line.amount > 0 && (line.cuota?.m ?? 1) <= 1).map((line) => {
      const base = "linea:" + entry.id + ":" + (line.date ?? "") + ":" + line.amount;
      const n = vistas.get(base) ?? 0; // Dos consumos iguales el mismo día.
      vistas.set(base, n + 1);
      return { clave: base + ":" + n, monto: line.amount, fecha: line.date, texto: line.description + " (tarjeta " + card.name + ")", tarjeta: { cardId: entry.cardId, month: entry.month } };
    });
  });
}

// 3: dice el nombre del fijo · 2: mismo monto y cerca · 1: puede ser, se pregunta · 0: no.
function parecido(fijo: { nombre: string; monto: number; fecha: string }, opcion: OpcionDePago) {
  const diferencia = Math.abs(opcion.monto - fijo.monto);
  if (diferencia > Math.max(1, fijo.monto * CON_NOMBRE)) return 0;
  const lejos = opcion.tarjeta ? 0 : dias(opcion.fecha ?? fijo.fecha, fijo.fecha);
  if (lejos > LEJOS) return 0;
  if (diferencia <= fijo.monto * CON_NOMBRE && nombra(fijo.nombre, opcion.texto)) return 3;
  if (diferencia < 1) return lejos <= CERCA ? 2 : 1;
  return diferencia <= fijo.monto * PARECIDO && lejos <= CERCA ? 1 : 0;
}

const sinUnir = (item: Movement): Movement => (item.mismoQue || item.unido ? { ...item, amount: item.unido?.monto ?? item.amount, mismoQue: null, unido: null } : item);
const comoEstaba = (item: Movement) => sinUnir(sinCompartir(item));

function resolver(movements: Movement[], cards: Tarjeta[], statements: CardStatement[]) {
  const fijos = movements.filter((item) => item.fijoDe && item.type === "gasto" && !item.excluded && item.amount > 0);
  if (fijos.length === 0) return { enlaces: new Map<string, OpcionDePago>(), dudas: [] as DudaDePago[] };
  const sueltos = movements.filter(esSuelto).map(opcionDeMovimiento);
  const lineas = lineasDe(statements, cards, movements);
  const todas = [...sueltos, ...lineas];

  const enlaces = new Map<string, OpcionDePago>();
  const usadas = new Set<string>(); // Cada transferencia paga una sola cosa.
  const unir = (fijo: Movement, opcion: OpcionDePago) => { enlaces.set(fijo.id, opcion); usadas.add(opcion.clave); };

  // Primero, lo que ya contestó la persona.
  for (const fijo of fijos) {
    const elegida = fijo.pagoCon ? todas.find((opcion) => opcion.clave === fijo.pagoCon && !usadas.has(opcion.clave)) : undefined;
    if (elegida) unir(fijo, elegida);
  }
  const abiertos = fijos.filter((fijo) => !enlaces.has(fijo.id) && fijo.pagoCon !== NINGUNO).map((fijo) => ({
    fijo,
    opciones: todas.filter((opcion) => !opcion.tarjeta || opcion.tarjeta.month === fijo.fijoDe!.month)
      .map((opcion) => ({ opcion, nivel: parecido({ nombre: fijo.description, monto: fijo.amount, fecha: fijo.date }, opcion) })).filter((entry) => entry.nivel > 0),
  }));
  // Después, lo que solo puede ser una cosa. Al unir uno, a otro le puede quedar una sola opción: se repite hasta que no cambie.
  for (const nivel of [3, 2]) {
    for (let cambio = true; cambio;) {
      cambio = false;
      for (const { fijo, opciones } of abiertos) {
        if (enlaces.has(fijo.id)) continue;
        const libres = opciones.filter((entry) => entry.nivel >= nivel && !usadas.has(entry.opcion.clave));
        if (libres.length !== 1) continue;
        const disputada = abiertos.some((otro) => otro.fijo.id !== fijo.id && !enlaces.has(otro.fijo.id) && otro.opciones.some((entry) => entry.nivel >= nivel && entry.opcion.clave === libres[0].opcion.clave));
        if (disputada) continue;
        unir(fijo, libres[0].opcion);
        cambio = true;
      }
    }
  }
  const dudas = abiertos.flatMap(({ fijo, opciones }) => {
    const libres = enlaces.has(fijo.id) ? [] : opciones.filter((entry) => !usadas.has(entry.opcion.clave));
    libres.sort((a, b) => b.nivel - a.nivel || Math.abs(a.opcion.monto - fijo.amount) - Math.abs(b.opcion.monto - fijo.amount) || dias(a.opcion.fecha ?? fijo.date, fijo.date) - dias(b.opcion.fecha ?? fijo.date, fijo.date));
    return libres.length > 0 ? [{ fijo, opciones: libres.slice(0, 3).map((entry) => entry.opcion) }] : [];
  });
  return { enlaces, dudas };
}

// La lista como se muestra y como suma: compras con tarjeta descontadas del resumen, cada pago una sola vez y los gastos compartidos sin lo que devolvieron.
// Se le puede pasar una lista que ya pasó por acá: vuelve a empezar de cero.
// cobro: cuándo empieza el mes de la persona (lo que devuelven se descuenta solo si es del mismo mes que el gasto).
export function ordenarPagos(todos: Movement[], cards: Tarjeta[], statements: CardStatement[], cobro?: Cobro | null): Movement[] {
  return descontarDevoluciones(unaSolaVez(todos, cards, statements), cobro);
}

function unaSolaVez(todos: Movement[], cards: Tarjeta[], statements: CardStatement[]): Movement[] {
  const movements = descontarCompras(todos.map(comoEstaba), cards);
  const { enlaces } = resolver(movements, cards, statements);
  if (enlaces.size === 0) return movements;
  const pagadoPor = new Map<string, Movement>();
  const enResumen = new Map<string, number>();
  for (const fijo of movements) {
    const opcion = enlaces.get(fijo.id);
    if (!opcion) continue;
    if (opcion.tarjeta) { const clave = opcion.tarjeta.cardId + "|" + opcion.tarjeta.month; enResumen.set(clave, (enResumen.get(clave) ?? 0) + opcion.monto); }
    else pagadoPor.set(opcion.clave, fijo);
  }
  return movements.map((item) => {
    const opcion = enlaces.get(item.id);
    // El monto que vale es el que se pagó de verdad.
    if (opcion) return { ...item, amount: opcion.monto, unido: { clave: opcion.clave, texto: opcion.texto, monto: item.amount, tarjeta: opcion.tarjeta } };
    const fijo = pagadoPor.get("mov:" + item.id);
    if (fijo) return { ...item, mismoQue: { id: fijo.id, nombre: fijo.description } };
    const ya = item.pagoDe && !item.excluded ? Math.min(item.amount, enResumen.get(item.pagoDe.cardId + "|" + item.pagoDe.month) ?? 0) : 0;
    return ya > 0 ? { ...item, amount: Math.round((item.amount - ya) * 100) / 100, yaSumado: item.yaSumado + ya } : item;
  });
}

// Fijos pagados que podrían ser lo mismo que otro gasto, pero no es seguro.
export function dudasDePago(todos: Movement[], cards: Tarjeta[], statements: CardStatement[], today: string): DudaDePago[] {
  return resolver(todos.map(comoEstaba), cards, statements).dudas.filter(({ fijo }) => dias(fijo.date, today) <= DIAS_DE_DUDA);
}

// Fijos sin marcar que quizás ya se pagaron: este mes salió una transferencia por ese monto o con ese nombre.
// movements: la lista ya ordenada (lo que ya es el pago de otra cosa no se ofrece).
export function pendientesConPago(movements: Movement[], rows: FixedRowView[], month: string, cobro?: Cobro | null): PendienteConPago[] {
  const sueltos = movements.filter((item) => esSuelto(item) && !item.mismoQue && inCycle(item.date, month, cobro));
  return rows.filter((row) => !row.paid && row.amount > 0).flatMap((row) => {
    const opciones = sueltos.filter((item) => Math.abs(plenoDe(item) - row.amount) < 1 || (Math.abs(plenoDe(item) - row.amount) <= row.amount * CON_NOMBRE && nombra(row.item.name, item.description))).slice(0, 3).map(opcionDeMovimiento);
    return opciones.length > 0 ? [{ row, opciones }] : [];
  });
}

// Para el renglón y el detalle. Vacío si no hay nada que aclarar.
export const notaDelFijo = (item: Movement) => (item.mismoQue ? "Es el pago de " + item.mismoQue.nombre + ": suma una sola vez" : item.unido ? "Se pagó con «" + item.unido.texto + "»: suma una sola vez" : "");
