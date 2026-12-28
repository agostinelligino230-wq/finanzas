import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Parte } from "../../../shared/prisma";
import { quieto } from "./movimiento";

// La entrada se dibuja arriba de toda la app (app/_layout) y termina justo encima del dibujo de Inicio.
// Por acá Inicio le avisa qué dibujar y a qué altura; y ella le avisa cuándo mostrar los nombres y cuándo terminó.
type Estado = { fase: "entrando" | "nombres" | "lista"; partes: Parte[] | null; arriba: number | null; aOtraPantalla: boolean };
let estado: Estado = { fase: "entrando", partes: null, arriba: null, aOtraPantalla: false };
const oyentes = new Set<() => void>();
const poner = (cambio: Partial<Estado>) => { estado = { ...estado, ...cambio }; oyentes.forEach((avisar) => avisar()); };
const suscribir = (avisar: () => void) => { oyentes.add(avisar); return () => { oyentes.delete(avisar); }; };

export const leerEntrada = () => estado;
export const useEntrada = () => useSyncExternalStore(suscribir, leerEntrada);
// Solo la etapa: Inicio no se vuelve a dibujar cada vez que él mismo avisa qué dibujar.
export const useFase = () => useSyncExternalStore(suscribir, () => estado.fase);
export const avanzarEntrada = (fase: "nombres" | "lista") => poner({ fase });
export const publicarInicio = (cambio: { partes?: Parte[] | null; arriba?: number }) => { if (estado.fase === "entrando") poner(cambio); };

// Cuando no va a haber dibujo (login, día de cobro, sin conexión): la entrada arma el logo y se despide, sin esperar datos.
export const despedirEntrada = () => { if (estado.fase === "entrando") poner({ aOtraPantalla: true }); };
export function useEntradaCorta() { useEffect(despedirEntrada, []); }

// La pantalla de ingreso: al entrar, la entrada arranca de nuevo y termina sobre el dibujo de quien ingresó.
export function useEntradaDeIngreso(adentro: boolean) {
  const seMostro = useRef(false);
  useEffect(() => {
    if (!adentro) { seMostro.current = true; despedirEntrada(); }
    else if (seMostro.current && !quieto()) poner({ fase: "entrando", partes: null, arriba: null, aOtraPantalla: false });
  }, [adentro]);
}

// Sin animaciones no hay entrada: Inicio aparece directo.
export const saltearSiQuieto = () => { if (quieto() && estado.fase !== "lista") poner({ fase: "lista" }); };
