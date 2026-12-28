import { useCallback, useEffect, useRef, useState } from "react";
import { LUZ_DESCANSA, LUZ_DURA } from "../../shared/prisma";

// Cuánto se mueve la app. Lo define index.html antes de dibujar nada: lo que eligió la persona (Tu perfil → Animaciones)
// o, si no eligió, «suave» cuando el teléfono pide menos movimiento y «completo» cuando no.
// suave: está todo, pero sin vaivenes ni deslizamientos (styles.css). sin: todo aparece directo en su lugar.
export type Movimiento = "completo" | "suave" | "sin";
export const movimiento = (): Movimiento => { const valor = document.documentElement.dataset.movimiento; return valor === "suave" || valor === "sin" ? valor : "completo"; };
export const quieto = () => movimiento() === "sin";

export function useMovimiento() {
  const [actual, setActual] = useState(movimiento);
  const elegir = useCallback((valor: Movimiento) => {
    document.documentElement.dataset.movimiento = valor;
    try { localStorage.setItem("finanzas-movimiento", valor); } catch { /* sin almacenamiento: vale hasta cerrar */ }
    setActual(valor);
  }, []);
  return [actual, elegir] as const;
}

// Un número que llega contando hasta su valor. Si la pestaña está de fondo, igual termina en el valor justo.
export function useContador(value: number, ms = 750) {
  const [shown, setShown] = useState(() => (quieto() ? value : 0));
  const actual = useRef(shown);
  useEffect(() => {
    const poner = (next: number) => { actual.current = next; setShown(next); };
    if (quieto() || actual.current === value) { poner(value); return; }
    const inicio = actual.current;
    const t0 = performance.now();
    let frame = requestAnimationFrame(function paso(now) {
      const parte = Math.min(1, Math.max(0, now - t0) / ms);
      poner(parte === 1 ? value : Math.round(inicio + (value - inicio) * (1 - (1 - parte) ** 3)));
      if (parte < 1) frame = requestAnimationFrame(paso);
    });
    const final = setTimeout(() => poner(value), ms + 150);
    return () => { cancelAnimationFrame(frame); clearTimeout(final); };
  }, [value, ms]);
  return shown;
}

// Varios números que viajan juntos de donde están a un valor nuevo. «clave» cambia cuando cambia el destino.
export function useViaje(destino: number[], clave: string, ms = 650) {
  const [shown, setShown] = useState(() => (quieto() ? destino : destino.map(() => 0)));
  const actual = useRef(shown);
  useEffect(() => {
    const poner = (next: number[]) => { actual.current = next; setShown(next); };
    if (quieto()) { poner(destino); return; }
    const inicio = destino.map((_, index) => actual.current[index] ?? 0);
    const t0 = performance.now();
    let frame = requestAnimationFrame(function paso(now) {
      const parte = Math.min(1, Math.max(0, now - t0) / ms), suave = 1 - (1 - parte) ** 3;
      poner(parte === 1 ? destino : destino.map((value, index) => inicio[index] + (value - inicio[index]) * suave));
      if (parte < 1) frame = requestAnimationFrame(paso);
    });
    const final = setTimeout(() => poner(destino), ms + 150);
    return () => { cancelAnimationFrame(frame); clearTimeout(final); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ms]);
  return shown;
}

// La luz que recorre el dibujo de Inicio: los segundos que lleva la pasada, o null mientras descansa.
export function useLuz(activa: boolean) {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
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
  }, [activa]);
  return t;
}
