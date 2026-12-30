// Borra los datos de TODAS las personas para que la app arranque de cero. No se puede deshacer y no guarda copia.
// Lo corre solo .github/workflows/empezar-de-cero.yml. Frenos: hay que confirmarlo, no corre antes del 31/12/2026 y corre una sola vez.
// Quedan las cuentas para entrar, las conexiones (Gmail, Mercado Pago, celulares) y las notificaciones prendidas.
// Lo de antes no vuelve a cargarse: las lecturas miran desde ese día (supabase/functions/_shared/arranque.ts).
// Los registros de GitHub son públicos: acá no se escribe cuántas personas ni cuántos datos hay.
import { pathToFileURL } from "node:url";

export const ARRANQUE = "2026-12-31T00:00:00-03:00";
export const CONFIRMACION = "BORRAR TODO";
export const SE_BORRAN = [
  "movements", "incoming_notices", "payees", "categories", "spending_limits", "savings_goals", "account_balances",
  "fixed_expenses", "fixed_expense_amounts", "fixed_expense_payments",
  "credit_cards", "card_items", "card_payments", "card_statements", "statement_sources",
  "user_settings", "assistant_notices", "assistant_usage",
];
export const QUEDAN = ["devices", "gmail_link_states", "gmail_links", "import_tokens", "mp_link_states", "mp_links", "push_tokens", "web_push_key", "web_push_subscriptions"];
const FOTOS = "tickets";

// Una sola operación: se borra todo o no se borra nada.
export const BORRAR = `set local lock_timeout = '20s';
create schema if not exists publicacion;
create table if not exists publicacion.arranques (id int primary key default 1 check (id = 1), hecho_en timestamptz not null default now());
insert into publicacion.arranques default values;
truncate ${SE_BORRAN.map((tabla) => "public." + tabla).join(", ")};
-- Las conexiones quedan, sin el resumen de lo último que leyeron (tiene montos y nombres).
update public.gmail_links set last_result = null, last_sync_at = null;
update public.mp_links set last_result = null, last_sync_at = null, report_requested_at = null;
update public.import_tokens set last_result = null, last_import_at = null;`;

async function main() {
  const { SUPABASE_ACCESS_TOKEN: TOKEN, SUPABASE_PROJECT_REF: REF, SUPABASE_API_URL: API = "https://api.supabase.com", CONFIRMO, AHORA } = process.env;
  const PROYECTO = process.env.SUPABASE_PROJECT_URL ?? "https://" + REF + ".supabase.co";
  if (!TOKEN || !REF) throw new Error("faltan SUPABASE_ACCESS_TOKEN o SUPABASE_PROJECT_REF.");
  if (CONFIRMO !== CONFIRMACION) throw new Error("falta la confirmación. Hay que escribir exactamente: " + CONFIRMACION);
  if ((AHORA ? Date.parse(AHORA) : Date.now()) < Date.parse(ARRANQUE)) throw new Error("todavía no es 31/12/2026.");

  const pedir = async (url, options) => {
    const response = await fetch(url, options);
    const text = await response.text();
    if (!response.ok) throw new Error("Supabase respondió " + response.status + ": " + text.slice(0, 300));
    try { return JSON.parse(text); } catch { return text; }
  };
  const admin = { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" };
  const sql = (query) => pedir(API + "/v1/projects/" + REF + "/database/query", { method: "POST", headers: admin, body: JSON.stringify({ query }) });
  const fotos = async () => Number((await sql("select count(*)::int as n from storage.objects where bucket_id = '" + FOTOS + "'"))[0].n);

  const [{ hecho }] = await sql("select to_regclass('publicacion.arranques') is not null as hecho");
  if (hecho) throw new Error("ya se hizo. Corre una sola vez, para no borrar lo que se cargó después.");
  // Una tabla nueva que nadie anotó acá podría quedar con datos de antes, o borrarse sin querer.
  const tablas = (await sql("select tablename from pg_tables where schemaname = 'public' order by 1")).map((row) => row.tablename);
  const raras = [...tablas.filter((tabla) => !SE_BORRAN.includes(tabla) && !QUEDAN.includes(tabla)), ...[...SE_BORRAN, ...QUEDAN].filter((tabla) => !tablas.includes(tabla))];
  if (raras.length > 0) throw new Error("las tablas no son las esperadas: " + raras.join(", ") + ".");

  // Primero las fotos: si algo falla ahí, los datos siguen enteros y se puede volver a correr.
  if (await fotos() > 0) {
    const claves = await pedir(API + "/v1/projects/" + REF + "/api-keys?reveal=true", { headers: admin });
    const clave = (claves.find((item) => item.name === "service_role") ?? claves.find((item) => item.type === "secret"))?.api_key;
    if (!clave) throw new Error("no se pudo entrar a las fotos.");
    await pedir(PROYECTO + "/storage/v1/bucket/" + FOTOS + "/empty", { method: "POST", headers: { Authorization: "Bearer " + clave, apikey: clave } });
    console.log((await fotos()) === 0 ? "Fotos borradas." : "Fotos: Supabase las está borrando, puede tardar hasta una hora.");
  }

  await sql(BORRAR);
  const llenas = [];
  for (const tabla of SE_BORRAN) if ((await sql("select exists(select 1 from public." + tabla + ") as hay"))[0].hay) llenas.push(tabla);
  // Un aviso que entró en este mismo instante es de hoy: no es un error.
  console.log(llenas.length === 0 ? "Listo: los datos de todos quedaron en cero." : "Listo. Ya entró algo nuevo en: " + llenas.join(", ") + ".");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((error) => { console.error("No se borraron los datos: " + error.message); process.exit(1); });
