import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

// Alertas en este navegador: en iPhone funcionan con la app agregada a la pantalla de inicio (iOS 16.4 o más nuevo).
// Las recibe public/avisos-sw.js y las manda supabase/functions/_shared/avisos.ts.
// falta-inicio: iPhone abierto en el navegador · bloqueadas: la persona dijo que no · no-disponible: este navegador no puede.
export type EstadoAvisos = "prendidas" | "apagadas" | "bloqueadas" | "falta-inicio" | "no-disponible";

export const NO_SE_PUDO = "No se pudieron prender las alertas. Revisá tu conexión y probá de nuevo.";
const agente = navigator.userAgent;
// El iPad se presenta como una Mac, pero con pantalla táctil.
export const esIphone = /iphone|ipad|ipod/i.test(agente) || (/macintosh/i.test(agente) && navigator.maxTouchPoints > 1);
export const esCelular = esIphone || /android/i.test(agente);
const enInicio = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const puede = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const conLimite = <T,>(promesa: Promise<T>, ms: number) => Promise.race([promesa, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("tardó demasiado")), ms))]);
const suscripcionActual = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;

function aBytes(base64: string) {
  const binary = atob(base64.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
const mismaClave = (suscripcion: PushSubscription, clave: Uint8Array) => {
  const actual = suscripcion.options.applicationServerKey;
  return actual !== null && new Uint8Array(actual).join() === clave.join();
};

async function leerEstado(): Promise<EstadoAvisos> {
  if (!supabase || !puede()) return esIphone && !enInicio() ? "falta-inicio" : "no-disponible";
  if (Notification.permission === "denied") return "bloqueadas";
  const suscripcion = await suscripcionActual();
  if (!suscripcion || Notification.permission !== "granted") return "apagadas";
  const { data, error } = await supabase.rpc("check_web_push", { p_endpoint: suscripcion.endpoint });
  if (error) return "prendidas"; // Sin conexión: se sigue mostrando lo último que se sabe.
  if (data) return "prendidas";
  // Quedó de otra cuenta que se usó acá: se corta, para no mostrarle a una persona las alertas de otra.
  await suscripcion.unsubscribe().catch(() => false);
  return "apagadas";
}

// Devuelve el problema, si hubo, y si salió la alerta de prueba.
export async function prenderAvisos(): Promise<{ problema?: string; prueba?: boolean }> {
  if (!supabase || !puede()) return { problema: "Este navegador no permite recibir alertas." };
  // Va primero: el iPhone solo muestra el permiso si se pide apenas se toca el interruptor.
  if (await Notification.requestPermission() !== "granted") return { problema: Notification.permission === "denied" ? undefined : "Para recibir alertas hay que aceptar el permiso. Probá de nuevo." };
  try {
    const registro = await conLimite(navigator.serviceWorker.ready, 10000);
    const { data, error } = await supabase.functions.invoke<{ clave?: string }>("avisos-web", { body: { accion: "clave" } });
    if (error || !data?.clave) return { problema: NO_SE_PUDO };
    const clave = aBytes(data.clave);
    let suscripcion = await registro.pushManager.getSubscription();
    if (suscripcion && !mismaClave(suscripcion, clave)) { await suscripcion.unsubscribe(); suscripcion = null; }
    suscripcion ??= await conLimite(registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave }), 45000);
    const { endpoint, keys } = suscripcion.toJSON();
    const sinRelleno = (value = "") => value.replace(/=+$/, "");
    const { error: guardarError } = await supabase.rpc("save_web_push", { p_endpoint: endpoint, p_p256dh: sinRelleno(keys?.p256dh), p_auth: sinRelleno(keys?.auth) });
    if (guardarError) { await suscripcion.unsubscribe().catch(() => false); return { problema: NO_SE_PUDO }; }
    const { data: prueba } = await supabase.functions.invoke<{ ok?: boolean }>("avisos-web", { body: { accion: "probar", endpoint } });
    return { prueba: prueba?.ok === true };
  } catch (error) {
    console.error("prenderAvisos", error);
    return { problema: NO_SE_PUDO };
  }
}

// Prende, manda la de prueba y devuelve lo que hay que decir ("" si dijo que no). Lo que se dice tiene que coincidir con cómo quedó de verdad.
// activas: la persona puede haber apagado las del asistente desde la app del celular; al prender acá, vuelven.
export async function prenderYContar({ activas, onActivar, refrescar }: { activas: boolean; onActivar: () => Promise<boolean>; refrescar: () => Promise<EstadoAvisos> }): Promise<string> {
  const { problema, prueba } = await prenderAvisos();
  const intento = !problema && prueba !== undefined;
  const falta = intento && !activas && !(await onActivar());
  const quedo = await refrescar();
  if (!intento) return problema ?? "";
  if (falta || quedo !== "prendidas") return NO_SE_PUDO;
  return prueba ? "Listo. Te mandamos una alerta de prueba." : "Quedaron prendidas, pero la alerta de prueba no salió.";
}

// También al cerrar sesión: si no, seguirían llegando las alertas de esa cuenta.
export async function apagarAvisos(): Promise<boolean> {
  if (!supabase || !puede()) return true;
  try {
    const suscripcion = await suscripcionActual();
    if (!suscripcion) return true;
    const [{ error }, cortada] = await Promise.all([supabase.rpc("delete_web_push", { p_endpoint: suscripcion.endpoint }), suscripcion.unsubscribe().catch(() => false)]);
    // Con una de las dos alcanza: sin dirección el aviso no llega, y el servidor la borra al primer rechazo.
    return !error || cortada;
  } catch { return false; }
}
export const apagarAvisosAlSalir = () => conLimite(apagarAvisos(), 3000).catch(() => false);

export function useAvisosWeb() {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const refrescar = useCallback(async () => {
    const nuevo = await leerEstado().catch(() => "no-disponible" as const);
    setEstado(nuevo);
    return nuevo;
  }, []);
  useEffect(() => {
    void refrescar();
    // El permiso se puede cambiar en los Ajustes del teléfono: se vuelve a mirar al volver a la app.
    const alVolver = () => { if (document.visibilityState === "visible") void refrescar(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [refrescar]);
  return { estado, refrescar };
}
