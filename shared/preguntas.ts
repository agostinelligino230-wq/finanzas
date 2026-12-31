// Lo que la app no puede saber sola: se pregunta de a una cosa, con un toque, y la respuesta queda guardada.
// Acá se decide qué preguntar, con qué palabras y qué se guarda; cada app solo lo muestra y lo guarda con su cliente.
import { cycleRange, type Cobro } from "./cobro";
import { preguntasDeCompartidos } from "./compartidos";
import type { FixedRowView } from "./fijos";
import { diaCorto, elDia, money } from "./format";
import { counts, type Movement } from "./movimientos";
import { diaDe, diaDelSueldo, DIAS_ANTES, nombreDeCuenta, OTRA_CUENTA, type Cuenta } from "./saldos";
import { dudasDePago, NINGUNO, pendientesConPago, type OpcionDePago } from "./un-pago";
import type { CardStatement, CreditCard } from "./tarjetas";

// Las columnas de «movements» que cambia una respuesta.
export type CambioDeMovimiento = { id: string; values: Partial<{ paid_via: string | null; account: string; movement_type: Movement["type"]; category: string; description: string; movement_date: string; excluded: boolean; amount: number; exchange_rate: number; confirmed_at: string; reviewed_at: string | null }> };
export type Respuesta = {
  cambios: CambioDeMovimiento[];
  cobraEn?: string; // Desde ahora, lo que se pasa desde esa cuenta es el sueldo («pay_account»).
  pagar?: { row: FixedRowView; amount: number; con: string }; // Marcar ese fijo como pagado, con ese movimiento.
};
export type OpcionDeRespuesta = { id: string; label: string; detalle?: string; respuesta: Respuesta };
// opciones: si hay una sola es «Sí»; no: la que no elige ninguna.
export type Pregunta = { clave: string; titulo: string; detalle: string; opciones: OpcionDeRespuesta[]; no: { label: string; respuesta: Respuesta } };

const DIAS = 45; // Un pase más viejo ya no cambia el mes en curso.
const haceDias = (day: string, count: number) => new Date(Date.parse(day) - count * 86400000).toISOString().slice(0, 10);
const cuando = (day: string | null) => (day ? diaCorto(day).toLowerCase() : "");
const conMonto = (opcion: OpcionDePago) => [money(opcion.monto), cuando(opcion.fecha)].filter(Boolean).join(" · ");

const arranqueDe = (cobro?: Cobro | null) => (cobro?.reinicio ? cycleRange(cobro.reinicio.month, cobro).from : null);
const desdeCuando = (today: string, cobro?: Cobro | null) => { const arranque = arranqueDe(cobro); return [haceDias(today, DIAS), ...(arranque ? [haceDias(arranque, DIAS_ANTES)] : [])].sort().at(-1)!; };

// Recién entró plata que parece una devolución: en Inicio va antes que la invitación a empezar de cero.
export const hayCompartidos = (movements: Movement[], today: string, cobro?: Cobro | null) => preguntasDeCompartidos(movements, today, desdeCuando(today, cobro)).length > 0;

export type DatosDePreguntas = {
  movements: Movement[]; // La lista ya ordenada (ordenarPagos).
  rows: FixedRowView[]; month: string; // Los fijos del mes en curso, sin los que van adentro de un resumen.
  cards: CreditCard[]; statements: CardStatement[]; cuentas: Cuenta[]; cobraEn: string | null; cobro?: Cobro | null; today: string;
};

export function preguntasDe({ movements, rows, month, cards, statements, cuentas, cobraEn, cobro, today }: DatosDePreguntas): Pregunta[] {
  // Si empezó de cero, lo de antes ya no cambia nada: solo importa el sueldo que se pasó unos días antes de ese mes.
  const arranque = arranqueDe(cobro);
  const desde = desdeCuando(today, cobro);

  // 1) ¿Lo que pasaste desde esa cuenta es tu sueldo? Solo si la app nunca vio entrar plata ahí: si la vio, ya está contada.
  const pases = movements.filter((item) => item.propio && diaDe(item.createdAt) >= desde);
  const sueldos = pases.filter((item) => item.type === "gasto" && item.excluded && !item.pagoCon && !movements.some((otro) => otro.source === item.source && otro.type === "ingreso" && !otro.propio && counts(otro) && otro.date >= haceDias(item.date, DIAS))).map((item): Pregunta => {
    const day = diaDelSueldo(item.date, cobro);
    const cuenta = nombreDeCuenta(item.source);
    return {
      clave: "sueldo:" + item.id, titulo: "¿Los " + money(item.amount) + " que pasaste de " + cuenta + " son un ingreso?",
      detalle: "Fue " + elDia(item.date) + ". No vi entrar plata en esa cuenta: si es tu sueldo, lo sumo" + (day !== item.date ? " al mes que empieza " + elDia(day) : "") + " y los próximos entran solos.",
      opciones: [{ id: "si", label: "Sí, es un ingreso", respuesta: esIngreso(item, cobro) }],
      no: { label: cobraEn === item.source ? "No, esta vez no" : "No, ya estaba contado", respuesta: { cambios: [{ id: item.id, values: { paid_via: NINGUNO } }] } },
    };
  });

  // 2) Un fijo pagado y otro gasto que parecen lo mismo.
  const dudas = dudasDePago(movements, cards, statements, today).filter(({ fijo }) => !arranque || fijo.date >= arranque);
  const pagos = dudas.map(({ fijo, opciones }): Pregunta => ({
    clave: "pago:" + fijo.id, titulo: opciones.length === 1 ? "¿Es el mismo pago?" : "¿Con cuál pagaste " + fijo.description + "?",
    detalle: opciones.length === 1 ? "Marcaste " + fijo.description + " (" + money(fijo.amount) + ") y también figura «" + opciones[0].texto + "», " + conMonto(opciones[0]) + "." : "Marcaste " + money(fijo.amount) + " y hay más de un gasto que puede ser ese pago.",
    opciones: opciones.map((opcion) => ({ id: opcion.clave, label: opciones.length === 1 ? "Sí, es el mismo" : opcion.texto, detalle: opciones.length === 1 ? undefined : conMonto(opcion), respuesta: { cambios: [{ id: fijo.id, values: { paid_via: opcion.clave } }] } })),
    no: { label: opciones.length === 1 ? "No, son dos gastos" : "Con ninguno", respuesta: { cambios: [{ id: fijo.id, values: { paid_via: NINGUNO } }] } },
  }));

  // 3) Un fijo sin marcar que quizás ya se pagó.
  const nombradas = new Set(dudas.flatMap(({ opciones }) => opciones.map((opcion) => opcion.clave)));
  const pendientes = pendientesConPago(movements, rows, month, cobro).flatMap(({ row, opciones }): Pregunta[] => {
    const libres = opciones.filter((opcion) => !nombradas.has(opcion.clave));
    if (libres.length === 0) return [];
    return [{
      clave: "pendiente:" + row.item.id, titulo: "¿Ya pagaste " + row.item.name + "?",
      detalle: libres.length === 1 ? "Salió «" + libres[0].texto + "», " + conMonto(libres[0]) + ". Si es ese pago, lo marco y suma una sola vez." : "Hay más de un gasto que puede ser ese pago. Elegí cuál y lo marco.",
      opciones: libres.map((opcion) => ({ id: opcion.clave, label: libres.length === 1 ? "Sí, es ese pago" : opcion.texto, detalle: libres.length === 1 ? undefined : conMonto(opcion), respuesta: { cambios: [], pagar: { row, amount: opcion.monto, con: opcion.clave } } })),
      no: { label: libres.length === 1 ? "No, es otra cosa" : "Con ninguno", respuesta: { cambios: libres.map((opcion) => ({ id: opcion.clave.slice(4), values: { paid_via: NINGUNO } })) } },
    }];
  });

  // 4) A qué cuenta fue un pase, para que los saldos den bien. Solo si hay otra cuenta cargada a la que pudo ir.
  const destinos = pases.filter((item) => !item.cuenta).flatMap((item): Pregunta[] => {
    const posibles = cuentas.filter((cuenta) => cuenta.provider !== item.source && cuenta.currency === item.currency && Date.parse(item.createdAt) > Date.parse(cuenta.saldoAl));
    if (posibles.length === 0) return [];
    return [{
      clave: "destino:" + item.id, titulo: "¿A qué cuenta fueron los " + money(item.amount) + "?",
      detalle: "Los pasaste de " + nombreDeCuenta(item.source) + " a otra cuenta tuya, " + elDia(diaDe(item.createdAt)) + ".",
      opciones: posibles.map((cuenta) => ({ id: cuenta.provider, label: nombreDeCuenta(cuenta.provider), respuesta: { cambios: [{ id: item.id, values: { account: cuenta.provider } }] } })),
      no: { label: "A otra", respuesta: { cambios: [{ id: item.id, values: { account: OTRA_CUENTA } }] } },
    }];
  });

  // 5) Lo que entró, ¿es la parte de otro en un gasto compartido? Va primero: recién entró y cambia lo que queda.
  const compartidos = preguntasDeCompartidos(movements, today, desde);

  return [...compartidos, ...sueldos, ...pagos, ...pendientes, ...destinos];
}

// Un pase propio que en realidad es plata que entró (el sueldo), y volver atrás.
export const esIngreso = (item: Movement, cobro?: Cobro | null): Respuesta => ({
  cobraEn: item.source ?? undefined,
  cambios: [{ id: item.id, values: { movement_type: "ingreso", category: "salario", description: descripcionDelSueldo(item.source), movement_date: diaDelSueldo(diaDe(item.createdAt), cobro), excluded: false, paid_via: null } }],
});
export const noEsIngreso = (item: Movement): Respuesta => ({
  cambios: [{ id: item.id, values: { movement_type: "gasto", category: "transferencias", description: "Pase a otra cuenta tuya (" + nombreDeCuenta(item.source) + ")", movement_date: diaDe(item.createdAt), excluded: true, paid_via: NINGUNO } }],
});
// «Son dos gastos distintos» y volver a dejar que la app los una. fijo: el id del gasto del fijo.
export const separarPago = (fijo: string): Respuesta => ({ cambios: [{ id: fijo, values: { paid_via: NINGUNO } }] });
export const volverAUnir = (fijo: string): Respuesta => ({ cambios: [{ id: fijo, values: { paid_via: null } }] });
// Un sueldo que cuenta para otro día: cuándo se pasó de verdad.
export const notaDelSueldo = (item: Movement) => (item.propio && item.type === "ingreso" && diaDe(item.createdAt) !== item.date ? "Lo pasaste " + elDia(diaDe(item.createdAt)) + " y cuenta para el mes que empieza " + elDia(item.date) : "");

export const descripcionDelSueldo = (source: string | null) => "Sueldo (" + nombreDeCuenta(source) + ")";

// Cómo queda un movimiento con lo que se contestó (para mostrarlo al instante, antes de volver a pedir la lista).
export const conCambio = (item: Movement, { values }: CambioDeMovimiento): Movement => ({
  ...item, pagoCon: values.paid_via === undefined ? item.pagoCon : values.paid_via, cuenta: values.account ?? item.cuenta, type: values.movement_type ?? item.type, category: values.category ?? item.category,
  description: values.description ?? item.description, date: values.movement_date ?? item.date, excluded: values.excluded ?? item.excluded,
  amount: values.amount ?? item.amount, rate: values.exchange_rate ?? item.rate, confirmedAt: values.confirmed_at ?? item.confirmedAt, revisado: values.reviewed_at === undefined ? item.revisado : values.reviewed_at !== null,
});
