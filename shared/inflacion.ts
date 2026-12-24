// Inflación mensual (IPC del INDEC), para comparar los meses anteriores a precios de hoy. Se trae sola:
// primero de ArgentinaDatos (la misma fuente del dólar) y, si no responde, de datos.gob.ar. Sin dato, se compara sin ajustar.
import { shiftMonth } from "./format";

export type Inflacion = Record<string, number>; // "2026-11" → 1.5 (en %)

async function pedir<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(8000) } : {}); // En la app del celular puede no existir.
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

const enRango = (value: number) => Number.isFinite(value) && value > -20 && value < 100;

async function traer(): Promise<Inflacion | null> {
  const lista = await pedir<{ fecha: string; valor: number }[]>("https://api.argentinadatos.com/v1/finanzas/indices/inflacion");
  if (Array.isArray(lista)) {
    const meses = lista.slice(-36).filter((item) => /^\d{4}-\d{2}/.test(item?.fecha) && enRango(Number(item.valor)));
    if (meses.length > 0) return Object.fromEntries(meses.map((item) => [item.fecha.slice(0, 7), Number(item.valor)]));
  }
  // El índice oficial (base 2016): la inflación del mes es cuánto subió contra el anterior.
  const serie = await pedir<{ data?: [string, number][] }>("https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=37&sort=desc&format=json");
  const puntos = [...(serie?.data ?? [])].sort((a, b) => a[0].localeCompare(b[0]));
  const meses = puntos.slice(1).map(([fecha, valor], index) => [fecha.slice(0, 7), Math.round((valor / puntos[index][1] - 1) * 1000) / 10] as const).filter(([, valor]) => enRango(valor));
  return meses.length > 0 ? Object.fromEntries(meses) : null;
}

let guardada: { at: number; dato: Promise<Inflacion | null> } | null = null;

// El dato cambia una vez por mes: se pide cada 12 horas como mucho. Si falló, se reintenta en la próxima.
export function getInflacion(): Promise<Inflacion | null> {
  if (guardada && Date.now() - guardada.at < 12 * 3600 * 1000) return guardada.dato;
  const pedido = traer();
  guardada = { at: Date.now(), dato: pedido };
  pedido.then((dato) => { if (!dato && guardada?.dato === pedido) guardada = null; });
  return pedido;
}

// Por cuánto multiplicar un gasto de «desde» para verlo a precios de «hasta».
// El INDEC publica con un mes de demora: para los meses que faltan se usa la última inflación conocida.
export function factorInflacion(inflacion: Inflacion | null | undefined, desde: string, hasta: string) {
  const conocidos = Object.keys(inflacion ?? {}).sort();
  if (!inflacion || conocidos.length === 0) return 1;
  const ultimo = conocidos[conocidos.length - 1];
  let factor = 1;
  for (let month = shiftMonth(desde, 1), vueltas = 0; month <= hasta && vueltas < 60; month = shiftMonth(month, 1), vueltas++) factor *= 1 + (inflacion[month] ?? (month > ultimo ? inflacion[ultimo] : 0)) / 100;
  return factor;
}
