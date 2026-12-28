import { useEffect, useRef, useSyncExternalStore } from "react";
import { daysAgoISO, todayISO } from "../../shared/format";
import type { Movement } from "../../shared/movimientos";
import { esSueldo, plataNueva, type Entrada, type Sueldo } from "../../shared/pris";
import { useFase } from "./entrada";

// Le avisa a Pris que entró plata. Cada ingreso se festeja una sola vez en este navegador. Es la versión web de mobile/src/lib/plata.ts.
type Festejo = { vez: number; tipo: Entrada };
let festejo: Festejo = { vez: 0, tipo: "plata" };
const oyentes = new Set<() => void>();
const suscribir = (avisar: () => void) => { oyentes.add(avisar); return () => { oyentes.delete(avisar); }; };
export const useFestejo = () => useSyncExternalStore(suscribir, () => festejo);
export const festejar = (tipo: Entrada) => { festejo = { vez: festejo.vez + 1, tipo }; oyentes.forEach((avisar) => avisar()); };

const DIAS = 3; // Un ingreso más viejo (por ejemplo, al importar meses anteriores) no se festeja.
const clave = (userId: string) => "finanzas-plata:" + userId;
const leer = (userId: string): string[] | null => { try { const texto = localStorage.getItem(clave(userId)); return texto ? (JSON.parse(texto) as string[]) : null; } catch { return null; } };
const anotar = (userId: string, ids: string[]) => { try { localStorage.setItem(clave(userId), JSON.stringify(ids)); } catch { /* sin almacenamiento: no se festeja */ } };

// Va una sola vez, en Inicio. movimientos: los que suman (sin dudosos ni pases entre cuentas propias).
export function useAvisoDePlata(userId: string, movimientos: Movement[], cargado: boolean, sueldo: Sueldo) {
  const datos = useRef(sueldo);
  useEffect(() => { datos.current = sueldo; }); // El ingreso mensual puede llegar un poco después que los movimientos.
  const fase = useFase();
  useEffect(() => {
    if (!cargado || fase !== "lista") return; // Primero termina la entrada.
    const vistos = leer(userId);
    const { ids, nuevos } = plataNueva(movimientos, vistos, daysAgoISO(DIAS), todayISO());
    // Se recuerdan también los de antes: si uno se va y vuelve (se corrige, falla una carga), no festeja dos veces.
    anotar(userId, [...new Set([...(vistos ?? []), ...ids])].slice(-300));
    if (nuevos.length === 0) return;
    // No se cancela: el ingreso ya quedó anotado.
    setTimeout(() => festejar(nuevos.some((item) => esSueldo(item, datos.current)) ? "cobro" : "plata"), 500);
  }, [userId, movimientos, cargado, fase]);
}
