import { useEffect, useSyncExternalStore } from "react";
import type { Parte } from "../../shared/prisma";
import { quieto } from "./movimiento";

// La entrada se dibuja arriba de toda la app (App.tsx) y termina justo encima del dibujo de Inicio.
// Por acá Inicio le avisa qué dibujar y dónde; y ella le avisa cuándo mostrar los nombres y cuándo terminó. Es igual que en la app del celular.
type Estado = { fase: "entrando" | "nombres" | "lista"; partes: Parte[] | null; caja: HTMLElement | null; aOtraPantalla: boolean };
const CLAVE = "finanzas-entrada";
// Una vez por apertura: al recargar la página no se repite.
const yaPaso = () => { try { return sessionStorage.getItem(CLAVE) === "si"; } catch { return false; } };
let estado: Estado = { fase: quieto() || yaPaso() ? "lista" : "entrando", partes: null, caja: null, aOtraPantalla: false };
const oyentes = new Set<() => void>();
const poner = (cambio: Partial<Estado>) => { estado = { ...estado, ...cambio }; oyentes.forEach((avisar) => avisar()); };
// Mientras se está ingresando la entrada no cuenta como vista: la completa va después, sobre el dibujo de quien entró.
let ingresando = false;
const olvidar = () => { try { sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
const suscribir = (avisar: () => void) => { oyentes.add(avisar); return () => { oyentes.delete(avisar); }; };

export const leerEntrada = () => estado;
export const useFase = () => useSyncExternalStore(suscribir, () => estado.fase);
export const usePartesDeEntrada = () => useSyncExternalStore(suscribir, () => estado.partes);
export function avanzarEntrada(fase: "nombres" | "lista") {
  if (fase === "lista" && !ingresando) try { sessionStorage.setItem(CLAVE, "si"); } catch { /* sin almacenamiento, se repite */ }
  poner({ fase });
}
export const publicarInicio = (cambio: { partes?: Parte[] | null; caja?: HTMLElement | null }) => { if (estado.fase === "entrando") poner(cambio); };

// Cuando no va a haber dibujo (login, bienvenida, otra sección, sin conexión): la entrada arma el logo y se despide, sin esperar datos.
export const despedirEntrada = () => { if (estado.fase === "entrando") poner({ aOtraPantalla: true }); };
export function useEntradaCorta() { useEffect(despedirEntrada, []); }

// La pantalla de ingreso: al entrar (acá mismo, o volviendo de Google con la página recargada) la entrada arranca de nuevo.
export function useEntradaDeIngreso() {
  useEffect(() => {
    ingresando = true;
    olvidar();
    despedirEntrada();
    return () => {
      ingresando = false;
      if (!quieto()) poner({ fase: "entrando", partes: null, aOtraPantalla: false });
    };
  }, []);
}
