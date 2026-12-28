// El dibujo de Inicio: lo que entró en el mes pasa por el prisma y cada color termina al lado de su gasto. Lo usan la web y la app.
// Acá están las cuentas y los trazos; no dibuja nada. Todo está medido sobre un lienzo de 390 × 240.

export type Tinta = "ambar" | "rosa" | "azul" | "violeta" | "verde";
export type Parte = { id: string; nombre: string; monto: number; porcentaje: number; tinta: Tinta };
export type Grupo = { id: string; nombre: string; total: number };
type Punto = [x: number, y: number, ancho: number];

export const LIENZO = { ancho: 390, alto: 240 };
export const QUEDA = "_queda";
export const RESTO = "_resto";
export const TINTAS: Record<Tinta, [desde: string, hasta: string]> = {
  ambar: ["#ffb23e", "#ffd06b"], rosa: ["#ff5f86", "#ff8aa6"], azul: ["#2f9bf0", "#5cc2ff"], violeta: ["#7446f5", "#a37bff"], verde: ["#1fc98f", "#46e6b0"],
};
const LUGARES: Tinta[] = ["ambar", "rosa", "azul", "violeta", "verde"];
// Los colores van por lugar, no por categoría, y respetan el orden del logo. El verde es siempre lo que queda.
const POR_CANTIDAD: Tinta[][] = [[], ["ambar"], ["ambar", "rosa"], ["ambar", "rosa", "violeta"], ["ambar", "rosa", "azul", "violeta"]];

// ---- Las cuentas ----

// Hasta cuatro gastos (el más grande arriba) y lo que queda. Con más de cuatro categorías, las tres más grandes y «El resto».
// Los porcentajes son sobre lo que entró. Si salió más de lo que entró, son sobre lo gastado y no hay «Te queda».
export function repartir(grupos: Grupo[], ingresos: number): Parte[] {
  const orden = grupos.filter((grupo) => grupo.total > 0).sort((a, b) => b.total - a.total);
  const gastado = orden.reduce((suma, grupo) => suma + grupo.total, 0);
  const queda = Math.max(0, ingresos - gastado);
  const base = gastado + queda;
  if (base <= 0) return [];
  const gastos = orden.length <= 4 ? orden : [...orden.slice(0, 3), { id: RESTO, nombre: "El resto", total: orden.slice(3).reduce((suma, grupo) => suma + grupo.total, 0) }].sort((a, b) => b.total - a.total);
  const colores = POR_CANTIDAD[gastos.length] ?? [];
  const partes = gastos.map((grupo, index) => ({ id: grupo.id, nombre: grupo.nombre, monto: grupo.total, tinta: colores[index] ?? "violeta" }));
  if (queda > 0) partes.push({ id: QUEDA, nombre: "Te queda", monto: queda, tinta: "verde" });
  const redondos = enteros(partes.map((parte) => (parte.monto / base) * 100));
  return partes.map((parte, index) => ({ ...parte, porcentaje: redondos[index] ?? 0 }));
}

// Redondea sin que la suma deje de dar 100: lo que falta va a los que perdieron más decimales.
function enteros(valores: number[]) {
  const pisos = valores.map(Math.floor);
  const faltan = 100 - pisos.reduce((suma, valor) => suma + valor, 0);
  const orden = valores.map((valor, index) => ({ index, resto: valor - Math.floor(valor) })).sort((a, b) => b.resto - a.resto);
  orden.slice(0, faltan).forEach(({ index }) => { pisos[index] = (pisos[index] ?? 0) + 1; });
  return pisos;
}

export const textoPorcentaje = (parte: Parte) => (parte.porcentaje === 0 ? "<1" : String(parte.porcentaje)) + "\u00a0%";

// ---- El lugar de cada cinta ----

const PRISMA = { x: 16, base: 196, alto: 118 };
const FIN_X = 196; // Donde terminan todas las cintas: alineadas, pegadas a su nombre.
const PASO = 46;
const GRUESO_MAX = 38;
export const TEXTO_X = 210;

export type Lugar = { tinta: Tinta; y: number; grueso: number };

// Siempre cinco lugares, en orden. Los que no se usan tienen grueso 0: así, al cambiar de mes, cada cinta se estira o se achica.
export function lugares(partes: Parte[]): Lugar[] {
  const total = partes.reduce((suma, parte) => suma + parte.monto, 0);
  const mayor = total > 0 ? Math.max(...partes.map((parte) => (parte.monto / total) * 100)) : 0;
  const escala = mayor > 0 ? Math.min(1.2, GRUESO_MAX / mayor) : 0;
  const primera = 119 - ((partes.length - 1) * PASO) / 2;
  return LUGARES.map((tinta, lugar) => {
    const fila = partes.findIndex((parte) => parte.tinta === tinta);
    const parte = partes[fila];
    if (!parte) return { tinta, y: 27 + lugar * PASO, grueso: 0 };
    return { tinta, y: primera + fila * PASO, grueso: Math.max(4, (parte.monto / total) * 100 * escala) };
  });
}

// ---- Los trazos ----

const N = 48;
const mezcla = (a: number, b: number, k: number) => a + (b - a) * k;
const entre = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const frena = (k: number) => 1 - (1 - k) ** 3;
const vaYFrena = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
const suave = (k: number) => { const v = entre(k, 0, 1); return v * v * (3 - 2 * v); };

function enCasa({ y, grueso }: Lugar, lugar: number): Punto[] {
  return Array.from({ length: N }, (_, i): Punto => {
    const u = i / (N - 1);
    const e = suave((u - 0.1) / 0.72);
    return [mezcla(PRISMA.x + PRISMA.alto / 2, FIN_X, u), mezcla(101 + lugar * 18, y, e), mezcla(grueso > 0 ? 17.6 : 0, grueso, e)];
  });
}

// Una cinta como en el logo (lienzo de 512): sale de atrás del prisma, dobla y sube.
function enLogo(radio: number, tope: number): Punto[] {
  const p: [number, number][] = [];
  for (let x = 200; x < 286; x += 3) p.push([x, 236 + radio]);
  for (let a = 0; a <= 24; a++) p.push([286 + radio * Math.sin((a * Math.PI) / 48), 236 + radio * Math.cos((a * Math.PI) / 48)]);
  p.push([286 + radio, tope]);
  const largo = [0];
  for (let i = 1; i < p.length; i++) largo.push(largo[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  let j = 1;
  return Array.from({ length: N }, (_, i): Punto => {
    const s = (largo[largo.length - 1]! * i) / (N - 1);
    while (j < p.length - 1 && largo[j]! < s) j++;
    const k = (s - largo[j - 1]!) / (largo[j]! - largo[j - 1]! || 1);
    return [mezcla(p[j - 1]![0], p[j]![0], k), mezcla(p[j - 1]![1], p[j]![1], k), 46];
  });
}

// El contorno de una cinta de ancho variable, dibujada hasta «parte» (0 a 1), con la punta redondeada.
function contorno(p: Punto[], parte: number, radio: number) {
  const m = parte * (p.length - 1);
  const k = Math.floor(m);
  const q = p.slice(0, k + 1);
  const a = p[k], b = p[k + 1];
  if (a && b && m - k > 0.001) q.push([mezcla(a[0], b[0], m - k), mezcla(a[1], b[1], m - k), mezcla(a[2], b[2], m - k)]);
  const fin = q[q.length - 1], previo = q[q.length - 2];
  if (!fin || !previo || fin[2] < 0.2) return "";
  const largo = Math.hypot(fin[0] - previo[0], fin[1] - previo[1]) || 1;
  const t = [(fin[0] - previo[0]) / largo, (fin[1] - previo[1]) / largo] as const;
  const medio = fin[2] / 2;
  const r = Math.min(radio, medio);
  const lejos = q.map(() => 0);
  for (let i = q.length - 2, s = 0; i >= 0; i--) { s += Math.hypot(q[i + 1]![0] - q[i]![0], q[i + 1]![1] - q[i]![1]); lejos[i] = s; }
  const xy = (x: number, y: number) => x.toFixed(1) + " " + y.toFixed(1);
  const ida: string[] = [], vuelta: string[] = [];
  q.forEach((c, i) => {
    if (lejos[i]! < r) return;
    const n = q[Math.min(q.length - 1, i + 1)]!, u = q[Math.max(0, i - 1)]!;
    const h = Math.hypot(n[0] - u[0], n[1] - u[1]) || 1;
    const nx = -(n[1] - u[1]) / h, ny = (n[0] - u[0]) / h;
    ida.push(xy(c[0] + (nx * c[2]) / 2, c[1] + (ny * c[2]) / 2));
    vuelta.push(xy(c[0] - (nx * c[2]) / 2, c[1] - (ny * c[2]) / 2));
  });
  if (ida.length === 0) return "";
  const punta = (costado: number, atras: number) => xy(fin[0] - t[1] * costado - t[0] * atras, fin[1] + t[0] * costado - t[1] * atras);
  const arco = `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 `;
  return "M" + ida.join("L") + "L" + punta(medio, r) + arco + punta(medio - r, 0) + "L" + punta(r - medio, 0) + arco + punta(-medio, r) + "L" + vuelta.reverse().join("L") + "Z";
}

// Las cinco cintas quietas, ya en su lugar.
export const cintas = (sitios: Lugar[]) => sitios.map((sitio, lugar) => ({ tinta: sitio.tinta, d: contorno(enCasa(sitio, lugar), 1, 5) }));

// El prisma del logo (lienzo de 512) y dónde va en Inicio.
export const TRAZO_PRISMA = "M160.1 139.8Q178 104 195.9 139.8L328.1 404.2Q346 440 306 440L50 440Q10 440 27.9 404.2Z";
export const TRAZO_SIGNO = "M218 280C214 262 199 252 178 252C153 252 137 265 137 285C137 329 221 303 221 349C221 370 204 384 178 384C155 384 139 373 134 354M178 226V252M178 384V410";
const ESCALA_CASA = PRISMA.alto / 336;
export const PRISMA_EN_CASA = { x: PRISMA.x - 10 * ESCALA_CASA, y: PRISMA.base - 440 * ESCALA_CASA, escala: ESCALA_CASA };

// ---- La entrada ----

// En segundos. En ESPERA el logo ya está armado: si todavía no llegaron los datos, la entrada se queda ahí hasta que lleguen.
export const ESPERA = 1.65;
export const LLEGAN_NOMBRES = 2.3;
export const FIN = 3;
const PORTADA = { escala: 0.62, x: 46, y: 27 };
const L1 = enLogo(46, 167), L2 = enLogo(104, 115), L3 = enLogo(162, 63);
const sinAncho = (p: Punto[]): Punto[] => p.map(([x, y]) => [x, y, 0]);
const LOGO: Punto[][] = [L1, L2, sinAncho(L2.map(([x, y], i): Punto => [(x + L3[i]![0]) / 2, (y + L3[i]![1]) / 2, 0])), L3, sinAncho(L3)];
const EN_PORTADA = LOGO.map((p) => p.map(([x, y, w]): Punto => [PORTADA.x + x * PORTADA.escala, PORTADA.y + y * PORTADA.escala, w * PORTADA.escala]));

export type Cuadro = {
  luz: { x1: number; y1: number; x2: number; y2: number; visible: boolean };
  prisma: { x: number; y: number; escala: number; golpe: number };
  prendido: number; destello: number; signo: number; marca: number; telon: number;
  cintas: { tinta: Tinta; d: string }[];
};

// Cómo se ve la entrada en el segundo t. Las medidas son las del dibujo de Inicio, así termina justo donde está.
export function cuadro(t: number, sitios: Lugar[]): Cuadro {
  const k = vaYFrena(entre(t, 1.7, 2.5));
  const llegaX = PORTADA.x + 118 * PORTADA.escala, llegaY = PORTADA.y + 262 * PORTADA.escala;
  const vieneX = -40, vieneY = llegaY - (llegaX - vieneX) * 0.72;
  const cabeza = frena(entre(t, 0.08, 0.46)), cola = vaYFrena(entre(t, 1.15, 1.6));
  const prendido = entre(t, 0.44, 0.74);
  return {
    luz: { x1: mezcla(vieneX, llegaX, cola), y1: mezcla(vieneY, llegaY, cola), x2: mezcla(vieneX, llegaX, cabeza), y2: mezcla(vieneY, llegaY, cabeza), visible: t > 0.08 && cola < 1 },
    prisma: { x: mezcla(PORTADA.x, PRISMA_EN_CASA.x, k), y: mezcla(PORTADA.y, PRISMA_EN_CASA.y, k), escala: mezcla(PORTADA.escala, ESCALA_CASA, k), golpe: 1 + 0.045 * Math.sin(entre(t, 0.46, 0.9) * Math.PI) },
    prendido, destello: prendido > 0 && prendido < 1 ? 0.75 * Math.sin(prendido * Math.PI) : 0, signo: frena(entre(t, 0.56, 0.92)),
    marca: frena(entre(t, 0.95, 1.35)) * (1 - entre(t, 1.72, 1.92)), telon: 1 - entre(t, 1.8, 2.4),
    cintas: sitios.map((sitio, lugar) => {
      const orden = [0, 1, 1, 2, 2][lugar] ?? 2;
      const crece = frena(entre(t, 0.7 + orden * 0.09, 1.2 + orden * 0.09));
      const abre = vaYFrena(entre(t, 1.7 + lugar * 0.03, 2.42 + lugar * 0.03));
      const casa = enCasa(sitio, lugar);
      const puntos = EN_PORTADA[lugar]!.map((p, i): Punto => [mezcla(p[0], casa[i]![0], abre), mezcla(p[1], casa[i]![1], abre), mezcla(p[2], casa[i]![2], abre)]);
      return { tinta: sitio.tinta, d: crece < 0.02 ? "" : contorno(puntos, crece, mezcla(16, 5, abre)) };
    }),
  };
}
