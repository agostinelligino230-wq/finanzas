import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";

// Si la persona pidió menos movimiento en su teléfono, todo aparece directo en su lugar.
let menos = false;
AccessibilityInfo.isReduceMotionEnabled().then((value) => { menos = value; }).catch(() => { /* se anima */ });
AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => { menos = value; });
export const quieto = () => menos;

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
