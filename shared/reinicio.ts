// Empezar de cero: desde un mes, la persona dice cuánto le había sobrado y cuánto tiene ahorrado, y los números arrancan de ahí.
// Lo de antes no se borra: queda en cada mes para mirarlo, pero no suma ni se compara. Desde ese mes, lo que sobra pasa solo al siguiente.
import { currentCycle, cycleRange, type Cobro, type Reinicio } from "./cobro";
import { money, monthLabel, shiftMonth, todayISO } from "./format";
import { montoEn } from "./monedas";
import { counts, monthTotals, totalesDe, type Currency, type Movement, type NewMovement } from "./movimientos";
import { cambioDelIngreso, cambioDeSeparado, claveDeCuenta, separadoEn, separados, type Cuenta } from "./saldos";

const DIAS_PARA_OFRECERLO = 10; // Más tarde, el mes ya está empezado.
const dias = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export const nombreDeMes = (month: string) => monthLabel(month).replace(/ de \d+$/, "").toLowerCase();

// Con cuánto arrancó ese mes: lo que dijo la persona o, si no lo corrigió, lo que quedó del anterior. Nunca menos de cero.
export function sobranteDe(month: string, movements: Movement[], cobro?: Cobro | null, today = todayISO()) {
  const reinicio = cobro?.reinicio;
  if (!reinicio || month < reinicio.month || month > currentCycle(cobro, today)) return 0;
  let sobra = 0;
  for (let cada = reinicio.month; ; cada = shiftMonth(cada, 1)) {
    sobra = reinicio.sobrantes[cada] ?? sobra;
    if (cada >= month) return Math.round(sobra);
    sobra = Math.max(0, sobra + monthTotals(movements, cada, cobro).available);
  }
}

// Los meses de antes de empezar de cero no se comparan ni entran en los promedios.
export const quedoAfuera = (month: string, cobro?: Cobro | null) => Boolean(cobro?.reinicio && month < cobro.reinicio.month);

// Lo acumulado entre todos los meses que cuentan.
export function acumuladoDe(movements: Movement[], cobro?: Cobro | null, today = todayISO()) {
  if (!cobro?.reinicio) return totalesDe(movements.filter(counts)).available;
  const month = currentCycle(cobro, today);
  return sobranteDe(month, movements, cobro, today) + monthTotals(movements, month, cobro).available;
}

// Los primeros días de un mes, a quien nunca dijo con cuánto arrancó. null: no hay que ofrecerlo.
export function ofrecerReinicio(cobro?: Cobro | null, today = todayISO()): string | null {
  if (cobro?.reinicio) return null;
  const month = currentCycle(cobro, today);
  return dias(cycleRange(month, cobro).from, today) < DIAS_PARA_OFRECERLO ? month : null;
}

// Ya venía usando la app: tiene movimientos de antes de ese mes.
export const veniaDeAntes = (movements: Movement[], month: string, cobro?: Cobro | null) => movements.some((item) => counts(item) && item.date < cycleRange(month, cobro).from);

// Empezar en ese mes, o corregir con cuánto arrancó si ya había empezado antes.
export const empezarEn = (month: string, sobrante: number): Reinicio => ({ month, sobrantes: { [month]: sobrante } });
export const corregirSobrante = (reinicio: Reinicio, month: string, sobrante: number): Reinicio => ({ ...reinicio, sobrantes: { ...reinicio.sobrantes, [month]: sobrante } });

// El sueldo que llegó unos días antes es del mes que empieza (diaDelSueldo): hasta ese día no suma, y hay que decirlo para que no parezca perdido.
export function sueldoAdelantado(movements: Movement[], month: string, cobro?: Cobro | null) {
  const { from, to } = cycleRange(shiftMonth(month, 1), cobro);
  const monto = movements.reduce((sum, item) => (counts(item) && item.propio && item.type === "ingreso" && item.date >= from && item.date <= to ? sum + item.amount : sum), 0);
  return monto > 0 ? { monto: Math.round(monto), desde: from } : null;
}

// ---------- Lo ahorrado hasta ese día ----------

export type LineaDeAhorro = { provider: string; currency: Currency; monto: number };
// Lo que la app ya sabe que está separado, para no volver a escribirlo. Suma lo que se apartó antes de que quedara anotado como movimiento.
export function ahorroDeHoy(movements: Movement[], cuentas: Cuenta[]): LineaDeAhorro[] {
  const lineas = new Map(separados(movements).map(({ provider, currency, monto }) => [provider + ":" + currency, { provider, currency, monto }]));
  for (const cuenta of cuentas) {
    const monto = Math.max(0, cuenta.apartado + separadoEn(cuenta.provider, cuenta.currency, movements));
    if (monto > 0) lineas.set(claveDeCuenta(cuenta), { provider: cuenta.provider, currency: cuenta.currency, monto });
  }
  return [...lineas.values()];
}

// Los movimientos que dejan lo ahorrado como dijo la persona. Van con excluded: esa plata ya la tenía, no salió de lo que entró en ningún mes.
// Solo si dice que hay menos y este mes había separado, esa parte vuelve a lo que le queda.
// cambio: a cuánto tomar cada moneda si nunca entró nada en ella. falta: la moneda que no se pudo pasar a pesos.
export function ajustarAhorro(lineas: LineaDeAhorro[], movements: Movement[], cuentas: Cuenta[], month: string, cobro: Cobro | null, cambio: Partial<Record<Currency, number>>): { nuevos: NewMovement[]; falta: Currency | null } {
  const { from: date } = cycleRange(month, cobro);
  const deEsteMes = movements.filter((item) => !item.excluded && item.date >= date);
  const clave = (linea: Pick<LineaDeAhorro, "provider" | "currency">) => linea.provider + ":" + linea.currency;
  const antes = new Map(ahorroDeHoy(movements, cuentas).map((linea) => [clave(linea), linea]));
  const ahora = new Map<string, LineaDeAhorro>();
  for (const linea of lineas) ahora.set(clave(linea), { ...linea, monto: linea.monto + (ahora.get(clave(linea))?.monto ?? 0) });
  const guardado = new Map(separados(movements).map((entry) => [clave(entry), entry.pesos / entry.monto]));
  const nuevos: NewMovement[] = [];
  for (const id of new Set([...antes.keys(), ...ahora.keys()])) {
    const previo = antes.get(id)?.monto ?? 0;
    const linea = ahora.get(id) ?? { ...antes.get(id)!, monto: 0 };
    if (Math.abs(linea.monto - previo) < 0.01) continue;
    // Si ahora hay menos, sale al mismo cambio con el que se había separado.
    const rate = linea.currency === "ARS" ? null
      : (linea.monto < previo ? guardado.get(id) : undefined) ?? cambioDelIngreso(movements, linea.currency, linea.provider) ?? cambioDelIngreso(movements, linea.currency) ?? cambio[linea.currency] ?? null;
    if (linea.currency !== "ARS" && rate === null) return { nuevos: [], falta: linea.currency };
    const vuelve = Math.min(Math.max(0, previo - linea.monto), Math.max(0, separadoEn(linea.provider, linea.currency, deEsteMes)));
    const suma = cambioDeSeparado(linea, vuelve, 0, rate, date);
    const noSuma = cambioDeSeparado(linea, previo - vuelve, linea.monto, rate, date);
    if (suma) nuevos.push(suma);
    if (noSuma) nuevos.push({ ...noSuma, excluded: true });
  }
  return { nuevos, falta: null };
}

// ---------- Con qué palabras se cuenta ----------

// «Tenés US$ 250 y $ 80.000 aparte.» Vacío si no hay nada ahorrado.
export function textoDeAhorro(lineas: LineaDeAhorro[]) {
  const montos = new Map<Currency, number>();
  for (const { currency, monto } of lineas) montos.set(currency, (montos.get(currency) ?? 0) + monto);
  const partes = [...montos].map(([currency, monto]) => montoEn(monto, currency).replace(/ /g, "\u00a0"));
  return partes.length === 0 ? "" : "Tenés " + (partes.length === 1 ? partes[0] : partes.slice(0, -1).join(", ") + " y " + partes.at(-1)) + " aparte.";
}

const fecha = (day: string) => Number(day.slice(8, 10)) + "/" + Number(day.slice(5, 7));
export const textoDelSobrante = (month: string, sobrante: number) => "Incluye " + money(sobrante) + " que te sobraron de " + nombreDeMes(shiftMonth(month, -1));
export const preguntaDelSobrante = (month: string) => "¿Cuánto te había sobrado de " + nombreDeMes(shiftMonth(month, -1)) + "?";
export const detalleDelSobrante = (month: string, cobro?: Cobro | null) => "Lo que tenías para gastar antes del " + fecha(cycleRange(month, cobro).from) + ", cuando arrancó tu " + nombreDeMes(month) + ". Sin contar el sueldo nuevo ni lo que tenés ahorrado.";
export const invitacion = (month: string, venia: boolean) => (venia
  ? { titulo: "Arrancó " + nombreDeMes(month), detalle: "Decime cuánto te sobró y cuánto tenés ahorrado, y los números empiezan de cero.", boton: "Empezar de cero" }
  : { titulo: "¿Con cuánto arrancás " + nombreDeMes(month) + "?", detalle: "Decime cuánto te sobró y cuánto tenés ahorrado, así lo que ves es lo que tenés.", boton: "Completar" });
export const textoDelAdelantado = ({ monto, desde }: { monto: number; desde: string }, month: string) => "Ya entró tu sueldo de " + nombreDeMes(shiftMonth(month, 1)) + ": " + money(monto) + ". Suma desde el " + fecha(desde) + ".";
export const LO_DE_ANTES = "Lo de antes no se borra: queda en cada mes para mirarlo, pero ya no suma ni se compara.";
