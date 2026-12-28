// Metas de ahorro y guía de presupuesto: datos y reglas que comparten la web y la app del celular.
import { currentCycle, type Cobro } from "./cobro";
import type { Plan } from "./metas";
import { counts, esAhorro, type Movement } from "./movimientos";

export type GoalPeriod = "mensual" | "semestral" | "anual";
export type GoalIcon = "phone" | "laptop" | "trip" | "piggy";
// saved: lo juntado. auto: qué parte de eso se sumó sola desde los movimientos (lo calcula metasConMovimientos).
// savedAt: cuándo se escribió a mano por última vez; null si la base no tiene la migración 017 (entonces no se suma nada solo).
// plan: lo que aceptó separar por mes y para cuándo (shared/metas.ts); null si es una meta sin fecha. ultimo: día del último aporte que se sumó solo.
export type Goal = { id: string; name: string; target: number; saved: number; auto: number; ultimo: string | null; savedAt: string | null; createdAt: string; period: GoalPeriod; icon: GoalIcon; plan: Plan | null };
export type GoalRow = { id: string; name: string; target: number | string; saved: number | string; saved_at?: string | null; created_at?: string | null; period: GoalPeriod; icon: string; due_month?: string | null; plan_from?: string | null; monthly_amount?: number | string | null };

export const GOAL_PERIODS: GoalPeriod[] = ["mensual", "semestral", "anual"];
export const goalFromRow = (row: GoalRow): Goal => ({ id: row.id, name: row.name, target: Number(row.target), saved: Number(row.saved), auto: 0, ultimo: null, savedAt: row.saved_at ?? null, createdAt: row.created_at ?? "", period: row.period, icon: (["phone", "laptop", "trip", "piggy"].includes(row.icon) ? row.icon : "piggy") as GoalIcon, plan: row.due_month && row.plan_from && row.monthly_amount ? { due: row.due_month, from: row.plan_from, monthly: Number(row.monthly_amount) } : null });
export const planToRow = (plan: Plan) => ({ due_month: plan.due, plan_from: plan.from, monthly_amount: plan.monthly });
export const normalizeDigits = (value: string) => value.replace(/^0+(?=\d)/, "");

const palabras = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9ñ]+/).filter((word) => word.length >= 4 && !/^(ahorr|meta|para)/.test(word));

// Lo que se gasta en la categoría Ahorro va solo a las metas: si el movimiento nombra una («Ahorro viaje»), a esa;
// si no, primero se reparte entre las que tienen plan, según lo que pide cada una por mes, y lo que sobra completa las demás
// en orden, de la más vieja a la más nueva. Un plan que arranca más adelante espera su turno. Cuenta desde la última vez que se escribió el monto a mano.
// Lo que se vuelve a usar («Volver a usar») sale primero de lo que sobró y después de las metas, de la última a la primera.
// sinMeta: lo que sobró porque ya estaban todas completas.
export function metasConMovimientos(goals: Goal[], movements: Movement[], cobro?: Cobro | null) {
  const metas = goals.map((goal) => ({ ...goal, saved: goal.saved - (goal.auto ?? 0), auto: 0, ultimo: null as string | null }));
  const orden = [...metas].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let sinMeta = 0;
  for (const aporte of movements.filter((item) => esAhorro(item) && counts(item)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (aporte.type === "ingreso") {
      let quita = aporte.amount - Math.min(sinMeta, aporte.amount);
      sinMeta = Math.max(0, sinMeta - aporte.amount);
      for (const goal of [...orden].reverse()) {
        const parte = Math.min(quita, goal.auto);
        goal.saved -= parte;
        goal.auto -= parte;
        quita -= parte;
      }
      continue;
    }
    const abiertas = orden.filter((goal) => goal.savedAt && Date.parse(aporte.createdAt) > Date.parse(goal.savedAt));
    if (abiertas.length === 0) continue;
    const dice = new Set(palabras(aporte.description + " " + (aporte.note ?? "")));
    let queda = aporte.amount;
    const sumar = (goal: Goal, amount: number) => {
      const parte = Math.min(queda, amount, Math.max(0, goal.target - goal.saved));
      if (!(parte > 0)) return;
      goal.saved += parte;
      goal.auto += parte;
      goal.ultimo = aporte.date;
      queda -= parte;
    };
    abiertas.filter((entry) => palabras(entry.name).some((word) => dice.has(word))).forEach((goal) => sumar(goal, queda));
    const conPlan = abiertas.filter((goal) => goal.plan && goal.plan.from <= currentCycle(cobro, aporte.date) && goal.saved < goal.target);
    const porMes = conPlan.reduce((total, goal) => total + goal.plan!.monthly, 0);
    const aRepartir = queda;
    conPlan.forEach((goal) => sumar(goal, (aRepartir * goal.plan!.monthly) / porMes));
    [...conPlan, ...abiertas].forEach((goal) => sumar(goal, queda));
    sinMeta += queda;
  }
  return { metas, sinMeta };
}

// El ícono se elige solo según el nombre de la meta.
export const detectGoalIcon = (name: string): GoalIcon => {
  const value = name.toLowerCase();
  if (/(iphone|celular|teléfono|telefono|móvil|movil|smartphone)/.test(value)) return "phone";
  if (/(notebook|laptop|computadora|pc|ordenador)/.test(value)) return "laptop";
  if (/(viaje|vacaciones|avión|avion|vuelo|turismo)/.test(value)) return "trip";
  return "piggy";
};

export type BudgetKey = "hogar" | "comida" | "impuestos" | "deudas" | "transporte" | "personal" | "ahorro";
export const BUDGET_GUIDE: { key: BudgetKey; label: string; percentage: number; color: string; note: string }[] = [
  { key: "hogar", label: "Hogar", percentage: 30, color: "#66864f", note: "Alquiler, expensas, servicios y mantenimiento." },
  { key: "comida", label: "Comida", percentage: 15, color: "#b4863f", note: "Compras del hogar y comidas cotidianas." },
  { key: "deudas", label: "Deudas", percentage: 15, color: "#b46b78", note: "Tarjetas: que las cuotas no comprometan todo tu ingreso." },
  { key: "impuestos", label: "Impuestos", percentage: 10, color: "#8b6d55", note: "Separá una parte para obligaciones previsibles." },
  { key: "transporte", label: "Transporte", percentage: 10, color: "#4f7d98", note: "Movilidad, combustible y mantenimiento." },
  { key: "personal", label: "Personal y salidas", percentage: 10, color: "#7a6190", note: "Salud, gustos, salidas, regalos y todo lo que no entra en las otras." },
  { key: "ahorro", label: "Ahorro", percentage: 10, color: "#4d8565", note: "Fondo de emergencia y objetivos." },
];
// En qué renglón de la guía cae cada categoría de gastos. Las que no están (y las propias), en «Personal y salidas».
const RENGLON: Record<string, BudgetKey> = { hogar: "hogar", comida: "comida", tarjeta: "deudas", impuestos: "impuestos", transporte: "transporte", ahorro: "ahorro" };
export const renglonDe = (category: string): BudgetKey => RENGLON[category] ?? "personal";
