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
const FOCO = { x: 72, y: 134 }; // De dónde salen todas, juntas: adentro del prisma, tapadas por él.
const FIN_X = 199; // Donde terminan todas las cintas: alineadas, pegadas a su nombre.
const PASO = 46;
const GRUESO_MAX = 11;
const PUNTA = 2.5;
export const TEXTO_X = 210;

export type Lugar = { tinta: Tinta; y: number; grueso: number };

// Siempre cinco lugares, en orden. Los que no se usan tienen grueso 0: así, al cambiar de mes, cada cinta se estira o se achica.
export function lugares(partes: Parte[]): Lugar[] {
  const total = partes.reduce((suma, parte) => suma + parte.monto, 0);
  const mayor = total > 0 ? Math.max(...partes.map((parte) => (parte.monto / total) * 100)) : 0;
  const escala = mayor > 0 ? GRUESO_MAX / mayor : 0;
  const primera = 119 - ((partes.length - 1) * PASO) / 2;
  return LUGARES.map((tinta, lugar) => {
    const fila = partes.findIndex((parte) => parte.tinta === tinta);
    const parte = partes[fila];
    if (!parte) return { tinta, y: 27 + lugar * PASO, grueso: 0 };
    return { tinta, y: primera + fila * PASO, grueso: Math.max(2, (parte.monto / total) * 100 * escala) };
  });
}

// ---- Los trazos ----

const N = 60;
const mezcla = (a: number, b: number, k: number) => a + (b - a) * k;
const entre = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const frena = (k: number) => 1 - (1 - k) ** 3;
const vaYFrena = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
// Sale y llega derecha, sin que se note dónde empieza a doblar.
const dobla = (k: number) => { const v = entre(k, 0, 1); return v * v * v * (v * (6 * v - 15) + 10); };

// Adentro del prisma van apiladas, una pegada a la otra y en orden; afuera se abren hasta su renglón.
function enCasa(sitios: Lugar[]): Punto[][] {
  const aire = (grueso: number) => Math.min(1, grueso);
  let y0 = FOCO.y - sitios.reduce((suma, { grueso }) => suma + grueso * 0.92 + aire(grueso), 0) / 2;
  return sitios.map(({ y, grueso }) => {
    const desde = grueso * 0.92, centro = y0 + desde / 2;
    y0 += desde + aire(grueso);
    return Array.from({ length: N }, (_, i): Punto => {
      const u = i / (N - 1), e = dobla(u / 0.95);
      return [mezcla(FOCO.x, FIN_X, u), mezcla(centro, y, e), mezcla(desde, grueso, e)];
    });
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
  const final = q[q.length - 1];
  if (!final || q.length < 2 || final[2] < 0.2) return "";
  const r = Math.min(radio, final[2] / 2);
  // La punta arranca donde falta un radio para terminar y sigue derecho desde ahí: si no, en plena curva queda una muesca.
  let falta = r, i = q.length - 1;
  const paso = (j: number) => Math.hypot(q[j]![0] - q[j - 1]![0], q[j]![1] - q[j - 1]![1]);
  while (i > 1 && paso(i) < falta) { falta -= paso(i); i--; }
  const k1 = 1 - Math.min(1, falta / (paso(i) || 1)), c0 = q[i - 1]!, c1 = q[i]!;
  const cuello: Punto = [mezcla(c0[0], c1[0], k1), mezcla(c0[1], c1[1], k1), final[2]];
  const largo = paso(i) || 1, tx = (c1[0] - c0[0]) / largo, ty = (c1[1] - c0[1]) / largo, medio = final[2] / 2;
  const xy = (x: number, y: number) => x.toFixed(2) + " " + y.toFixed(2);
  const ida: string[] = [], vuelta: string[] = [];
  for (let j = 0; j < i; j++) {
    const c = q[j]!, n = q[j + 1]!, u = q[Math.max(0, j - 1)]!;
    const h = Math.hypot(n[0] - u[0], n[1] - u[1]) || 1;
    const nx = -(n[1] - u[1]) / h, ny = (n[0] - u[0]) / h;
    ida.push(xy(c[0] + (nx * c[2]) / 2, c[1] + (ny * c[2]) / 2));
    vuelta.push(xy(c[0] - (nx * c[2]) / 2, c[1] - (ny * c[2]) / 2));
  }
  const punta = (costado: number, avance: number) => xy(cuello[0] - ty * costado + tx * avance, cuello[1] + tx * costado + ty * avance);
  const arco = `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 0 `;
  return "M" + ida.join("L") + "L" + punta(medio, 0) + arco + punta(medio - r, r) + "L" + punta(r - medio, r) + arco + punta(-medio, 0) + "L" + vuelta.reverse().join("L") + "Z";
}

// Las cinco cintas quietas, ya en su lugar.
export const cintas = (sitios: Lugar[]) => enCasa(sitios).map((puntos, lugar) => ({ tinta: sitios[lugar]!.tinta, d: contorno(puntos, 1, PUNTA) }));

// La luz que recorre el dibujo quieto: cruza el prisma, sale por los colores y descansa. En segundos desde que arranca.
export const LUZ_DURA = 2.5;
export const LUZ_DESCANSA = 4.5;
export const LUZ_ANCHO = { prisma: 80, cinta: 32 };
const ondea = (k: number) => (1 - Math.cos(k * Math.PI)) / 2;
// Dónde está el centro del brillo: en el prisma (lienzo de 512) y en cada cinta (lienzo del dibujo).
export const luzEn = (t: number) => ({
  prisma: mezcla(-LUZ_ANCHO.prisma, 356 + LUZ_ANCHO.prisma * 2, ondea(entre(t, 0, 0.95))),
  cintas: LUGARES.map((_, lugar) => mezcla(FOCO.x - LUZ_ANCHO.cinta, FIN_X + LUZ_ANCHO.cinta, ondea(entre(t, 0.4 + lugar * 0.09, 2.1 + lugar * 0.09)))),
});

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
// En la entrada, el nombre va debajo del triángulo y no del logo entero: cuánto se corre desde el centro del lienzo.
export const CORRE_NOMBRE = PORTADA.x + 178 * PORTADA.escala - LIENZO.ancho / 2;
const L1 = enLogo(46, 167), L2 = enLogo(104, 115), L3 = enLogo(162, 63);
const sinAncho = (p: Punto[]): Punto[] => p.map(([x, y]) => [x, y, 0]);
const LOGO: Punto[][] = [L1, L2, sinAncho(L2.map(([x, y], i): Punto => [(x + L3[i]![0]) / 2, (y + L3[i]![1]) / 2, 0])), L3, sinAncho(L3)];
const EN_PORTADA = LOGO.map((p) => p.map(([x, y, w]): Punto => [PORTADA.x + x * PORTADA.escala, PORTADA.y + y * PORTADA.escala, w * PORTADA.escala]));

// Por dónde entra la luz y dónde toca al prisma. En una pantalla ancha se alarga hacia atrás («extra») para que venga desde el borde.
export const LUZ_TOCA = { x: PORTADA.x + 118 * PORTADA.escala, y: PORTADA.y + 262 * PORTADA.escala };
export const LUZ_DESDE = { x: -40, y: LUZ_TOCA.y - (LUZ_TOCA.x + 40) * 0.72 };
export function luzDesdeElBorde({ x1, y1, x2, y2 }: Cuadro["luz"], extra: number) {
  const atras = (x: number, y: number) => { const falta = extra * entre(LUZ_TOCA.x - x, 0, LUZ_TOCA.x - LUZ_DESDE.x); return [x - falta, y - falta * 0.72] as const; };
  const [ax, ay] = atras(x1, y1), [bx, by] = atras(x2, y2);
  return { x1: ax, y1: ay, x2: bx, y2: by };
}

export type Cuadro = {
  luz: { x1: number; y1: number; x2: number; y2: number; visible: boolean };
  prisma: { x: number; y: number; escala: number; golpe: number };
  prendido: number; destello: number; signo: number; marca: number; telon: number;
  cintas: { tinta: Tinta; d: string }[];
};

// Cómo se ve la entrada en el segundo t. Las medidas son las del dibujo de Inicio, así termina justo donde está.
export function cuadro(t: number, sitios: Lugar[]): Cuadro {
  const k = vaYFrena(entre(t, 1.7, 2.5));
  const cabeza = frena(entre(t, 0.08, 0.46)), cola = vaYFrena(entre(t, 1.15, 1.6));
  const prendido = entre(t, 0.44, 0.74);
  const casas = enCasa(sitios);
  return {
    luz: { x1: mezcla(LUZ_DESDE.x, LUZ_TOCA.x, cola), y1: mezcla(LUZ_DESDE.y, LUZ_TOCA.y, cola), x2: mezcla(LUZ_DESDE.x, LUZ_TOCA.x, cabeza), y2: mezcla(LUZ_DESDE.y, LUZ_TOCA.y, cabeza), visible: t > 0.08 && cola < 1 },
    prisma: { x: mezcla(PORTADA.x, PRISMA_EN_CASA.x, k), y: mezcla(PORTADA.y, PRISMA_EN_CASA.y, k), escala: mezcla(PORTADA.escala, ESCALA_CASA, k), golpe: 1 + 0.045 * Math.sin(entre(t, 0.46, 0.9) * Math.PI) },
    prendido, destello: prendido > 0 && prendido < 1 ? 0.75 * Math.sin(prendido * Math.PI) : 0, signo: frena(entre(t, 0.56, 0.92)),
    marca: frena(entre(t, 0.95, 1.35)) * (1 - entre(t, 1.72, 1.92)), telon: 1 - entre(t, 1.8, 2.4),
    cintas: sitios.map((sitio, lugar) => {
      const orden = [0, 1, 1, 2, 2][lugar] ?? 2;
      const crece = frena(entre(t, 0.7 + orden * 0.09, 1.2 + orden * 0.09));
      const abre = vaYFrena(entre(t, 1.7 + lugar * 0.03, 2.42 + lugar * 0.03));
      const casa = casas[lugar]!;
      const puntos = EN_PORTADA[lugar]!.map((p, i): Punto => [mezcla(p[0], casa[i]![0], abre), mezcla(p[1], casa[i]![1], abre), mezcla(p[2], casa[i]![2], abre)]);
      return { tinta: sitio.tinta, d: crece < 0.02 ? "" : contorno(puntos, crece, mezcla(16, PUNTA, abre)) };
    }),
  };
}
