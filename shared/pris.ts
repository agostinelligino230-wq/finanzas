// Cómo es Pris: un prisma de vidrio negro, con colores adentro y cara. Lo dibujan la web y la app con estos mismos trazos.
// Es el único prisma con cara, y no le entra ni le sale luz. El del logo y el de Inicio llevan el $.
// Todo está medido sobre CAJA.

export type Gesto = "tranquilo" | "contento" | "atento" | "piensa";
export type Trazo = { d: string; relleno?: string; linea?: number };

export const CAJA = "8 72 344 344";
export const OJOS_Y = 290;
export const FORMA = "M148.4 148.7C168.0 108.6 192.0 108.6 211.6 148.7L301.8 333.9C323.0 377.4 306.4 404.0 258.0 404.0L102.0 404.0C53.6 404.0 37.0 377.4 58.2 333.9Z";
export const TINTE = { arriba: "#262c3d", medio: "#10141d", abajo: "#0a0d13" };
export const BORDE = ["#ffffff", "#9ff7dc", "#b8a2ff", "#ffb3d6"] as const;
export const FILO = 13;
// Los colores de adentro: dónde están, hasta dónde llegan y con qué fuerza.
export const NUBES = [
  { id: "verde", x: 66, y: 404, r: 170, color: "#2ee6a6", fuerza: 0.95 },
  { id: "violeta", x: 300, y: 404, r: 185, color: "#8455ff", fuerza: 1 },
  { id: "rosa", x: 186, y: 428, r: 120, color: "#ff7db8", fuerza: 0.75 },
] as const;
export const REFLEJO = { x: 128, y: 170, r: 120, fuerza: 0.22 };
export const GIRO = { x: 180, y: 300 }; // Alrededor de dónde giran los colores.

const BLANCO = "#ffffff", NEGRO = "#0a0d14";
const ovalo = (x: number, y: number, rx: number, ry: number, relleno = BLANCO): Trazo => ({ d: `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`, relleno });
const linea = (d: string, ancho: number): Trazo => ({ d, linea: ancho });
const A = 144, B = 216; // El centro de cada ojo.

// ojos: lo que parpadea o se mueve. quieto: la boca y las cejas.
export const CARA: Record<Gesto, { ojos: Trazo[]; quieto: Trazo[] }> = {
  tranquilo: { ojos: [ovalo(A, 290, 15.5, 25), ovalo(B, 290, 15.5, 25)], quieto: [linea("M165 330Q180 343 195 330", 8.5)] },
  contento: { ojos: [linea("M125 299Q144 265 163 299M197 299Q216 265 235 299", 13)], quieto: [{ d: "M161 326Q180 352 199 326Z", relleno: BLANCO, linea: 6 }] },
  atento: {
    ojos: [A, B].flatMap((x) => [ovalo(x, 290, 20, 25), ovalo(x, 293, 11.5, 14.5, NEGRO), ovalo(x + 4.5, 286, 4.6, 4.6)]),
    quieto: [linea("M128 250L157 244M232 250L203 244", 8), linea("M170 336Q180 330 190 336", 8.5)],
  },
  piensa: { ojos: [ovalo(A + 9, 282, 14.5, 21), ovalo(B + 9, 282, 14.5, 21)], quieto: [ovalo(188, 332, 6.5, 6.5)] },
};
