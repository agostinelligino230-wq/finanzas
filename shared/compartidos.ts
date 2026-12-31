// Gastos compartidos: la persona pagó todo y después le devolvieron una parte. Lo que vuelve no es un ingreso: se descuenta del gasto,
// que queda en lo que puso ella. Se calcula al mostrar, igual que los pagos repetidos (shared/un-pago.ts): en la base cada movimiento
// queda con lo que entró o salió de verdad, y en el que entró se anota de qué gasto es («paid_via» = «mov:<id del gasto>»).
import { currentCycle, type Cobro } from "./cobro";
import { diaCorto, money } from "./format";
import { counts, esAhorro, esSeguro, plenoDe, type Movement, type NewMovement } from "./movimientos";
import type { Pregunta, Respuesta } from "./preguntas";
import { findProvider } from "./providers";

// Lo mismo que se guarda en un fijo cuando la persona dice que son dos cosas distintas (NINGUNO de shared/un-pago.ts).
const NO_ES = "ninguno";
const RECIENTE = 15; // Hasta cuántos días después del gasto se pregunta solo.
const BUSCAR = 60; // Hasta cuántos se ofrece para elegir a mano.
const centavos = (value: number) => Math.round(value * 100) / 100;
const dias = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
export const nombreDelGasto = (item: Pick<Movement, "description">) => item.description.replace(/^Transferencia a /, "").trim() || "un gasto";

// Antes de volver a calcular: cada uno con su monto entero.
export const sinCompartir = (item: Movement): Movement => (item.compartido || item.devuelve
  ? { ...item, amount: centavos(item.amount + (item.compartido?.descontado ?? 0) + (item.devuelve && !item.devuelve.todo ? item.devuelve.monto : 0)), compartido: null, devuelve: null } : item);

// Descuenta de cada gasto lo que le devolvieron. Lo que entra en otro mes suma en el suyo (el del gasto ya cerró), pero queda anotado de qué es.
// movements: la lista con los pagos ya ordenados y cada monto entero.
export function descontarDevoluciones(movements: Movement[], cobro?: Cobro | null): Movement[] {
  const vuelven = movements.filter((item) => item.type === "ingreso" && item.pagoCon?.startsWith("mov:") && !item.excluded && esSeguro(item));
  if (vuelven.length === 0) return movements;
  const porId = new Map(movements.map((item) => [item.id, item]));
  const nuevos = new Map<string, Movement>();
  for (const ingreso of [...vuelven].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const elegido = porId.get(ingreso.pagoCon!.slice(4));
    // Si ese gasto es el pago de un fijo, el que suma es el del fijo.
    const base = elegido?.mismoQue ? porId.get(elegido.mismoQue.id) : elegido;
    if (!base || base.type !== "gasto" || !counts(base) || esAhorro(base)) continue;
    const gasto = nuevos.get(base.id) ?? base;
    const mismoMes = currentCycle(cobro, gasto.date) === currentCycle(cobro, ingreso.date);
    const monto = mismoMes ? centavos(Math.min(ingreso.amount, gasto.amount)) : 0;
    const antes = gasto.compartido ?? { descontado: 0, partes: [] };
    nuevos.set(gasto.id, { ...gasto, amount: centavos(gasto.amount - monto), compartido: { descontado: centavos(antes.descontado + monto), partes: [...antes.partes, { id: ingreso.id, nombre: ingreso.counterpartyName ?? "", monto: ingreso.amount, fecha: ingreso.date }] } });
    const todo = mismoMes && ingreso.amount - monto < 0.01;
    nuevos.set(ingreso.id, { ...ingreso, amount: todo ? ingreso.amount : centavos(ingreso.amount - monto), devuelve: { id: gasto.id, nombre: nombreDelGasto(gasto), monto, todo } });
  }
  return movements.map((item) => nuevos.get(item.id) ?? item);
}

// ---------- Cuál es de cuál ----------

const faltaVolver = (gasto: Movement) => plenoDe(gasto) - (gasto.compartido?.partes.reduce((sum, parte) => sum + parte.monto, 0) ?? 0);
export const puedeCompartirse = (item: Movement) => item.type === "gasto" && counts(item) && !esAhorro(item) && !item.pagoDe && faltaVolver(item) > 1;
export const puedeDevolver = (item: Movement) => item.type === "ingreso" && !item.excluded && esSeguro(item) && !esAhorro(item) && !item.propio && !item.devuelve;

// Las partes en las que se suele dividir. «Casi la mitad» también vale: se redondea o alguien pone un poco más.
const PARTES: [parte: number, margen: number][] = [[1 / 2, 0.06], [1 / 3, 0.02], [2 / 3, 0.02], [1 / 4, 0.02], [3 / 4, 0.02], [1, 0.01]];
// Qué tan lejos está de una división típica (0: justo). null: no parece una parte de ese gasto.
function queTanJusto(monto: number, gasto: Movement) {
  if (monto > faltaVolver(gasto) + 1) return null;
  const parte = monto / plenoDe(gasto);
  const cerca = PARTES.map(([exacta, margen]) => Math.abs(parte - exacta) / margen).filter((value) => value <= 1);
  return cerca.length > 0 ? Math.min(...cerca) : null;
}

type Opcion = { gasto: Movement; justo: number | null };
// De qué gastos puede ser lo que entró: primero los que dan una división típica y, entre esos, los más nuevos.
export function gastosDe(ingreso: Movement, movements: Movement[], hasta = BUSCAR): Opcion[] {
  return movements.filter((item) => puedeCompartirse(item) && dias(ingreso.date, item.date) >= -1 && dias(ingreso.date, item.date) <= hasta)
    .map((gasto) => ({ gasto, justo: queTanJusto(plenoDe(ingreso), gasto) }))
    .sort((a, b) => Number(b.justo !== null) - Number(a.justo !== null) || b.gasto.date.localeCompare(a.gasto.date) || (a.justo ?? 0) - (b.justo ?? 0) || b.gasto.createdAt.localeCompare(a.gasto.createdAt));
}
// Al revés: qué de lo que entró después puede ser la parte de otro.
export const ingresosPara = (gasto: Movement, movements: Movement[]) => movements.filter((item) => puedeDevolver(item) && plenoDe(item) <= faltaVolver(gasto) + 1 && dias(item.date, gasto.date) >= -1 && dias(item.date, gasto.date) <= BUSCAR)
  .map((ingreso) => ({ ingreso, justo: queTanJusto(plenoDe(ingreso), gasto) }))
  .sort((a, b) => Number(b.justo !== null) - Number(a.justo !== null) || a.ingreso.date.localeCompare(b.ingreso.date)).map((entry) => entry.ingreso);

export const devolver = (ingreso: Pick<Movement, "id">, gasto: Pick<Movement, "id">): Respuesta => ({ cambios: [{ id: ingreso.id, values: { paid_via: "mov:" + gasto.id } }] });
export const noDevuelve = (ingreso: Pick<Movement, "id">): Respuesta => ({ cambios: [{ id: ingreso.id, values: { paid_via: NO_ES } }] });
// Lo que devolvieron en efectivo o en una cuenta que no avisa: se carga a mano.
export const devolucionAMano = (gasto: Movement, monto: number, date: string): NewMovement => ({ description: "Devolución de " + nombreDelGasto(gasto), amount: monto, category: "otro", date, type: "ingreso", paid: true, pagoCon: "mov:" + gasto.id });

// Cuando entra plata sin ordenar y da justo con una parte de un gasto de estos días, se pregunta. Si no da con ninguno, no se molesta.
export function preguntasDeCompartidos(movements: Movement[], today: string, desde: string): Pregunta[] {
  const sueltos = movements.filter((item) => puedeDevolver(item) && !item.pagoCon && !item.revisado && Boolean(findProvider(item.source)) && ["transferencias", "otro"].includes(item.category) && item.date >= desde && dias(today, item.date) <= RECIENTE);
  return sueltos.flatMap((ingreso): Pregunta[] => {
    const posibles = gastosDe(ingreso, movements, RECIENTE).filter((entry) => entry.justo !== null).map((entry) => entry.gasto);
    // Lo más común es dividir por dos: si es la mitad de alguno, no se ofrecen los que darían un tercio o un cuarto.
    const mitades = posibles.filter((gasto) => Math.abs(plenoDe(ingreso) / plenoDe(gasto) - PARTES[0][0]) <= PARTES[0][1]);
    const opciones = (mitades.length > 0 ? mitades : posibles).slice(0, 3);
    if (opciones.length === 0) return [];
    const una = opciones.length === 1;
    return [{
      clave: "compartido:" + ingreso.id, titulo: una ? "¿Te devolvieron una parte de " + nombreDelGasto(opciones[0]) + "?" : "¿Te devolvieron una parte de un gasto?",
      detalle: "Entraron " + money(plenoDe(ingreso)) + (ingreso.counterpartyName ? " de " + ingreso.counterpartyName : "") + (una ? " y ese gasto fue de " + money(plenoDe(opciones[0])) : "") + ". Si lo compartieron, lo descuento del gasto y no figura como ingreso.",
      opciones: opciones.map((gasto) => ({ id: gasto.id, label: una ? "Sí, lo compartimos" : nombreDelGasto(gasto), detalle: una ? undefined : money(plenoDe(gasto)) + " · " + diaCorto(gasto.date).toLowerCase(), respuesta: devolver(ingreso, gasto) })),
      no: { label: una ? "No, es otra cosa" : "De ninguno", respuesta: noDevuelve(ingreso) },
    }];
  });
}

// ---------- Con qué palabras se cuenta ----------

// En el detalle del gasto: «Pagaste $ 22.000 y te devolvieron $ 11.000».
export function notaDelCompartido(item: Movement) {
  if (item.compartido) {
    const { partes, descontado } = item.compartido;
    const total = centavos(partes.reduce((sum, parte) => sum + parte.monto, 0));
    return "Pagaste " + money(plenoDe(item)) + " y te devolvieron " + money(total) + (descontado < total ? ": " + (descontado > 0 ? money(total - descontado) + " sumaron aparte" : "suman en el mes en que llegaron") : "");
  }
  if (!item.devuelve) return "";
  if (item.devuelve.todo) return "Es tu parte de vuelta de «" + item.devuelve.nombre + "»: se descontó de ese gasto y no suma como ingreso";
  return item.devuelve.monto > 0 ? "De acá, " + money(item.devuelve.monto) + " se descontaron de «" + item.devuelve.nombre + "». Lo demás suma como ingreso" : "Es de «" + item.devuelve.nombre + "», de otro mes: acá suma como ingreso";
}

// Lo que comparten la hoja de la web y la del celular.
export const FRACCIONES = [{ label: "La mitad", parte: 1 / 2 }, { label: "Un tercio", parte: 1 / 3 }, { label: "Todo", parte: 1 }];
export const montoDeParte = (gasto: Movement, parte: number) => Math.round(Math.min(plenoDe(gasto) * parte, faltaVolver(gasto)));
export const errorDeMonto = (gasto: Movement, monto: number) => (!(monto > 0) ? "Escribí cuánto te devolvieron." : monto > faltaVolver(gasto) + 1 ? "Ese gasto fue de " + money(plenoDe(gasto)) + (gasto.compartido ? " y ya te devolvieron una parte" : "") + ": no puede volver más que eso." : "");
export const COMPARTIDO = {
  boton: "Me devolvieron una parte", otra: "Me devolvieron otra parte", botonIngreso: "Me devolvieron un gasto compartido", noEra: "No es de ese gasto",
  titulo: "Gasto compartido", tituloIngreso: "¿Qué gasto te devolvieron?",
  detalle: (gasto: Movement) => "Pagaste " + money(plenoDe(gasto)) + ". Lo que te devuelvan se descuenta de acá y no figura como ingreso.",
  detalleIngreso: (ingreso: Movement) => "Los " + money(plenoDe(ingreso)) + " se descuentan del gasto que elijas y no figuran como ingreso.",
  yaEntro: "¿Es algo de esto que ya entró?", aMano: "Me lo dieron en efectivo o en otra cuenta",
  aviso: "Si te lo transfieren a una cuenta conectada no lo cargues: cuando entre, te pregunto si es de este gasto.",
};
// Sacar una parte: lo que se había cargado a mano se borra; lo que entró de verdad vuelve a ser un ingreso.
export const seBorraAlQuitar = (item: Movement | undefined) => Boolean(item && item.trust === "manual" && !item.source && item.description.startsWith("Devolución de "));
