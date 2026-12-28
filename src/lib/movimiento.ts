import { useEffect, useRef, useState } from "react";

// Si la persona pidió menos movimiento en su teléfono, los números aparecen directo.
export const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
