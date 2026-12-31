import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

// Con el teléfono bloqueado o en otra app, la conexión en vivo se corta y lo que entró mientras tanto no llega nunca.
// Por eso, al volver cada pantalla vuelve a cargar lo suyo (lo mismo que en la web). Lo que se ve no se borra: se cambia cuando llega lo nuevo.
const AUSENCIA_MS = 5000; // Menos que eso no llega a cortarse.
const REINTENTO_MS = 3000; // Recién desbloqueado, el teléfono puede tardar en tener conexión.
const REINTENTOS = 3;
const JUNTAR_MS = 200;

let veces = 0;
let seFue = 0;
let faltan = 0;
let reloj: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();

function recargar(espera: number) {
  clearTimeout(reloj);
  reloj = setTimeout(() => { veces++; oyentes.forEach((oyente) => oyente()); }, espera);
}

export function volvio() { faltan = REINTENTOS; recargar(JUNTAR_MS); }

// La carga falló justo al volver: se prueba otra vez antes de mostrar un error. false: ya no quedan intentos.
export function reintentar() {
  if (faltan <= 0) return false;
  faltan--;
  recargar(REINTENTO_MS);
  return true;
}

AppState.addEventListener("change", (state) => {
  if (state === "background") seFue = Date.now();
  else if (state === "active" && seFue) { if (Date.now() - seFue >= AUSENCIA_MS) volvio(); seFue = 0; }
});

const escuchar = (oyente: () => void) => { oyentes.add(oyente); return () => { oyentes.delete(oyente); }; };
// Cambia cada vez que hay que volver a cargar: va en las dependencias del efecto que carga.
export const useVuelta = () => useSyncExternalStore(escuchar, () => veces, () => veces);
