import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { quieto } from "../lib/movimiento";

// vez: cuántas veces se llegó a la sección (0: todavía no). null: afuera de una sección, todo se anima al aparecer.
const ContextoVista = createContext<{ visible: boolean; vez: number } | null>(null);
export const useVista = () => useContext(ContextoVista);

const PARTE = 0.3; // Cuánto de la sección tiene que verse para arrancar.

// Una parte de Inicio sin tarjeta. Los gráficos crecen cuando se llega a ella, y en la mitad del tiempo si se vuelve (styles.css).
export default function Seccion({ children, className = "" }: { children: ReactNode; className?: string }) {
  const caja = useRef<HTMLElement>(null);
  const [vista, setVista] = useState(() => (quieto() || typeof IntersectionObserver === "undefined" ? { visible: true, vez: 1 } : { visible: false, vez: 0 }));
  useEffect(() => {
    if (!caja.current || quieto() || typeof IntersectionObserver === "undefined") return;
    const ojo = new IntersectionObserver(([dato]) => {
      const seVe = dato.intersectionRect.height, alto = Math.min(dato.boundingClientRect.height, dato.rootBounds?.height ?? window.innerHeight);
      setVista((antes) => (!antes.visible && seVe > 0 && seVe >= alto * PARTE ? { visible: true, vez: antes.vez + 1 } : antes.visible && seVe <= 0 ? { ...antes, visible: false } : antes));
    }, { threshold: [0, 0.1, 0.2, 0.3, 0.45, 0.6] });
    ojo.observe(caja.current);
    return () => ojo.disconnect();
  }, []);
  return <ContextoVista.Provider value={vista}><section ref={caja} data-vista={vista.visible ? (vista.vez > 1 ? "vuelve" : "si") : "no"} className={className}>{children}</section></ContextoVista.Provider>;
}

export function TituloSeccion({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="flex items-baseline justify-between gap-4"><h2 className="min-w-0 text-lg font-semibold leading-6 tracking-[-0.01em]">{title}</h2>{children && <span className="shrink-0">{children}</span>}</div>;
}
export const VerMas = "toca mt-1 flex min-h-11 w-full items-center justify-center text-base font-semibold text-[var(--primary-text)]";
