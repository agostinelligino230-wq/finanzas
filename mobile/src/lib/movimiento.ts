import "expo-sqlite/localStorage/install";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useFocusEffect } from "expo-router";
import { LUZ_DESCANSA, LUZ_DURA } from "../../../shared/prisma";

// Cuánto se mueve la app: lo que eligió la persona (Tu perfil → Animaciones) o, si no eligió, «suave» cuando el teléfono
// pide menos movimiento y «completo» cuando no. suave: está todo, pero sin vaivenes ni deslizamientos. sin: todo aparece directo en su lugar.
export type Movimiento = "completo" | "suave" | "sin";
const CLAVE = "finanzas-movimiento";
const esValido = (valor: string | null): valor is Movimiento => valor === "completo" || valor === "suave" || valor === "sin";
const guardado = () => { try { const valor = localStorage.getItem(CLAVE); return esValido(valor) ? valor : null; } catch { return null; } };
let elegido = guardado();
let menos = false;
AccessibilityInfo.isReduceMotionEnabled().then((value) => { menos = value; }).catch(() => { /* se anima */ });
AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => { menos = value; });
export const movimiento = (): Movimiento => elegido ?? (menos ? "suave" : "completo");
export const quieto = () => movimiento() === "sin";
export const suave = () => movimiento() === "suave";

export function useMovimiento() {
  const [actual, setActual] = useState(movimiento);
  const elegir = useCallback((valor: Movimiento) => {
    elegido = valor;
    try { localStorage.setItem(CLAVE, valor); } catch { /* sin almacenamiento: dura hasta cerrar la app */ }
    setActual(valor);
  }, []);
  return [actual, elegir] as const;
}

// De 0 a 1, frenando al final. Al terminar (o si algo lo corta) queda en el valor justo.
function correr(ms: number, paso: (parte: number) => void) {
  const inicio = Date.now();
  let frame = requestAnimationFrame(function seguir() {
    const parte = Math.min(1, (Date.now() - inicio) / ms);
    paso(1 - (1 - parte) ** 3);
    if (parte < 1) frame = requestAnimationFrame(seguir);
  });
  return () => cancelAnimationFrame(frame);
}

// Un número que llega contando hasta su valor.
export function useContador(value: number, ms = 750) {
  const [shown, setShown] = useState(() => (quieto() ? value : 0));
  const actual = useRef(shown);
  useEffect(() => {
    const poner = (next: number) => { actual.current = next; setShown(next); };
    if (quieto() || actual.current === value) { poner(value); return; }
    const inicio = actual.current;
    return correr(ms, (parte) => poner(parte === 1 ? value : Math.round(inicio + (value - inicio) * parte)));
  }, [value, ms]);
  return shown;
}

// Varios números que viajan juntos (los arcos del anillo). clave: cambia cuando cambia el destino.
export function useViaje(destino: number[], clave: string, ms = 650) {
  const [shown, setShown] = useState(() => (quieto() ? destino : destino.map(() => 0)));
  const actual = useRef(shown);
  useEffect(() => {
    const poner = (next: number[]) => { actual.current = next; setShown(next); };
    if (quieto()) { poner(destino); return; }
    const inicio = destino.map((_, index) => actual.current[index] ?? 0);
    return correr(ms, (parte) => poner(destino.map((value, index) => inicio[index] + (value - inicio[index]) * parte)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ms]);
  return shown;
}

// La luz que recorre el dibujo de Inicio: los segundos que lleva la pasada, o null mientras descansa.
export function useLuz(activa: boolean) {
  const [t, setT] = useState<number | null>(null);
  // Con otra pantalla adelante no gasta batería.
  useFocusEffect(useCallback(() => {
    if (!activa || quieto()) return;
    let frame = 0, reloj: ReturnType<typeof setTimeout>;
    const pasada = () => {
      const inicio = Date.now();
      frame = requestAnimationFrame(function paso() {
        const ahora = (Date.now() - inicio) / 1000;
        if (ahora < LUZ_DURA) { setT(ahora); frame = requestAnimationFrame(paso); return; }
        setT(null);
        reloj = setTimeout(pasada, LUZ_DESCANSA * 1000);
      });
    };
    reloj = setTimeout(pasada, 900);
    return () => { cancelAnimationFrame(frame); clearTimeout(reloj); setT(null); };
  }, [activa]));
  return t;
}
