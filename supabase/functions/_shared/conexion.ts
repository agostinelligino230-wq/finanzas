// Vuelta de Google o de Mercado Pago después de dar permiso.
// El permiso no se guarda en la cuenta que empezó el pedido hasta que lo confirma esa misma persona, con su sesión, desde el
// navegador (o el celular) donde lo dio. Si no, alguien podría empezar una conexión, mandarle el enlace a otra persona y
// quedarse leyendo la cuenta de ella. No hay que tocar nada: la app confirma sola al volver.
// 1) vuelve de Google → el permiso queda «pendiente», con un código al azar que solo recibe ese navegador.
// 2) la app manda el código con la sesión abierta → si es la misma persona que empezó, recién ahí se conecta.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export const DEFAULT_APP = "https://finanzas-personales-ar.vercel.app";
export const APP_SCHEME = "finanzas://";
type Tabla = "gmail_link_states" | "mp_link_states";

const PEDIDO_MS = 60 * 60 * 1000;
const CONFIRMAR_MS = 15 * 60 * 1000;
const hace = (ms: number) => new Date(Date.now() - ms).toISOString();
const hex = (bytes: Uint8Array) => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async (text: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));

// Solo se vuelve a la app: el dominio propio, los que se agreguen en APP_ORIGENES (separados por coma), la compu de desarrollo o el celular.
// No sirve cualquier *.vercel.app: esas direcciones las puede registrar cualquiera, y ahí viaja el código.
const PROPIOS = [DEFAULT_APP, APP_SCHEME, ...(Deno.env.get("APP_ORIGENES") ?? "").split(",").map((item) => item.trim().replace(/\/$/, "")).filter(Boolean)];
export const safeReturn = (value: string | null) => (value && (PROPIOS.includes(value) || /^http:\/\/localhost(:\d+)?$/.test(value)) ? value : DEFAULT_APP);

// El código va después del # en la web: así no queda en los registros de ningún servidor.
export function vuelta(value: string | null, parametro: "gmail" | "mp", estado: string, codigo?: string) {
  const base = safeReturn(value);
  const app = base === APP_SCHEME;
  const url = (app ? APP_SCHEME + "conectar" : base + "/conectar") + "?" + parametro + "=" + estado;
  return codigo ? url + (app ? "&" : "#") + "codigo=" + codigo : url;
}

export async function pedidoVigente(admin: SupabaseClient, tabla: Tabla, state: string) {
  const { data } = await admin.from(tabla).select("return_to").eq("state", state).is("pending_at", null).gt("created_at", hace(PEDIDO_MS)).maybeSingle();
  return data as { return_to: string | null } | null;
}

// Cada pedido sirve una sola vez: el primero que vuelve lo toma.
export async function tomarPedido(admin: SupabaseClient, tabla: Tabla, state: string | null) {
  if (!state) return null;
  const { data } = await admin.from(tabla).update({ pending_at: new Date().toISOString() }).eq("state", state).is("pending_at", null).gt("created_at", hace(PEDIDO_MS)).select("return_to").maybeSingle();
  return data as { return_to: string | null } | null;
}

export const olvidarPedido = (admin: SupabaseClient, tabla: Tabla, state: string) => admin.from(tabla).delete().eq("state", state);

// Deja el permiso esperando y devuelve el código (en la base queda solo su huella). null si no se pudo guardar.
export async function dejarPendiente(admin: SupabaseClient, tabla: Tabla, state: string, permiso: Record<string, unknown>) {
  const codigo = hex(crypto.getRandomValues(new Uint8Array(32)));
  const { error } = await admin.from(tabla).update({ pending: permiso, code_hash: await sha256(codigo) }).eq("state", state);
  if (error) { console.error(tabla, error.message); return null; }
  return codigo;
}

// Lo llama la app con la sesión abierta. El código se gasta siempre, aunque la persona no sea la que empezó.
export async function confirmarPendiente<T>(admin: SupabaseClient, tabla: Tabla, userId: string, codigo: unknown): Promise<{ permiso: T } | { error: "vencido" | "otra-cuenta" }> {
  if (typeof codigo !== "string" || !/^[0-9a-f]{64}$/.test(codigo)) return { error: "vencido" };
  const { data } = await admin.from(tabla).delete().eq("code_hash", await sha256(codigo)).gt("pending_at", hace(CONFIRMAR_MS)).select("user_id, pending").maybeSingle();
  if (!data?.pending) return { error: "vencido" };
  if (data.user_id !== userId) return { error: "otra-cuenta" };
  return { permiso: data.pending as T };
}
