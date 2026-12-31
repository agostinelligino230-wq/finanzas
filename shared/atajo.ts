// Atajo de iPhone: una automatización de Atajos que le pasa a la app las notificaciones de un banco. Se arma una vez por cuenta.
// La recibe supabase/functions/notificaciones (…/atajo/<token>/<cuenta>). El enlace es personal y se muestra una sola vez.
import { findProvider } from "./providers";

// Cuentas cuyas notificaciones sabe leer el servidor (las mismas de supabase/functions/_shared/lectores/entidades.ts: lo controla una prueba).
export const CON_NOTIFICACION = ["uala", "mercadopago", "naranjax", "brubank", "lemon", "wallbit", "cuentadni", "nacion", "macro", "galicia", "santander", "bbva", "patagonia", "hipotecario", "openbank"];

export const versionDelAtajo = (cuenta: string) => "atajo:" + cuenta;
export const cuentaDelAtajo = (version: string | null | undefined) => { const id = version?.match(/^atajo:([a-z]+)$/)?.[1]; return id && CON_NOTIFICACION.includes(id) ? id : null; };
export const nombreDelAtajo = (cuenta: string) => "Atajo de " + (findProvider(cuenta)?.name ?? cuenta);
export const enlaceDelAtajo = (servidor: string, token: string, cuenta: string) => servidor.replace(/\/$/, "") + "/functions/v1/notificaciones/atajo/" + token + "/" + cuenta;

export const ATAJO = {
  titulo: "Notificaciones de tu iPhone",
  detalle: "Tus compras y la plata que recibís entran solas apenas te avisa la app del banco, aunque no manden mail.",
  requisito: "Necesita iOS 27: lo ves en Configuración → General → Información. Se arma una vez por cuenta, en un par de minutos.",
  privado: "El enlace es solo tuyo: no se lo pases a nadie. Solo sirve para sumar avisos, no para ver tu cuenta.",
  esperando: "Esperando el primer aviso de esta cuenta…",
  llego: "¡Anda! Ya llegó el primer aviso.",
};
export const pasosDelAtajo = (cuenta: string) => {
  const nombre = findProvider(cuenta)?.name ?? "tu banco";
  return [
    "Abrí la app Atajos, entrá en Automatización y creá una nueva con el botón de arriba a la derecha.",
    "Elegí que arranque con una notificación y marcá la app de " + nombre + ".",
    "Poné que se ejecute sin preguntar. Si te pide confirmar cada vez, no entra solo.",
    "Agregá la acción «Obtener contenido de URL» y pegá el enlace.",
    "Tocá «Mostrar más», elegí POST y, en «Solicitar cuerpo», JSON. Agregá un campo de texto que se llame aviso y, como valor, elegí la notificación que recibe el atajo.",
    "Tocá Listo. Con la próxima notificación de " + nombre + " se confirma acá.",
  ];
};
