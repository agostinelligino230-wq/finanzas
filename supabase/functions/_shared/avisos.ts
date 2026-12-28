// Aviso propio de la app (D2): cuando un movimiento nuevo entra por mail, le llega al celular
// («Gastaste $ 12.400 · Farmacity»), aunque el banco no avise por notificación (iPhone).
// Llega por Expo (la app instalada) y por avisos web (la web en la pantalla de inicio).
// Interruptor: AVISOS_APP=off. Opcional: EXPO_ACCESS_TOKEN si el proyecto de Expo exige token para mandar.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { DEFAULT_APP } from "./conexion.ts";
import { type ClaveWeb, crearClave, mandarWeb, type Suscripcion } from "./webpush.ts";

const ON = (Deno.env.get("AVISOS_APP") ?? "on") !== "off";
const EXPO_TOKEN = Deno.env.get("EXPO_ACCESS_TOKEN") ?? "";
const EXPO_URL = "https://exp.host/--/api/v2/push/send";
// Al conectar Gmail se leen 60 días: solo se avisa lo que llegó hace poco.
const RECIENTE_MS = 2 * 60 * 60 * 1000;

export type MovimientoAvisado = { type: string; amount: number; description: string; trust: string };

const pesos = (value: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);

export function textoDelAviso(mov: MovimientoAvisado, entidad: string) {
  const monto = pesos(mov.amount);
  if (mov.trust === "doubtful") return { title: "Para revisar: " + monto + " de " + entidad, body: "Llegó un aviso sin verificar. Tocá para confirmarlo o corregirlo." };
  return { title: (mov.type === "ingreso" ? "Entró " : "Gastaste ") + monto, body: mov.description.slice(0, 100) || entidad };
}

export async function avisarApp(admin: SupabaseClient, userId: string, mov: MovimientoAvisado, entidad: string, recibido: Date) {
  if (Date.now() - recibido.getTime() > RECIENTE_MS) return;
  await enviarPush(admin, userId, textoDelAviso(mov, entidad), "/");
}

// Manda un aviso a todos los celulares y navegadores de la persona. Nunca frena lo que venía haciendo quien lo llama.
export async function enviarPush(admin: SupabaseClient, userId: string, aviso: { title: string; body: string }, url: string) {
  if (!ON) return;
  const sinFrenar = (donde: string) => (error: unknown) => console.error(donde, error instanceof Error ? error.message : error);
  await Promise.all([porExpo(admin, userId, aviso, url).catch(sinFrenar("enviarPush")), porWeb(admin, userId, aviso, url).catch(sinFrenar("enviarPush web"))]);
}

async function porExpo(admin: SupabaseClient, userId: string, { title, body }: { title: string; body: string }, url: string) {
  const { data: tokens } = await admin.from("push_tokens").select("token").eq("user_id", userId);
  if (!tokens?.length) return;
  const response = await fetch(EXPO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(EXPO_TOKEN ? { Authorization: "Bearer " + EXPO_TOKEN } : {}) },
    body: JSON.stringify(tokens.map(({ token }) => ({ to: token, title, body, sound: "default", channelId: "movimientos", data: { url } }))),
    signal: AbortSignal.timeout(5000),
  });
  const result = await response.json().catch(() => null) as { data?: { status?: string; details?: { error?: string } }[] } | null;
  // Celulares que desinstalaron la app: el token ya no sirve y se borra.
  const dead = (result?.data ?? []).flatMap((ticket, index) => (ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered" ? [tokens[index].token] : []));
  if (dead.length) await admin.from("push_tokens").delete().in("token", dead);
}

// ---------- Versión web (iPhone con la app en la pantalla de inicio, Android y computadora) ----------

const RECIEN_CREADA_MS = 10 * 60 * 1000;

// Devuelve a cuántos navegadores llegó. endpoint: solo a ese (la alerta de prueba).
export async function porWeb(admin: SupabaseClient, userId: string, { title, body }: { title: string; body: string }, url: string, endpoint?: string) {
  let pedido = admin.from("web_push_subscriptions").select("endpoint, p256dh, auth, created_at").eq("user_id", userId);
  if (endpoint) pedido = pedido.eq("endpoint", endpoint);
  const { data } = await pedido;
  const navegadores = (data ?? []) as (Suscripcion & { created_at: string })[];
  if (!navegadores.length) return 0;
  const clave = await claveWeb(admin);
  // «/fijos» es la pantalla de la app del celular: en la web se llama distinto.
  const texto = JSON.stringify({ titulo: title.slice(0, 120), texto: body.slice(0, 300), url: url === "/fijos" ? "/gastos-fijos" : url });
  const resultados = await Promise.all(navegadores.map((item) => mandarWeb(item, clave, DEFAULT_APP, texto).catch((error) => { console.error("porWeb", error instanceof Error ? error.message : error); return "error" as const; })));
  // Una dirección recién creada puede tardar en funcionar y contestar «no existe» (pasa con Google): esa no se borra.
  const vencidas = navegadores.filter((item, index) => resultados[index] === "vencida" && Date.now() - Date.parse(item.created_at) > RECIEN_CREADA_MS).map((item) => item.endpoint);
  // De a una: las direcciones son largas y juntas no entran en un pedido.
  for (const vencida of vencidas) await admin.from("web_push_subscriptions").delete().eq("endpoint", vencida);
  return resultados.filter((resultado) => resultado === "ok").length;
}

// La clave del servidor se crea sola la primera vez. Si dos pedidos la crean a la vez, vale la que quedó guardada.
export async function claveWeb(admin: SupabaseClient): Promise<ClaveWeb> {
  const leer = async () => {
    const { data, error } = await admin.from("web_push_key").select("public_key, private_key").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ? { publica: data.public_key as string, privada: data.private_key as JsonWebKey } : null;
  };
  const guardada = await leer();
  if (guardada) return guardada;
  const nueva = await crearClave();
  const { error } = await admin.from("web_push_key").upsert({ id: 1, public_key: nueva.publica, private_key: nueva.privada }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
  const final = await leer();
  if (!final) throw new Error("No se pudo guardar la clave de los avisos web");
  return final;
}
