import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useAuth } from "../lib/auth";
import { destinoDe } from "../lib/destinos";

// Al tocar un aviso del celular se abre la pantalla de la que habla (también si la app estaba cerrada).
export function AbrirAviso() {
  const { session } = useAuth();
  const respuesta = Notifications.useLastNotificationResponse();
  const abierto = useRef<string | null>(null);
  useEffect(() => {
    const id = respuesta?.notification.request.identifier;
    if (!session || !id || abierto.current === id) return;
    abierto.current = id;
    const destino = destinoDe(respuesta.notification.request.content.data?.url);
    Notifications.clearLastNotificationResponse();
    if (destino && destino !== "/") setTimeout(() => router.push(destino), 0);
  }, [respuesta, session]);
  return null;
}
