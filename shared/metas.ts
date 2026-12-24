// El plan de una meta: cuánto separar por mes para llegar a la fecha, qué opciones hay y cómo viene.
// Son cuentas (nada de IA): lo usan la web, la app del celular, los avisos y el chat.
import { BUDGET_GUIDE, type Goal } from "./ahorro";
import { currentCycle, cycleRange, type Cobro } from "./cobro";
import { money, monthLabel, monthsBetween, shiftMonth, todayISO } from "./format";

export type Plan = { due: string; from: string; monthly: number };
// total: lo que suma con las otras metas, en el mes que más se junta. parte: qué porcentaje de lo que entra es ese total (null si no se sabe cuánto entra).
export type Opcion = Plan & { titulo: string; total: number; parte: number | null };
// falta: cuánto queda por separar este mes para ir al día. atraso: lo que se debe de meses anteriores.
// nuevo: el plan recalculado para llegar igual a la fecha (solo si va atrás o la fecha ya pasó).
export type EstadoMeta = { goal: Goal; completa: boolean; falta: number; atraso: number; nuevo: Plan | null };

const aMil = (value: number) => Math.max(1000, Math.ceil(value / 1000) * 1000);
export const mesEnTexto = (month: string) => monthLabel(month).toLowerCase();

// Dónde está parado hoy: el mes de la persona y qué día de ese mes es.
export type Hoy = { month: string; dia: number; diasTotal: number };
export function hoyEn(cobro?: Cobro | null, today = todayISO()): Hoy {
  const month = currentCycle(cobro, today);
  const { from, to } = cycleRange(month, cobro);
  const dias = (end: string) => Math.round((Date.parse(end) - Date.parse(from)) / 86400000) + 1;
  return { month, dia: dias(today), diasTotal: dias(to) };
}
// Se arranca este mes si queda al menos la mitad; si no, con lo que entre el que viene (salvo que la fecha ya esté encima).
const arranque = ({ month, dia, diasTotal }: Hoy, due: string | null) => (dia <= diasTotal / 2 || (due !== null && due <= shiftMonth(month, 1)) ? month : shiftMonth(month, 1));
// Meses para separar: desde «from» hasta el anterior a la fecha, así la plata está cuando empieza ese mes.
const cuotas = (from: string, due: string) => Math.max(1, monthsBetween(from, due));

export function planPara(faltan: number, from: string, due: string): Plan {
  return { due, from, monthly: aMil(faltan / cuotas(from, due)) };
}

// Opciones para elegir. Con fecha: la que pidió y, si se lleva más del 10 % de lo que entra, otras más tranquilas.
// Sin fecha: a distinto ritmo. actual: el plan que ya tiene, para poder dejarlo como está. desde: el mes en que sigue un plan ya empezado. otras: las metas que ya tienen plan; se suman al total y esta puede arrancar cuando se termina la última.
export function opcionesDePlan({ faltan, hoy, due, ingreso, otras = [], actual = null, desde = null }: { faltan: number; hoy: Hoy; due: string | null; ingreso: number; otras?: Goal[]; actual?: Plan | null; desde?: string | null }): Opcion[] {
  if (!(faltan > 0)) return [];
  const from = desde ?? arranque(hoy, due);
  const planes = otras.flatMap(({ name, plan }) => (plan && plan.due > from ? [{ ...plan, name }] : []));
  const opcion = (titulo: string, plan: Plan): Opcion => {
    const enMes = (month: string) => planes.filter((otra) => otra.from <= month && month < otra.due).reduce((sum, otra) => sum + otra.monthly, 0);
    const total = plan.monthly + Math.max(...Array.from({ length: cuotas(plan.from, plan.due) }, (_, index) => enMes(shiftMonth(plan.from, index))));
    return { ...plan, titulo, total, parte: ingreso > 0 ? (total / ingreso) * 100 : null };
  };
  const enMeses = (count: number) => planPara(faltan, from, shiftMonth(from, count));
  const opciones = actual ? [opcion("Tu plan", actual)] : due ? [opcion("Para tu fecha", planPara(faltan, from, due))] : [];
  const pedido = due ? cuotas(from, due) : 0;
  const ritmos = ingreso > 0 ? [0.2, 0.1, 0.05].map((part) => Math.ceil(faltan / (ingreso * part))) : due ? [] : [3, 6, 12];
  if (due && opciones[0].parte !== null && opciones[0].parte <= 10) return opciones;
  const meses = [...new Set(ritmos)].filter((count) => count > pedido && count <= 60).slice(0, due ? 2 : 3);
  if (!due && meses.length === 0) meses.push(60);
  const titulos = due ? ["Más tranquilo", "Sin apuro"] : ["Rápido", "Intermedio", "Sin apuro"];
  // Cuando se termina la última, la plata de esa cuota queda libre para esta.
  const ultima = planes.sort((a, b) => a.due.localeCompare(b.due)).at(-1);
  const despues = ultima && (!due || ultima.due < due) ? [opcion("Cuando termines «" + ultima.name + "»", planPara(faltan, ultima.due, due ?? shiftMonth(ultima.due, Math.min(60, Math.ceil(faltan / ultima.monthly)))))] : [];
  return [...opciones, ...meses.map((count, index) => opcion(titulos[index], enMeses(count))), ...despues.filter((item) => item.from !== actual?.from || item.due !== actual.due)];
}

export const textoDelPlan = (plan: Plan) => {
  const count = cuotas(plan.from, plan.due);
  return count === 1 ? money(plan.monthly) + " en " + mesEnTexto(plan.from) : money(plan.monthly) + " por mes, de " + mesEnTexto(plan.from) + " a " + mesEnTexto(shiftMonth(plan.due, -1));
};

export function estadoDeMeta(goal: Goal, month: string): EstadoMeta {
  const faltan = Math.max(0, goal.target - goal.saved);
  const base = { goal, completa: faltan === 0, falta: 0, atraso: 0, nuevo: null };
  if (faltan === 0 || !goal.plan || month < goal.plan.from) return base;
  // Al terminar este mes tendría que faltar solo lo de los meses que quedan. Así también vale si corregís lo ahorrado a mano.
  const quedan = Math.max(1, monthsBetween(month, goal.plan.due));
  const falta = Math.min(faltan, Math.max(0, faltan - goal.plan.monthly * (quedan - 1)));
  const atraso = Math.max(0, falta - goal.plan.monthly);
  // Una diferencia chica (menos del 5 % de la cuota) no es ir atrás.
  const atras = atraso > goal.plan.monthly * 0.05 || month >= goal.plan.due;
  const due = month >= goal.plan.due ? shiftMonth(month, Math.max(1, Math.ceil(faltan / goal.plan.monthly))) : goal.plan.due;
  return { ...base, falta, atraso: atras ? atraso : 0, nuevo: atras ? planPara(faltan, month, due) : null };
}

// Al cambiar un plan ya empezado: si lo de este mes está, se sigue desde el que viene.
export const mesQueSigue = ({ goal, falta }: EstadoMeta, month: string) => (goal.plan && goal.plan.from <= month ? (falta > 0 ? month : shiftMonth(month, 1)) : null);

// En qué anda la meta, en dos palabras.
export function etiquetaDeMeta({ goal, completa, falta, nuevo }: EstadoMeta, month: string): { texto: string; tono: "bien" | "ojo" | "info" } {
  if (completa) return { texto: "¡Lista!", tono: "bien" };
  if (!goal.plan) return { texto: "Sin fecha", tono: "info" };
  if (month < goal.plan.from) return { texto: "Arranca después", tono: "info" };
  if (nuevo) return { texto: month >= goal.plan.due ? "Llegó la fecha" : "Atrasada", tono: "ojo" };
  return falta > 0 ? { texto: "En camino", tono: "info" } : { texto: "Al día", tono: "bien" };
}

// Lo que hay que reservar este mes para las metas con plan. Lo atrasado no se carga todo junto: primero se propone un plan nuevo.
export const reservaDelMes = (estados: EstadoMeta[]) => estados.reduce((total, item) => total + Math.min(item.falta, item.goal.plan?.monthly ?? 0), 0);

// La guía de presupuesto con el plan adentro: Ahorro pasa a ser lo que pide el plan y el resto se achica parejo para que siga dando 100.
export function guiaConPlan(parteAhorro: number | null) {
  if (parteAhorro === null) return BUDGET_GUIDE;
  const ahorro = Math.min(60, Math.max(1, Math.round(parteAhorro)));
  const original = BUDGET_GUIDE.find((item) => item.key === "ahorro")!.percentage;
  return BUDGET_GUIDE.map((item) => ({ ...item, percentage: item.key === "ahorro" ? ahorro : Math.round((item.percentage * (100 - ahorro)) / (100 - original)) }));
}

// Para la bienvenida: en qué se puede repartir lo que entra, en cuatro renglones y no en siete.
export function repartoDe(ingreso: number, parteAhorro: number | null = null) {
  const guia = guiaConPlan(parteAhorro);
  const parte = (...keys: string[]) => guia.filter((item) => keys.includes(item.key)).reduce((total, item) => total + item.percentage, 0);
  const ahorro = parte("ahorro"), tarjetas = parte("deudas"), gustos = parte("personal");
  return [
    { key: "casa", label: "Casa, comida, transporte e impuestos", percentage: 100 - ahorro - tarjetas - gustos, color: "#66864f" },
    { key: "tarjetas", label: "Tarjetas y cuotas", percentage: tarjetas, color: "#b46b78" },
    { key: "gustos", label: "Gustos y salidas", percentage: gustos, color: "#7a6190" },
    { key: "ahorro", label: "Ahorro", percentage: ahorro, color: "#4d8565" },
  ].map((item) => ({ ...item, amount: Math.round((ingreso * item.percentage) / 100 / 1000) * 1000 }));
}

// Para empezar sin pensar: un toque y queda el nombre puesto.
export const IDEAS_DE_META = ["Vacaciones", "Fondo de emergencia", "Celular", "Auto o moto", "Mudanza"];
