// Comparar este mes con el anterior a la misma altura: medio mes contra uno entero siempre «mejora» y engaña.
// Lo usan la web y la app del celular, en Inicio.
import { cycleRange, currentCycle, type Cobro } from "./cobro";
import { shiftMonth, shortMonth, todayISO } from "./format";
import { totalesDe, type Movement } from "./movimientos";
import { quedoAfuera } from "./reinicio";

const mas = (day: string, days: number) => {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + days);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
};
const dias = (from: string, to: string) => Math.round((new Date(to + "T12:00:00").getTime() - new Date(from + "T12:00:00").getTime()) / 86_400_000);

// En los gráficos, los meses de antes de empezar a usar la app no ocupan lugar. Siempre quedan al menos dos.
export function sinMesesVacios<T>(filas: T[], tieneDatos: (fila: T) => boolean) {
  const primero = filas.findIndex(tieneDatos);
  return filas.slice(Math.max(0, Math.min(primero === -1 ? filas.length : primero, filas.length - 2)));
}

// Cuánto cambió, en %. null: no hay con qué comparar, o el cambio no llega al 1 %.
export type Comparacion = { ingresos: number | null; gastos: number | null; contra: string };

export function compararConElAnterior(movements: Pick<Movement, "date" | "type" | "amount" | "category">[], month: string, cobro?: Cobro | null, today = todayISO()): Comparacion {
  const anterior = shiftMonth(month, -1);
  if (quedoAfuera(anterior, cobro)) return { ingresos: null, gastos: null, contra: shortMonth(anterior) };
  const actual = cycleRange(month, cobro);
  const previo = cycleRange(anterior, cobro);
  // El mes en curso se corta hoy; el anterior, la misma cantidad de días después de empezar.
  const enCurso = month === currentCycle(cobro, today);
  const hasta = enCurso ? today : actual.to;
  const corte = enCurso ? mas(previo.from, dias(actual.from, today)) : previo.to;
  const hastaPrevio = corte < previo.to ? corte : previo.to;
  const suma = (type: Movement["type"], from: string, to: string) => totalesDe(movements.filter((item) => item.date >= from && item.date <= to))[type === "ingreso" ? "income" : "expense"];
  const cambio = (type: Movement["type"]) => {
    const antes = suma(type, previo.from, hastaPrevio);
    const ahora = suma(type, actual.from, hasta);
    if (!(antes > 0) || !(ahora > 0)) return null;
    const parte = Math.round((ahora / antes - 1) * 100);
    return parte === 0 ? null : Math.min(999, parte);
  };
  return { ingresos: cambio("ingreso"), gastos: cambio("gasto"), contra: shortMonth(anterior) };
}
