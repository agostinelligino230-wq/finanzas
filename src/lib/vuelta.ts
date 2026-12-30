import { useSyncExternalStore } from "react";

// Con el teléfono bloqueado o en otra app, la conexión en vivo se corta y lo que entró mientras tanto no llega nunca.
// Por eso, al volver (o al recuperar la conexión) cada pantalla vuelve a cargar lo suyo. Lo que se ve no se borra: se cambia cuando llega lo nuevo.
const AUSENCIA_MS = 5000; // Menos que eso no llega a cortarse.
const REINTENTO_MS = 3000; // Recién desbloqueado, el teléfono puede tardar en tener conexión.
const REINTENTOS = 3;
const JUNTAR_MS = 200; // «Volvió» y «hay conexión» suelen llegar juntos.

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

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") seFue = Date.now();
    else if (seFue && Date.now() - seFue >= AUSENCIA_MS) volvio();
  });
  window.addEventListener("online", volvio);
  window.addEventListener("pageshow", (event) => { if (event.persisted) volvio(); });
}

const escuchar = (oyente: () => void) => { oyentes.add(oyente); return () => { oyentes.delete(oyente); }; };
// Cambia cada vez que hay que volver a cargar: va en las dependencias del efecto que carga.
export const useVuelta = () => useSyncExternalStore(escuchar, () => veces);
