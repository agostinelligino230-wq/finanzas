// Notificaciones de los bancos: las manda la app de Android o, en iPhone, una automatización de Atajos.
// GET  → lista de apps bancarias que el celular deja pasar ({version, paquetes}); así sumar una entidad no pide otra versión de la app.
// POST (X-Device-Token) → {avisos:[{clave, publicado, paquete, titulo, texto, textoLargo?}], escuchando?}
//   → {resultados:[{clave, estado}]}. Cada aviso entra por la misma puerta que los mails (ingest_movement).
// POST /atajo/<token>/<entidad> → {aviso}: lo llama Atajos cuando el iPhone recibe una notificación de esa app. La dirección es personal,
//   solo sirve para sumar avisos y se corta desde Conectar cuentas. Atajos no manda ni la app ni una clave del aviso: la app va en la dirección.
// POST (X-Cron-Secret) → lo llama el programador: a la mañana avisa los gastos fijos que vencen; con {tarea:"repaso"}, a las 22, lo de hoy que quedó sin categoría.
// 401 = token inválido o revocado (la app pide volver a vincular) · 413 = más de 50 avisos · 429 = más de 120 por minuto.
import { createClient } from "npm:@supabase/supabase-js@2";
import { entidad, entidadDePaquete, PAQUETES } from "../_shared/lectores/entidades.ts";
import { cotizacionPorDia, procesarAviso } from "../_shared/lectores/procesar.ts";
import { enviarPush } from "../_shared/avisos.ts";
import { avisoDelRepaso, cardFromRow, cobroFromRow, conDestino, dueDateIn, fromRow, loadAllRows, ordenarPagos, porOrdenar, shiftMonth, statementFromRow } from "../_shared/motor.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const MAX_POR_LLAMADO = 50;
const MAX_POR_MINUTO = 120;

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

type Aviso = { clave?: unknown; publicado?: unknown; paquete?: unknown; titulo?: unknown; texto?: unknown; textoLargo?: unknown; lat?: unknown; lng?: unknown; precision?: unknown };
const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
// Solo coordenadas válidas: un valor roto no puede frenar el movimiento.
function ubicacionDe(item: Aviso) {
  const lat = Number(item.lat);
  const lng = Number(item.lng);
  if (item.lat == null || item.lng == null || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  const precision = Number(item.precision);
  return { lat, lng, precision: Number.isFinite(precision) ? Math.round(precision) : null };
}

Deno.serve(async (req) => {
  try {
    if (req.method === "GET") return json(PAQUETES);
    if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
    if (req.headers.has("X-Cron-Secret")) {
      if (!CRON_SECRET || req.headers.get("X-Cron-Secret") !== CRON_SECRET) return json({ error: "No autorizado" }, 401);
      const { tarea } = (await req.json().catch(() => null) ?? {}) as { tarea?: unknown };
      return json(tarea === "repaso" ? await avisarRepaso() : await avisarVencimientos());
    }

    const atajo = new URL(req.url).pathname.match(/\/atajo\/([0-9a-f]{64})\/([a-z]+)$/);
    if (atajo) return await desdeAtajo(req, atajo[1], atajo[2]);

    const device = await deviceOf(req.headers.get("X-Device-Token") ?? "");
    if (!device) return json({ error: "dispositivo" }, 401);
    const body = await req.json().catch(() => null) as { avisos?: Aviso[]; escuchando?: boolean } | null;
    const avisos = Array.isArray(body?.avisos) ? body!.avisos : [];
    if (avisos.length > MAX_POR_LLAMADO) return json({ error: "demasiados" }, 413);
    const { data: allowed } = await admin.rpc("take_device_quota", { p_device: device.id, p_count: avisos.length, p_limit: MAX_POR_MINUTO, p_listener: typeof body?.escuchando === "boolean" ? body.escuchando : null });
    if (!allowed) return json({ error: "espera" }, 429);

    const ctx = await contextoDe(device.user_id);
    const resultados = [];
    for (const item of avisos) {
      const clave = text(item.clave, 200);
      const paquete = text(item.paquete, 120);
      const publicado = new Date(text(item.publicado, 40));
      // Solo apps de la lista (el celular ya filtra; esto es por si una versión vieja manda de más).
      if (!clave || !entidadDePaquete(paquete) || Number.isNaN(publicado.getTime())) { resultados.push({ clave, estado: "ignored" }); continue; }
      const result = await procesarAviso(admin, {
        canal: "push", clave: device.id + "|" + clave, remitente: paquete, proveedor: entidadDePaquete(paquete)!.id, dispositivo: device.id,
        titulo: text(item.titulo, 300), texto: text(item.textoLargo, 4000) || text(item.texto, 4000), recibido: publicado, ubicacion: ubicacionDe(item),
      }, ctx);
      resultados.push({ clave, estado: result.estado });
    }
    return json({ resultados });
  } catch (error) {
    console.error(error);
    return json({ error: "interno" }, 500);
  }
});

// El nombre sirve para reconocer los pases entre cuentas de la misma persona.
async function contextoDe(userId: string) {
  const { data } = await admin.from("gmail_links").select("name").eq("user_id", userId).maybeSingle();
  return { userId, nombre: (data?.name as string | null) ?? null, proveedores: null, cotizacion: cotizacionPorDia() };
}

// ---------- Atajos de iPhone ----------

// Todo el texto que haya, venga como venga: Atajos puede mandar el aviso como texto o como un diccionario.
const textos = (value: unknown): string[] => (typeof value === "string" ? [value.trim()].filter(Boolean) : value && typeof value === "object" ? Object.values(value).flatMap(textos) : []);
const sha256 = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))).map((byte) => byte.toString(16).padStart(2, "0")).join("");
const MISMO_AVISO = 2 * 60000; // Dos veces el mismo texto en este rato es el mismo aviso repetido.

async function desdeAtajo(req: Request, token: string, id: string) {
  const device = await deviceOf(token);
  if (!device) return json({ error: "enlace" }, 401);
  const ent = entidad(id);
  if (!ent) return json({ error: "cuenta" }, 404);
  const { data: allowed } = await admin.rpc("take_device_quota", { p_device: device.id, p_count: 1, p_limit: MAX_POR_MINUTO, p_listener: true });
  if (!allowed) return json({ error: "espera" }, 429);
  const cuerpo = (await req.text()).slice(0, 20000);
  let leido: unknown = cuerpo;
  try { leido = JSON.parse(cuerpo); } catch { /* vino como texto */ }
  const texto = textos(leido).join("\n").slice(0, 4000);
  if (!texto) return json({ estado: "vacio" }); // La prueba del atajo: llegó, pero sin ningún aviso.
  const ahora = new Date();
  const clave = await sha256(id + "|" + texto) + "|" + Math.floor(ahora.getTime() / MISMO_AVISO);
  const { estado } = await procesarAviso(admin, { canal: "push", clave: device.id + "|" + clave, remitente: ent.paquetes[0] ?? ent.id, proveedor: ent.id, dispositivo: device.id, titulo: "", texto, recibido: ahora }, await contextoDe(device.user_id));
  return json({ estado });
}

// ---------- Avisos de vencimiento ----------

type Fijo = { id: string; user_id: string; name: string; due_day: number; reminder_days: number; start_month: string | null; end_month: string | null };

const hoyAca = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

async function avisarVencimientos() {
  const hoy = hoyAca();
  const mes = hoy.slice(0, 7);
  // Con día de cobro, el mes de la persona no es el de calendario; y un vencimiento del 1 o el 2 se avisa a fin del mes anterior.
  const candidatos = [mes, shiftMonth(mes, 1), shiftMonth(mes, -1)];
  const { data, error } = await admin.from("fixed_expenses").select("id, user_id, name, due_day, reminder_days, start_month, end_month").not("reminder_days", "is", null);
  if (error) throw error;
  const { data: ajustes, error: ajustesError } = await admin.from("user_settings").select("user_id, pay_day, pay_last_business_day").in("user_id", [...new Set((data ?? []).map((fijo) => fijo.user_id))]);
  if (ajustesError) throw ajustesError;
  const cobros = new Map((ajustes ?? []).map((row) => [row.user_id, cobroFromRow(row)]));
  let enviados = 0;
  for (const fijo of (data ?? []) as Fijo[]) {
    const toca = candidatos.find((candidato) => {
      const dias = Math.round((Date.parse(dueDateIn(candidato, fijo.due_day, cobros.get(fijo.user_id))) - Date.parse(hoy)) / 86400000);
      return dias === fijo.reminder_days && (!fijo.start_month || fijo.start_month <= candidato) && (!fijo.end_month || candidato <= fijo.end_month);
    });
    if (!toca) continue;
    const { data: pago } = await admin.from("fixed_expense_payments").select("id").eq("fixed_expense_id", fijo.id).eq("month", toca).maybeSingle();
    if (pago) continue;
    const cuando = fijo.reminder_days === 0 ? "hoy" : fijo.reminder_days === 1 ? "mañana" : "en " + fijo.reminder_days + " días";
    await enviarPush(admin, fijo.user_id, { title: fijo.name + " vence " + cuando, body: "Tocá para marcarlo como pagado." }, "/fijos");
    enviados++;
  }
  return { enviados };
}

// ---------- El repaso del día ----------

const SIN_CATEGORIA = ["transferencias", "otro"];

// A quien le quedó algo de hoy sin categoría, un solo aviso que abre el repaso. Las cuentas son las de la app (shared/repaso.ts): si ahí no hay nada, no se avisa.
async function avisarRepaso() {
  const hoy = hoyAca();
  const { data: recientes, error } = await loadAllRows((from: number, to: number) => admin.from("movements").select("user_id").in("category", SIN_CATEGORIA).is("reviewed_at", null).eq("excluded", false).gte("created_at", new Date(Date.now() - 86400000).toISOString()).order("id").range(from, to));
  if (error) throw error;
  const personas = [...new Set((recientes as { user_id: string }[]).map((row) => row.user_id))];
  let enviados = 0;
  for (const userId of personas) {
    // Lo de una persona no frena a las demás.
    try {
      const { data: ajustes, error: ajustesError } = await admin.from("user_settings").select("pay_day, pay_last_business_day, daily_review").eq("user_id", userId).maybeSingle();
      if (ajustesError) throw ajustesError;
      if (ajustes?.daily_review === false) continue;
      const [movimientos, plasticos, resumenes] = await Promise.all([
        loadAllRows((from: number, to: number) => admin.from("movements").select("*").eq("user_id", userId).gte("movement_date", shiftMonth(hoy.slice(0, 7), -2) + "-01").order("id").range(from, to)),
        admin.from("credit_cards").select("*").eq("user_id", userId), admin.from("card_statements").select("*").eq("user_id", userId).gte("month", shiftMonth(hoy.slice(0, 7), -2)),
      ]);
      const falla = movimientos.error ?? plasticos.error ?? resumenes.error;
      if (falla) throw falla;
      const movements = conDestino(ordenarPagos((movimientos.data as never[]).map(fromRow), ((plasticos.data ?? []) as never[]).map(cardFromRow), ((resumenes.data ?? []) as never[]).map(statementFromRow), ajustes ? cobroFromRow(ajustes) : null));
      const aviso = avisoDelRepaso(porOrdenar(movements, hoy, ajustes ? cobroFromRow(ajustes) : null));
      if (!aviso) continue;
      await enviarPush(admin, userId, aviso, "/repaso");
      enviados++;
    } catch (error) {
      console.error("repaso", error instanceof Error ? error.message : error);
    }
  }
  return { personas: personas.length, enviados };
}

// El token viaja en claro (HTTPS) y en la base está solo su sha256.
async function deviceOf(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const { data } = await admin.from("devices").select("id, user_id").eq("token_hash", await sha256(token)).is("revoked_at", null).maybeSingle();
  return data as { id: string; user_id: string } | null;
}
