// Pris: su dibujo, sus gestos, lo que hace cuando entra plata y cuando piensa. Lo usan la app y la web, cada una con su Cara.tsx.
// Es un prisma de vidrio negro, con colores adentro y cara. No le entra ni le sale luz: el del logo y el de Inicio llevan el $.
import { diaDeCobro, type Cobro } from "./cobro";
import { shiftMonth } from "./format";
import { esAhorro, type Movement } from "./movimientos";

export type Gesto = "tranquilo" | "contento" | "atento" | "piensa" | "duerme";
export type Entrada = "plata" | "cobro"; // plata: entró algo. cobro: entró el sueldo.
type Punto = readonly [number, number];
export type Trazo = { d: string; relleno?: string; linea?: number; color?: string };

// ---- El cuerpo ----
export const VISTA = { x: 8, y: 72, lado: 344 };
export const PISO = 407; // Donde apoya: al aplastarse no se despega de acá.
export const FORMA = "M148.4 148.7C168.0 108.6 192.0 108.6 211.6 148.7L301.8 333.9C323.0 377.4 306.4 404.0 258.0 404.0L102.0 404.0C53.6 404.0 37.0 377.4 58.2 333.9Z";
export const TINTE = ["#262c3d", "#10141d", "#0a0d13"] as const;
export const BORDE = ["#ffffff", "#9ff7dc", "#b8a2ff", "#ffb3d6"] as const;
export const BORDE_VERDE = ["#d6fff0", "#5cf0bd", "#2bd598", "#8dfbd3"] as const; // Cuando entra plata.
export const FILO = 13;
export const SIGNO_COLOR = "#5cf0bd";
// Los colores de adentro: dónde están, hasta dónde llegan y con qué fuerza.
export const NUBES = [
  { id: "verde", x: 66, y: 404, r: 170, color: "#2ee6a6", fuerza: 0.95 },
  { id: "violeta", x: 300, y: 404, r: 185, color: "#8455ff", fuerza: 1 },
  { id: "rosa", x: 186, y: 428, r: 120, color: "#ff7db8", fuerza: 0.75 },
] as const;
export const REFLEJO = { x: 128, y: 170, r: 120, fuerza: 0.22 };
export const GIRO = { x: 180, y: 300 }; // Alrededor de dónde giran los colores.

// ---- La cara. El ojo se dibuja alrededor de su propio centro (0, 0): así parpadea y gira en su lugar ----
const BLANCO = "#ffffff", NEGRO = "#0a0d14";
const ovalo = (x: number, y: number, rx: number, ry: number, relleno = BLANCO): Trazo => ({ d: `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`, relleno });
const linea = (d: string, ancho: number, color = BLANCO): Trazo => ({ d, linea: ancho, color });
export const ROSTROS: Record<Gesto, { ojos: readonly [Punto, Punto]; ojo: Trazo[]; cejas: Trazo[]; boca: Trazo[] }> = {
  tranquilo: { ojos: [[144, 290], [216, 290]], ojo: [ovalo(0, 0, 15.5, 25)], cejas: [], boca: [linea("M165 330Q180 343 195 330", 8.5)] },
  contento: { ojos: [[144, 290], [216, 290]], ojo: [linea("M-19 9Q0-25 19 9", 13)], cejas: [], boca: [{ d: "M161 326Q180 352 199 326Z", relleno: BLANCO, linea: 6, color: BLANCO }] },
  atento: { ojos: [[144, 290], [216, 290]], ojo: [ovalo(0, 0, 20, 25), ovalo(0, 3, 11.5, 14.5, NEGRO), ovalo(4.5, -4, 4.6, 4.6)], cejas: [linea("M128 250L157 244M232 250L203 244", 8)], boca: [linea("M170 336Q180 330 190 336", 8.5)] },
  piensa: { ojos: [[144, 286], [216, 286]], ojo: [ovalo(0, 0, 14.5, 21)], cejas: [], boca: [linea("M166 334Q184 344 200 328", 8.5)] },
  duerme: { ojos: [[144, 292], [216, 292]], ojo: [linea("M-18-4Q0 14 18-4", 11)], cejas: [], boca: [linea("M172 334Q180 340 188 334", 8.5)] },
};
export const SIGNO = "M40-38C36-56 21-66 0-66C-25-66-41-53-41-33C-41 11 43-15 43 31C43 52 26 66 0 66C-23 66-39 55-44 36M0-92V-66M0 66V92";
export const CON_PLATA: { ojos: readonly [Punto, Punto]; boca: Trazo } = { ojos: [[143, 286], [217, 286]], boca: linea("M154 344Q180 366 206 344", 9) };

// Cuanto más chica se ve, más grande la cara. Abajo de 40 no entran ni la boca ni los signos: avisa el borde verde.
export type Medida = { escala: number; boca: boolean; signo: { escala: number; trazo: number; boca: boolean } | null; extras: boolean }; // extras: si entran el té y las ZZZ.
export function medida(size: number): Medida {
  if (size >= 64) return { escala: 1, boca: true, signo: { escala: 0.4, trazo: 11, boca: true }, extras: size >= 72 };
  if (size >= 40) return { escala: 1.1, boca: true, signo: { escala: 0.5, trazo: 14, boca: false }, extras: false };
  return { escala: 1.3, boca: false, signo: null, extras: false };
}
export const acomodar = ([x, y]: Punto, escala: number): Punto => [180 + (x - 180) * escala, 308 + (y - 308) * escala];

// ---- Cuando piensa: una mano en el mentón, mira a un costado y al otro, y cada tanto toma un sorbo de té ----
const MANO = "#cdbfff", SOMBRA = "#a390f0", LOZA = "#ffffff", LOZA_SOMBRA = "#d8d1f3";
type Pieza = { x: number; y: number; trazos: Trazo[] };
export const TE: { plato: Pieza; taza: Pieza; mano: Pieza; vapor: [Pieza, Pieza]; cejas: [Pieza, Pieza] } = {
  plato: { x: 98, y: 401, trazos: [ovalo(0, 0, 50, 8.5, LOZA), ovalo(0, -1.5, 32, 4.2, LOZA_SOMBRA)] },
  taza: {
    x: 98, y: 371, trazos: [
      linea("M-28-8C-52-14-52 17-23 12", 8.5, LOZA_SOMBRA),
      { d: "M-34-21H34C34 7 21 24 0 24C-21 24-34 7-34-21Z", relleno: LOZA }, { d: "M34-21C34 7 21 24 0 24C15 16 21-2 21-21Z", relleno: LOZA_SOMBRA }, { d: "M-13 22H13L11 28H-11Z", relleno: LOZA_SOMBRA },
      ovalo(0, -21, 34, 8, "#f7f5ff"), ovalo(0, -20, 28, 5.4, "#c8752c"), linea("M-16-21Q-6-23 4-22", 2.2, "#f0b06a"),
      linea("M14-15C20-8 17-3 18 1", 2.4, "#1fb683"), { d: "M12 1H24V15H12Z", relleno: "#2ed39a", linea: 3, color: "#2ed39a" },
      ovalo(-45, -5, 10, 7.5, MANO), ovalo(-46, 6, 10, 7.5, MANO), ovalo(-41, 16, 10, 7.5, MANO), linea("M-53 0.5H-38M-52 11.5H-36", 2.2, SOMBRA),
    ],
  },
  mano: { x: 212, y: 361, trazos: [linea("M20-2C27-10 27-20 24-31", 14.5, SOMBRA), ovalo(17, 7, 23, 17.5, MANO), linea("M14-3C0-9-20-9-37-5", 16, MANO), linea("M-2 3Q7 6 15 3M4 12Q13 16 22 11M17 19Q25 20 31 14", 2.8, SOMBRA)] },
  vapor: [{ x: 88, y: 326, trazos: [linea("M0 14C-9 5 9-5 0-14", 5.5)] }, { x: 108, y: 320, trazos: [linea("M0 14C9 5-9-5 0-14", 5.5)] }],
  cejas: [{ x: 143, y: 252, trazos: [linea("M-16 2Q0-3 15 3", 8)] }, { x: 217, y: 244, trazos: [linea("M-15 4Q2-9 17 2", 8)] }],
};
export const TE_DURA = 6.4; // Segundos, y vuelve a empezar.
export type Sorbo = { taza: { x: number; y: number; giro: number }; mano: { x: number; y: number }; ojos: { x: number; y: number; abierto: number }; cejas: [number, number]; vapor: [Vapor, Vapor]; inclina: number };
type Vapor = { y: number; opacidad: number };

export function sorbo(t: number): Sorbo {
  const va = (desde: number, hasta: number) => ondea(entre(t, desde, hasta));
  const sube = va(2.5, 3.2) * (1 - va(4.2, 4.9)), toma = va(3.15, 3.45) * (1 - va(3.95, 4.2));
  const golpecito = brinco(t, 0.3, 0.24, 5) + brinco(t, 0.62, 0.24, 5) + brinco(t, 1.7, 0.24, 5);
  const mira = 1 - 2 * va(0.95, 1.35) + va(2.3, 2.7) + va(4.6, 5); // 1: a la derecha. -1: a la izquierda.
  const arriba = 1 - va(2.3, 2.7) + va(4.6, 5);
  const humo = (demora: number): Vapor => { const k = (t / 1.6 + demora) % 1; return { y: -16 * k, opacidad: 0.6 * Math.sin(Math.PI * k) * (1 - sube) }; };
  const cierra = va(3.1, 3.25) * (1 - va(4.1, 4.3)) + brinco(t, 1.05, 0.2, 1);
  const idea = va(4.9, 5.2) * (1 - va(5.9, 6.3));
  return {
    taza: { x: 76 * sube, y: -31 * sube - 4 * toma, giro: 6 * sube + 13 * toma }, mano: { x: 18 * sube, y: 14 * sube + golpecito },
    ojos: { x: 9 * mira, y: -7 * arriba, abierto: 1 - 0.88 * Math.min(1, cierra) }, cejas: [3 * toma, -7 * idea + 6 * sube],
    vapor: [humo(0), humo(0.5)], inclina: 2.5 * arriba * mira - 1.5 * sube,
  };
}

// ---- Cuando entra plata: cierra los ojos, giran como monedas y quedan en $, y vuelve a su gesto ----
export const DURA: Record<Entrada, number> = { plata: 2.1, cobro: 3 }; // Segundos.
export type Ojo = { abierto: number; ancho: number; signo: number }; // abierto: alto del ojo. ancho: giro de la moneda. signo: 0 ojo, 1 signo.
export type Cuadro = { ojos: [Ojo, Ojo]; verde: number; salto: number; alto: number; signo: number };
const entre = (valor: number, desde: number, hasta: number) => Math.max(0, Math.min(1, (valor - desde) / (hasta - desde)));
const frena = (parte: number) => 1 - (1 - parte) ** 3;
const ondea = (parte: number) => (1 - Math.cos(parte * Math.PI)) / 2;
const brinco = (t: number, desde: number, dura: number, altura: number) => (t <= desde || t >= desde + dura ? 0 : altura * Math.sin(Math.PI * entre(t, desde, desde + dura)));
const apoyo = (t: number, momento: number) => 0.07 * Math.exp(-(((t - momento) / 0.07) ** 2));

export function cuadro(t: number, tipo: Entrada): Cuadro {
  const sueldo = tipo === "cobro", vuelve = DURA[tipo] - 0.45;
  const ojo = (demora: number): Ojo => {
    const a = t - demora;
    if (a < 0.14) return { abierto: 1 - 0.92 * entre(a, 0, 0.14), ancho: 1, signo: 0 };
    if (a >= vuelve + 0.12) return { abierto: 0.08 + 0.92 * frena(entre(a, vuelve + 0.12, vuelve + 0.32)), ancho: 1, signo: 0 };
    const giro = a < vuelve ? 90 + (sueldo ? 630 : 270) * frena(entre(a, 0.14, sueldo ? 1.4 : 0.95)) : 90 * entre(a, vuelve, vuelve + 0.12);
    return { abierto: 1, ancho: Math.max(0.1, Math.abs(Math.cos((giro * Math.PI) / 180))), signo: 1 };
  };
  const saltos = sueldo ? brinco(t, 0.5, 0.42, 34) + brinco(t, 1, 0.36, 20) : brinco(t, 0.45, 0.36, 16);
  const golpes = sueldo ? apoyo(t, 0.44) + apoyo(t, 0.96) + apoyo(t, 1.41) : apoyo(t, 0.4) + apoyo(t, 0.86);
  return { ojos: [ojo(0), ojo(0.08)], verde: entre(t, 0.12, 0.42) * (1 - entre(t, vuelve, vuelve + 0.35)), salto: -saltos, alto: 1 - golpes, signo: t >= 0.18 && t < vuelve + 0.16 ? 1 : 0 };
}
// La animación entera, en pasos parejos: la app y la web la recorren con lo que ya tiene cada una para animar.
export const PASOS = Array.from({ length: 61 }, (_, i) => i / 60);
export const cuadros = (tipo: Entrada) => PASOS.map((parte) => cuadro(parte * DURA[tipo], tipo));
// La del té es más larga: lleva más pasos para que no salte.
export const PASOS_TE = Array.from({ length: 161 }, (_, i) => i / 160);
export const sorbos = PASOS_TE.map((parte) => sorbo(parte * TE_DURA));

// ---- Cuando duerme: tres Z suben al costado, crecen y se desvanecen, una atrás de la otra ----
export const ZETA: Pieza = { x: 288, y: 156, trazos: [linea("M-13-14H13L-13 14H13", 8.5, "#9b7bff")] };
export const ZETAS_DURA = 4.2; // Segundos, y vuelve a empezar.
export type Zeta = { x: number; y: number; escala: number; opacidad: number };
export const zetas = (parte: number) => [0, 1, 2].map((i): Zeta => {
  const k = (parte + i / 3 + 1 / 6) % 1; // Quietas (en 0), se ven las tres.
  return { x: -36 + 76 * k + 5 * Math.sin(k * Math.PI * 3), y: 56 - 120 * k, escala: 0.42 + 0.62 * k, opacidad: entre(k, 0, 0.12) * (1 - entre(k, 0.76, 1)) };
});
export const suenos = PASOS_TE.map(zetas);

// ---- ¿Entró plata nueva? Mira los ingresos de los últimos días y separa los que todavía no festejó ----
// vistos: los que ya festejó en este aparato. null: es la primera vez, así que los anota sin festejar.
type Ingreso = Pick<Movement, "id" | "type" | "amount" | "category" | "description" | "date" | "trust">;
export function plataNueva<T extends Ingreso>(movimientos: T[], vistos: string[] | null, desde: string, hoy: string) {
  const recientes = movimientos.filter((item) => item.type === "ingreso" && !esAhorro(item) && item.date >= desde && item.date <= hoy);
  return { ids: recientes.map((item) => item.id), nuevos: vistos === null ? [] : recientes.filter((item) => !vistos.includes(item.id)) };
}

// Los lectores cargan todo ingreso como «Otros ingresos», así que con la categoría sola no alcanza. Es el sueldo si lo dice la categoría o
// el texto, o si cae a 3 días o menos del día de cobro y es al menos la mitad de lo que la persona dijo que le entra por mes.
export type Sueldo = { cobro: Cobro | null | undefined; ingreso: number | null };
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000;
export function esSueldo(item: Ingreso, { cobro, ingreso }: Sueldo) {
  if (item.category === "salario" || /\b(sueldo|haberes|salario|n[oó]mina)\b/i.test(item.description)) return true;
  if (!cobro || !(cobro.ultimoHabil || cobro.dia) || !ingreso || item.amount < ingreso / 2) return false;
  const mes = item.date.slice(0, 7);
  return [shiftMonth(mes, -1), mes, shiftMonth(mes, 1)].some((cual) => diasEntre(diaDeCobro(cual, cobro), item.date) <= 3);
}
