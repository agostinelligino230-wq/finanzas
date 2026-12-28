import "expo-sqlite/localStorage/install";
import { Appearance, useColorScheme } from "react-native";

// Los mismos colores que la web (src/styles.css), lisos y en los dos temas. Verde: ingresos y lo que queda. Violeta: gastos. El ámbar es solo para advertir.
const light = {
  bg: "#f3f4f0", surface: "#ffffff", tarjeta: "#ffffff", surface2: "#eceee8", border: "#dfe2da", text: "#141816", muted: "#5b6560",
  primary: "#6a48e0", primaryStrong: "#5636c6", primarySoft: "#ebe6fc", primaryText: "#5636c6",
  hero: "#141816", heroText: "#ffffff", accent: "#1fc48c", accentText: "#03251a", barra: "#ffffff",
  income: "#0a7d55", incomeSoft: "#dcf5ea", expense: "#c02a46", expenseSoft: "#fbe6ea", warning: "#9a5b00", warningFill: "#d08700",
  chartIncome: "#0e9a6b", chartExpense: "#6a48e0", chartSaving: "#b87a00",
};

const dark: typeof light = {
  bg: "#0b0f0e", surface: "#131918", tarjeta: "#131918", surface2: "#1f2725", border: "#232c2a", text: "#f1f4f0", muted: "#94a19c",
  primary: "#7a5cf0", primaryStrong: "#8a5bff", primarySoft: "rgba(138,91,255,0.20)", primaryText: "#c3b5ff",
  hero: "#131918", heroText: "#ffffff", accent: "#35dba0", accentText: "#03251a", barra: "#131918",
  income: "#4be0ab", incomeSoft: "rgba(53,219,160,0.15)", expense: "#ff8c9b", expenseSoft: "rgba(255,140,155,0.15)", warning: "#ffc24d", warningFill: "#ffc24d",
  chartIncome: "#35dba0", chartExpense: "#8a5bff", chartSaving: "#ffc24d",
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

export const radius = { card: 14, field: 12, pill: 999 };
