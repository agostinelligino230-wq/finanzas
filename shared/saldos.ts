// Cuánta plata hay de verdad en cada cuenta. La persona pone el saldo una vez y de ahí en más se mueve solo con lo que avisa
// cada banco o billetera. Si no coincide, lo corrige: lo que no se pudo explicar queda como «Sin identificar».
// También lo que aparta: está en la cuenta, pero no figura como plata para gastar.
import { currentCycle, cycleRange, inCycle, type Cobro } from "./cobro";
import { esCompraConTarjeta } from "./compras-tarjeta";
import { money, shiftMonth, usd } from "./format";
import { counts, esSeguro, type Currency, type Movement } from "./movimientos";
import { findProvider } from "./providers";

// Una por entidad y moneda. saldo: lo que dijo la persona, y saldoAl: cuándo. apartado: cuánto de eso no es para gastar.
export type Cuenta = { provider: string; currency: Currency; saldo: number; saldoAl: string; apartado: number; apartadoAl: string | null };
export type CuentaRow = { provider: string; currency: string; balance: number | string; balance_at: string; reserved: number | string; reserved_at: string | null };
export const EFECTIVO = "efectivo";
export const OTRA_CUENTA = "otra"; // Un pase a una cuenta propia que no está cargada.
export const AJUSTE = "ajuste"; // «source» de lo que quedó sin identificar.
export const cuentaFromRow = (row: CuentaRow): Cuenta => ({ provider: row.provider, currency: row.currency === "USD" ? "USD" : "ARS", saldo: Number(row.balance), saldoAl: row.balance_at, apartado: Number(row.reserved), apartadoAl: row.reserved_at });
export const nombreDeCuenta = (id: string | null) => (id === EFECTIVO ? "Efectivo" : findProvider(id)?.name ?? "Otra cuenta");
export const claveDeCuenta = (cuenta: Pick<Cuenta, "provider" | "currency">) => cuenta.provider + ":" + cuenta.currency;

const centavos = (value: number) => Math.round(value * 100) / 100;
// El día en Argentina (UTC−3 todo el año) de una fecha con hora.
export const diaDe = (iso: string) => new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(0, 10);
const enMoneda = (item: Movement, currency: Currency) => (item.currency !== currency ? 0 : currency === "USD" ? item.original ?? 0 : item.amount + item.yaSumado);

// Ya pasó, y pasó después de que la persona puso el saldo.
function cuentaDesde(item: Movement, saldoAl: string, today: string) {
  // Un sueldo que cuenta para el mes que empieza tiene otra fecha: la plata se movió cuando llegó el aviso.
  const day = item.propio ? diaDe(item.createdAt) : item.date;
  return Date.parse(item.createdAt) > Date.parse(saldoAl) && day >= diaDe(saldoAl) && day <= today && (item.type === "ingreso" || item.paid);
}

// Cuánto movió ese movimiento en esa cuenta.
function efecto(item: Movement, cuenta: Cuenta, today: string) {
  if (item.source === AJUSTE || !esSeguro(item) || !cuentaDesde(item, cuenta.saldoAl, today)) return 0;
  const value = enMoneda(item, cuenta.currency);
  if (item.propio) {
    if (item.cuenta === cuenta.provider) return value;
    // El sueldo que se pasa entró y salió de esa cuenta: no le cambia el saldo.
    return item.source === cuenta.provider && item.type === "gasto" ? -value : 0;
  }
  // Una compra con tarjeta de crédito no sale de la cuenta hasta que se paga el resumen.
  if (item.source === cuenta.provider ? esCompraConTarjeta(item) : item.cuenta !== cuenta.provider) return 0;
  return item.type === "ingreso" ? value : -value;
}

export const saldoDe = (cuenta: Cuenta, movements: Movement[], today: string) => centavos(movements.reduce((total, item) => total + efecto(item, cuenta, today), cuenta.saldo));

// Lo que se cargó a mano (o se marcó pagado) y no se sabe de qué cuenta salió: falta en alguna, así que se resta del total.
const sinCuenta = (movements: Movement[], desde: string, today: string) => movements.filter((item) =>
  counts(item) && !item.cuenta && !item.unido && !item.propio && item.source !== AJUSTE && !findProvider(item.source) && cuentaDesde(item, desde, today));

export type SaldoDeCuenta = { cuenta: Cuenta; saldo: number; libre: number; pesos: number | null };
export type Plata = {
  real: boolean; // Hay saldos cargados: lo que queda sale de las cuentas y no de restar movimientos.
  cuentas: SaldoDeCuenta[]; total: number; apartado: number; sinCuenta: number; libre: number;
  apartadoEsteMes: number; // Sin saldos cargados: lo que se apartó este mes se descuenta de lo que queda.
  sinCotizar: boolean; // Hay dólares y no se supo a cuánto pasarlos: no están sumados.
};

// La del último movimiento en dólares, por si la de hoy no responde.
const ultimaCotizacion = (movements: Movement[]) => movements.reduce<Movement | null>((ultimo, item) => (item.currency === "USD" && item.rate && (!ultimo || item.date > ultimo.date) ? item : ultimo), null)?.rate ?? null;

// dolar: cuánto dan por cada dólar hoy (compra). Sin ninguna cotización, lo que hay en dólares se muestra aparte y no suma.
export function plataDe(cuentas: Cuenta[], movements: Movement[], { today, cobro, dolar }: { today: string; cobro?: Cobro | null; dolar: number | null }): Plata {
  const month = currentCycle(cobro, today);
  const cambio = dolar ?? ultimaCotizacion(movements);
  const enPesos = (value: number, currency: Currency) => (currency === "ARS" ? value : cambio === null ? null : value * cambio);
  const lista = cuentas.map((cuenta): SaldoDeCuenta => {
    const saldo = saldoDe(cuenta, movements, today);
    return { cuenta, saldo, libre: centavos(saldo - Math.min(cuenta.apartado, Math.max(0, saldo))), pesos: enPesos(saldo, cuenta.currency) };
  });
  // Una cuenta con todo apartado es solo una reserva: no alcanza para saber cuánto hay para gastar.
  const real = lista.some(({ cuenta, libre }) => !(cuenta.apartado > 0 && libre <= 0));
  const total = lista.reduce((sum, entry) => sum + (entry.pesos ?? 0), 0);
  const apartado = lista.reduce((sum, { cuenta, saldo, libre }) => sum + (enPesos(saldo - libre, cuenta.currency) ?? 0), 0);
  const desde = cuentas.reduce<string | null>((min, cuenta) => (min === null || Date.parse(cuenta.saldoAl) < Date.parse(min) ? cuenta.saldoAl : min), null);
  const aparte = desde === null ? 0 : sinCuenta(movements, desde, today).reduce((sum, item) => sum + (item.type === "gasto" ? 1 : -1) * (item.amount + item.yaSumado), 0);
  return {
    real, cuentas: lista, sinCotizar: lista.some(({ saldo, pesos }) => pesos === null && saldo !== 0), total: Math.round(total), apartado: Math.round(apartado), sinCuenta: Math.round(aparte), libre: Math.round(total - apartado - aparte),
    apartadoEsteMes: Math.round(cuentas.reduce((sum, cuenta) => sum + (cuenta.apartadoAl && inCycle(diaDe(cuenta.apartadoAl), month, cobro) ? enPesos(cuenta.apartado, cuenta.currency) ?? 0 : 0), 0)),
  };
}

// Lo que queda para gastar: lo que hay en las cuentas o, sin saldos, lo que entró menos lo que salió. Siempre sin lo apartado.
export const loQueQueda = (plata: Plata | null, segunMovimientos: number) => (!plata ? segunMovimientos : plata.real ? plata.libre : segunMovimientos - plata.apartadoEsteMes);

// Corregir un saldo. Primero se explica con lo que no se sabía de qué cuenta había salido (asignar); el resto queda sin identificar.
export function corregirSaldo(cuenta: Cuenta, nuevo: number, movements: Movement[], today: string) {
  let falta = centavos(nuevo - saldoDe(cuenta, movements, today));
  const tipo = falta < 0 ? "gasto" : "ingreso";
  const asignar: string[] = [];
  if (cuenta.currency === "ARS") {
    for (const item of sinCuenta(movements, cuenta.saldoAl, today).filter((entry) => entry.type === tipo && entry.currency === "ARS").sort((a, b) => enMoneda(b, "ARS") - enMoneda(a, "ARS"))) {
      const value = enMoneda(item, "ARS");
      if (value > Math.abs(falta) + 1) continue;
      asignar.push(item.id);
      falta = centavos(falta - (tipo === "gasto" ? -value : value));
    }
  }
  return { sinIdentificar: Math.abs(falta) < 1 ? 0 : falta, asignar };
}

// Las entidades que ya mandan movimientos y todavía no tienen saldo, para ofrecerlas primero.
export function cuentasQueFaltan(cuentas: Cuenta[], movements: Movement[], desde: string) {
  const vistas = new Map<string, { provider: string; currency: Currency }>();
  for (const item of movements) {
    if (item.date < desde || !findProvider(item.source) || esCompraConTarjeta(item)) continue;
    const entry = { provider: item.source!, currency: item.currency };
    vistas.set(claveDeCuenta(entry), entry);
  }
  return [...vistas.values()].filter((entry) => !cuentas.some((cuenta) => claveDeCuenta(cuenta) === claveDeCuenta(entry)));
}

// ---------- Pases entre cuentas propias ----------

const DIAS_ANTES = 7;

// El sueldo que se pasa unos días antes de que empiece el mes de la persona es del mes que empieza.
export function diaDelSueldo(date: string, cobro?: Cobro | null) {
  if (!cobro || (!cobro.dia && !cobro.ultimoHabil)) return date;
  const { from } = cycleRange(shiftMonth(currentCycle(cobro, date), 1), cobro);
  return (Date.parse(from) - Date.parse(date)) / 86400000 <= DIAS_ANTES ? from : date;
}

// A qué cuenta fue cada pase: si ya lo contestó para ese mismo CBU, CVU o alias, no se pregunta otra vez.
export function conDestino(movements: Movement[]): Movement[] {
  const sabidos = new Map<string, string>();
  for (const item of movements) if (item.propio && item.cuenta && item.counterpartyRef && !sabidos.has(item.counterpartyRef)) sabidos.set(item.counterpartyRef, item.cuenta);
  if (sabidos.size === 0) return movements;
  return movements.map((item) => (item.propio && !item.cuenta && item.counterpartyRef && sabidos.has(item.counterpartyRef) ? { ...item, cuenta: sabidos.get(item.counterpartyRef)! } : item));
}

// ---------- Con qué palabras se cuenta: las mismas en la web y en el celular ----------

export const montoEn = (value: number, currency: Currency) => (currency === "USD" ? usd(value) : money(value));
export const tituloDeLoQueQueda = (plata: Plata | null, queda: number) => (plata?.real ? (queda < 0 ? "Tus saldos no alcanzan" : "Te queda para gastar") : queda < 0 ? "Salió más de lo que entró" : "Te queda de este mes");
// Debajo de lo que queda, con el enlace a los saldos.
export const notaDeLoQueQueda = (plata: Plata | null): { texto: string; enlace: string } =>
  plata?.real && plata.sinCotizar ? { texto: "Según tus saldos, sin contar tus dólares: no llegó la cotización.", enlace: "Ver" }
    : plata?.real ? { texto: "Según tus saldos" + (plata.apartado > 0 ? ", sin los " + money(plata.apartado) + " que apartaste." : "."), enlace: "Ver" }
    : plata && plata.apartadoEsteMes > 0 ? { texto: "Sin los " + money(plata.apartadoEsteMes) + " que apartaste.", enlace: "Ver" } : { texto: "¿No coincide con tu banco?", enlace: "Poné tus saldos" };
export const detalleDeSaldos = (plata: Plata) => (!plata.real ? "No figura como plata para gastar. Poné también el saldo de tus otras cuentas para ver cuánto te queda de verdad."
  : "En tus cuentas hay " + money(plata.total) + (plata.apartado > 0 ? " y apartaste " + money(plata.apartado) : "") + "."
    + (plata.sinCuenta > 0 ? " Ya resté " + money(plata.sinCuenta) + " que marcaste como pagado sin decir de qué cuenta salió." : plata.sinCuenta < 0 ? " Ya sumé " + money(-plata.sinCuenta) + " que cargaste a mano." : ""));

// Al corregir un saldo: qué va a pasar con la diferencia. Vacío si coincide.
export function textoDeDiferencia(cuenta: Cuenta | null, nuevo: number, movements: Movement[], today: string) {
  if (!cuenta || !Number.isFinite(nuevo)) return "";
  const esperado = saldoDe(cuenta, movements, today);
  if (Math.abs(nuevo - esperado) < 1) return "";
  const { sinIdentificar } = corregirSaldo(cuenta, nuevo, movements, today);
  if (sinIdentificar === 0) return "La diferencia se explica con lo que ya marcaste como pagado.";
  return "Con lo que me avisaron tendría que haber " + montoEn(esperado, cuenta.currency) + ". Los " + montoEn(Math.abs(sinIdentificar), cuenta.currency) + " de diferencia quedan en tus " + (sinIdentificar < 0 ? "gastos" : "ingresos") + " como «Sin identificar».";
}

// Lo que se escribió en los dos campos. error: qué corregir antes de guardar.
export function leerSaldo(saldo: string, apartado: string, leer: (text: string) => number): { hay: number; aparta: number; error: string } {
  const hay = saldo.trim() === "" ? NaN : leer(saldo);
  const aparta = apartado.trim() === "" ? 0 : leer(apartado);
  return { hay, aparta, error: !Number.isFinite(hay) ? "Escribí cuánto hay en la cuenta." : !Number.isFinite(aparta) ? "Revisá cuánto apartás." : aparta > hay ? "No podés apartar más de lo que hay." : "" };
}
export const montoParaEditar = (value: number) => (value > 0 ? String(value).replace(".", ",") : "");
