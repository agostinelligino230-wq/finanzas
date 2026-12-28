// Alertas en la versión web.
// POST (con sesión) {accion:"clave"} → {clave}: la clave pública con la que el navegador pide su dirección de aviso.
// POST (con sesión) {accion:"probar", endpoint} → {ok}: manda una alerta de prueba a ese navegador, si es de la persona. Una por minuto.
// La dirección se guarda con save_web_push (migración 020). Los avisos los mandan las otras funciones con _shared/avisos.ts.
import { createClient } from "npm:@supabase/supabase-js@2";
import { claveWeb, porWeb } from "../_shared/avisos.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    if (!auth?.user) return json({ error: "No autorizado" }, 401);
    const body = await req.json().catch(() => null) as { accion?: unknown; endpoint?: unknown } | null;
    if (body?.accion === "clave") return json({ clave: (await claveWeb(admin)).publica });
    if (body?.accion === "probar" && typeof body.endpoint === "string") return json({ ok: await probar(auth.user.id, body.endpoint) });
    return json({ error: "pedido" }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "interno" }, 500);
  }
});

async function probar(userId: string, endpoint: string) {
  // Se anota antes de mandar: así no sirve para mandar avisos sin parar.
  const { data, error } = await admin.from("web_push_subscriptions").update({ tested_at: new Date().toISOString() })
    .eq("endpoint", endpoint).eq("user_id", userId).or("tested_at.is.null,tested_at.lt." + new Date(Date.now() - 60_000).toISOString()).select("endpoint");
  if (error) throw error;
  if (!data?.length) return false;
  const aviso = { title: "Alertas activadas", body: "Así te vamos a avisar de tus gastos, movimientos y vencimientos." };
  // La dirección es nueva y a veces tarda unos segundos en funcionar: se reintenta.
  for (const espera of [0, 2000, 4000, 6000]) {
    if (espera) await new Promise((resolve) => setTimeout(resolve, espera));
    if (await porWeb(admin, userId, aviso, "/asistente", endpoint)) return true;
  }
  return false;
}
