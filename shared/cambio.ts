// Dónde conviene pasar a pesos la moneda en la que se cobró, y a cuánto está hoy cada una. Todo sale de fuentes públicas:
// · ComparaDólar: a cuánto te compra los dólares cada billetera y banco.
// · CriptoYa: para euros, reales y monedas de la región, las plataformas que pasan esa moneda a dólar digital y de ahí a pesos.
// · ExchangeRate-API: el cambio de referencia de todas. Pide que se la nombre donde se usa (CREDITO_REFERENCIA).
// Son los valores que publica cada una: nunca se inventa uno. Si no hay, se dice.
import { getDollarQuote } from "./dollar";
import { MONEDAS, montoEn, type Extranjera } from "./monedas";
import { esAhorro, type Movement } from "./movimientos";
import type { CambioDeMovimiento } from "./preguntas";
import { money } from "./format";

export type OpcionDeCambio = {
  id: string; nombre: string; provider: string | null; // provider: la entidad de la app, si es una de las nuestras (para el logo y saber si la usa).
  cambio: number; // Pesos por cada unidad.
  abierto: boolean; horario: string | null; condicion: string | null; url: string | null;
};
// via: cómo se llega a pesos. directo: te la compran. digital: pasando por dólar digital en la misma plataforma. dolares: no hay quien publique su cambio; se estima pasándola a dólares.
export type Cambios = { moneda: Extranjera; via: "directo" | "digital" | "dolares"; opciones: OpcionDeCambio[]; referencia: number | null };

export const CREDITO_REFERENCIA = { texto: "Rates By Exchange Rate API", url: "https://www.exchangerate-api.com" };

// Los nombres de ComparaDólar que son entidades de la app.
const ENTIDAD: Record<string, string> = {
  uala: "uala", "uala-mep": "uala", wallbit: "wallbit", "wallbit-pro": "wallbit", "brubank-ultra": "brubank", brubank: "brubank", cocos: "cocos", "cocos-bank": "cocos", reba: "reba", belo: "belo", lemoncash: "lemon", prex: "prex",
  "banco-nacion": "nacion", "banco-provincia": "provincia", "banco-ciudad": "ciudad", "banco-supervielle": "supervielle", "banco-hipotecario": "hipotecario", "banco-columbia": "columbia", "banco-del-sol": "delsol", bancor: "cordoba", icbc: "icbc",
};
// Las plataformas de CriptoYa que se muestran. Las de compra entre personas (P2P) no: ahí el precio lo pone cada persona.
const PLATAFORMAS: Record<string, string> = { belo: "Belo", ripio: "Ripio", vitawallet: "Vita Wallet", lemoncash: "Lemon", satoshitango: "SatoshiTango", saldo: "Saldo", nexo: "Nexo", bitsoalpha: "Bitso", cryptomktpro: "CryptoMarket", binance: "Binance", bybit: "Bybit", mexc: "MEXC" };

const positivo = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

// La hora y el día de la semana en Argentina (UTC−3 todo el año).
const enArgentina = (ahora: Date) => { const local = new Date(ahora.getTime() - 3 * 3600000); return { dia: local.getUTCDay(), hora: local.toISOString().slice(11, 16) }; };

// Saca las que se alejan más de un 8 % del valor del medio: es un dato viejo o mal cargado.
function sinRaros(opciones: OpcionDeCambio[]) {
  if (opciones.length < 3) return opciones;
  const orden = opciones.map((item) => item.cambio).sort((a, b) => a - b);
  const medio = orden[Math.floor(orden.length / 2)];
  return opciones.filter((item) => Math.abs(item.cambio / medio - 1) <= 0.08);
}
// De la que más paga a la que menos.
const ordenar = (opciones: OpcionDeCambio[]) => sinRaros(opciones).sort((a, b) => b.cambio - a.cambio || a.nombre.localeCompare(b.nombre));

type FilaComparaDolar = { slug?: string; prettyName?: string; name?: string; bid?: number | null; is24x7?: boolean; hours?: { open?: string; close?: string } | null; conditions?: string | null; stale?: boolean; url?: string | null };
export function desdeComparaDolar(data: unknown, ahora = new Date()): OpcionDeCambio[] {
  if (!Array.isArray(data)) return [];
  const { dia, hora } = enArgentina(ahora);
  return ordenar((data as FilaComparaDolar[]).flatMap((fila): OpcionDeCambio[] => {
    const cambio = positivo(fila.bid);
    const nombre = fila.prettyName ?? fila.name;
    if (!fila.slug || !nombre || cambio === null || fila.stale) return [];
    const { open, close } = fila.hours ?? {};
    const conHorario = !fila.is24x7 && Boolean(open && close);
    return [{
      id: fila.slug, nombre, provider: ENTIDAD[fila.slug] ?? null, cambio, condicion: fila.conditions?.trim() || null,
      abierto: !conHorario || (dia >= 1 && dia <= 5 && hora >= open! && hora < close!), horario: conHorario ? "Días hábiles, de " + open + " a " + close : null,
      url: fila.url?.startsWith("https://") ? fila.url.replace(/[?#].*$/, "") : null,
    }];
  }));
}

const VIEJO = 2 * 3600; // Una cotización de hace más de dos horas no sirve para comparar.
type PrecioCripto = { totalAsk?: number; totalBid?: number; time?: number };
// moneda: a cuánto se compra un dólar digital con esa moneda. pesos: a cuántos pesos se vende. Las dos, en la misma plataforma y con sus comisiones.
export function desdeCriptoYa(moneda: unknown, pesos: unknown, ahora = new Date()): OpcionDeCambio[] {
  if (!moneda || !pesos || typeof moneda !== "object" || typeof pesos !== "object") return [];
  const segundos = ahora.getTime() / 1000;
  const fresco = (precio?: PrecioCripto) => Boolean(precio?.time && segundos - precio.time < VIEJO);
  return ordenar(Object.entries(PLATAFORMAS).flatMap(([id, nombre]): OpcionDeCambio[] => {
    const compra = (moneda as Record<string, PrecioCripto>)[id];
    const venta = (pesos as Record<string, PrecioCripto>)[id];
    const cuesta = positivo(compra?.totalAsk);
    const pagan = positivo(venta?.totalBid);
    if (cuesta === null || pagan === null || !fresco(compra) || !fresco(venta)) return [];
    return [{ id, nombre, provider: ENTIDAD[id] ?? null, cambio: pagan / cuesta, abierto: true, horario: null, condicion: null, url: null }];
  }));
}

// La que más conviene de las que cualquiera puede usar ahora. Las que piden algo (cuenta Pro, ser PyME) se muestran, pero no se recomiendan.
export const laMejor = (opciones: OpcionDeCambio[]) => opciones.find((item) => item.abierto && !item.condicion) ?? opciones.find((item) => !item.condicion) ?? null;
// La mejor de las que la persona ya usa.
export const laQueUsa = (opciones: OpcionDeCambio[], usa: string[]) => opciones.find((item) => item.provider !== null && usa.includes(item.provider) && !item.condicion) ?? null;

// ---------- Traer los datos ----------

const CINCO_MINUTOS = 5 * 60 * 1000;
const guardados = new Map<string, { at: number; data: Promise<unknown> }>();
// Una sola consulta por fuente cada cinco minutos. Si falla, la próxima vuelve a intentar.
function traer(url: string, dura = CINCO_MINUTOS): Promise<unknown> {
  const previo = guardados.get(url);
  if (previo && Date.now() - previo.at < dura) return previo.data;
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 10_000);
  const data = fetch(url, { signal: corte.signal }).then((response) => (response.ok ? response.json() : null)).catch(() => null).finally(() => clearTimeout(reloj))
    .then((value) => { if (value === null) guardados.delete(url); return value as unknown; });
  guardados.set(url, { at: Date.now(), data });
  return data;
}

const DIA = 24 * 3600 * 1000;
type Referencias = { result?: string; rates?: Record<string, number> };
const referencias = async () => { const data = (await traer("https://open.er-api.com/v6/latest/USD", DIA / 4)) as Referencias | null; return data?.result === "success" ? data.rates ?? null : null; };
// Cuántos dólares vale cada unidad, con el cambio de referencia.
export const enDolares = (rates: Record<string, number> | null, moneda: Extranjera) => { const porDolar = moneda === "USD" ? 1 : positivo(rates?.[moneda]); return porDolar === null ? null : 1 / porDolar; };

// A cuánto tomar una moneda al cargar algo a mano. Los dólares, como siempre (dólar cripto o MEP); el resto, con el cambio de referencia.
export type CambioSugerido = { compra: number; venta: number; fuente: string; referencia: boolean };
export async function cambioSugerido(moneda: Extranjera): Promise<CambioSugerido | null> {
  if (moneda === "USD") { const quote = await getDollarQuote(); return quote && { compra: quote.buy, venta: quote.sell, fuente: quote.source, referencia: false }; }
  const rates = await referencias();
  const pesos = positivo(rates?.ARS);
  const dolares = enDolares(rates, moneda);
  return pesos === null || dolares === null ? null : { compra: pesos * dolares, venta: pesos * dolares, fuente: "cambio de referencia", referencia: true };
}

// null: no contestó ninguna fuente.
export async function traerCambios(moneda: Extranjera, ahora = new Date()): Promise<Cambios | null> {
  const dolares = traer("https://api.comparadolar.ar/usd");
  if (moneda === "USD") {
    const opciones = desdeComparaDolar(await dolares, ahora);
    return opciones.length === 0 ? null : { moneda, via: "directo", opciones, referencia: null };
  }
  const [sugerido, precio, pesos] = await Promise.all([cambioSugerido(moneda), traer("https://criptoya.com/api/usdt/" + moneda.toLowerCase() + "/1"), traer("https://criptoya.com/api/usdt/ars/1")]);
  const referencia = sugerido?.compra ?? null;
  const digital = desdeCriptoYa(precio, pesos, ahora);
  if (digital.length > 0) return { moneda, via: "digital", opciones: digital, referencia };
  const valor = enDolares(await referencias(), moneda);
  const estimadas = valor === null ? [] : desdeComparaDolar(await dolares, ahora).map((item) => ({ ...item, cambio: item.cambio * valor }));
  return estimadas.length === 0 && referencia === null ? null : { moneda, via: "dolares", opciones: estimadas, referencia };
}

// Cómo se llega a pesos, dicho en palabras simples.
export const explicacion = (cambios: Cambios, plural: string) => (cambios.via === "directo" ? "Es a cuánto te compra los dólares cada una."
  : cambios.via === "digital" ? "Estimado pasando tus " + plural + " a dólar digital y de ahí a pesos, en la misma plataforma. Fijate que te deje cargar " + plural + "."
  : "Ninguna fuente abierta publica a cuánto toman " + plural + " las billeteras. Es un estimado, pasando a dólares al cambio de referencia y de ahí a pesos.");

// ---------- A cuánto se tomó cada ingreso ----------

export type EnOtraMoneda = { moneda: Extranjera; original: number; pesos: number; items: Movement[] };
// Los ingresos en otra moneda de un mes, juntos por moneda.
export const ingresosEnOtraMoneda = (items: Movement[]): EnOtraMoneda[] => MONEDAS.flatMap(({ id }) => {
  const suyos = items.filter((item) => item.type === "ingreso" && !esAhorro(item) && item.currency === id && item.original !== null);
  return suyos.length === 0 ? [] : [{ moneda: id, original: suyos.reduce((sum, item) => sum + item.original!, 0), pesos: suyos.reduce((sum, item) => sum + item.amount, 0), items: suyos }];
});
// «Tus ingresos incluyen US$ 1.000 ≈ $ 1.700.000 y € 200 ≈ $ 390.000»
export const textoEnOtraMoneda = (grupos: EnOtraMoneda[]) => (grupos.length === 0 ? "" : "Tus ingresos incluyen " + grupos.map(({ moneda, original, pesos }) => montoEn(original, moneda) + " ≈ " + money(pesos)).join(" y "));

// La persona sabe a cuánto se lo cambiaron de verdad: se corrige y queda confirmado, así una relectura del mail no lo pisa.
export function corregirCambio(item: Movement, rate: number, ahora = new Date()): CambioDeMovimiento {
  return { id: item.id, values: { exchange_rate: rate, amount: Math.round((item.original ?? 0) * rate * 100) / 100, confirmed_at: item.confirmedAt ?? ahora.toISOString() } };
}
