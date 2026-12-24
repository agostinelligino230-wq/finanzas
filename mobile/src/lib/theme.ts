import "expo-sqlite/localStorage/install";
import { Appearance, useColorScheme } from "react-native";

// Los mismos colores que la web (src/styles.css): del verde al morado sobre azul noche, claro y oscuro. El ámbar es solo para advertir.
const light = {
  bg: "#f2f2fa", surface: "#ffffff", tarjeta: "#ffffff", surface2: "#eeeef7", border: "#e2e2ef", text: "#171a2b", muted: "#5f6680",
  primary: "#6a48e0", primaryStrong: "#5636c6", primarySoft: "#ebe6fc", primaryText: "#5636c6",
  heroText: "#ffffff", accent: "#22c98f", accentText: "#03251a", barra: "#ffffff",
  income: "#0a7d55", incomeSoft: "#dcf5ea", expense: "#c9304c", expenseSoft: "#fbe6ea", warning: "#9a5b00", warningFill: "#d08700",
  chartIncome: "#0e9a6b", chartExpense: "#6a48e0", chartSaving: "#b87a00",
  luzMorada: 0.1, luzVerde: 0.1,
};

const dark: typeof light = {
  bg: "#0a0b14", surface: "#151726", tarjeta: "rgba(255,255,255,0.055)", surface2: "rgba(255,255,255,0.07)", border: "rgba(255,255,255,0.09)", text: "#f1f3fb", muted: "#9da6c0",
  primary: "#7452e8", primaryStrong: "#8b6cf5", primarySoft: "rgba(126,94,245,0.22)", primaryText: "#bba9ff",
  heroText: "#ffffff", accent: "#2fdc9c", accentText: "#03251a", barra: "#141627",
  income: "#3fe0a6", incomeSoft: "rgba(47,220,156,0.15)", expense: "#ff8396", expenseSoft: "rgba(255,96,122,0.16)", warning: "#ffc24d", warningFill: "#ffc24d",
  chartIncome: "#17a877", chartExpense: "#8b6cf5", chartSaving: "#c98a10",
  luzMorada: 0.3, luzVerde: 0.2,
};

export type Colors = typeof light;
export type Tema = "oscuro" | "claro";

// La app entra en oscuro; quien elige claro en su perfil, se queda con claro.
const CLAVE = "finanzas-theme";
const guardado = (): Tema => { try { return localStorage.getItem(CLAVE) === "light" ? "claro" : "oscuro"; } catch { return "oscuro"; } };
const aplicar = (tema: Tema) => Appearance.setColorScheme(tema === "oscuro" ? "dark" : "light");
aplicar(guardado());

export function elegirTema(tema: Tema) {
  try { localStorage.setItem(CLAVE, tema === "oscuro" ? "dark" : "light"); } catch { /* sin almacenamiento: dura hasta cerrar la app */ }
  aplicar(tema);
}

export const useTema = (): Tema => (useColorScheme() === "light" ? "claro" : "oscuro");
export const useColors = (): Colors => (useTema() === "claro" ? light : dark);

// Un color de categoría como ícono: el fondo suave y el trazo legible en los dos temas.
const mezclar = (hex: string, parte: number, con: number) => (/^#[0-9a-f]{6}$/i.test(hex) ? "#" + [1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * parte + con * (1 - parte)).toString(16).padStart(2, "0")).join("") : hex);
export const useTinte = () => {
  const claro = useTema() === "claro";
  return (hex: string) => ({ fondo: /^#[0-9a-f]{6}$/i.test(hex) ? hex + "33" : hex, trazo: claro ? mezclar(hex, 0.78, 0) : mezclar(hex, 0.62, 255), arco: claro ? mezclar(hex, 0.84, 0) : mezclar(hex, 0.84, 255) });
};

export const radius = { card: 24, field: 16, pill: 999 };
