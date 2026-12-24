// Aplica en la base de Supabase las migraciones que falten, en orden. Lo corre solo .github/workflows/publicar.yml.
// - Anota cada una en publicacion.migraciones, dentro de la misma operación: si una falla, no queda a medias ni anotada, y se frena ahí.
// - La primera vez da por hechas la 001 a la 015, que se corrieron a mano, y solo si comprueba que están.
// - Nunca corre los archivos .down.sql (los que vuelven atrás).
// Necesita SUPABASE_ACCESS_TOKEN y SUPABASE_PROJECT_REF.
import { readdir, readFile } from "node:fs/promises";

const { SUPABASE_ACCESS_TOKEN: TOKEN, SUPABASE_PROJECT_REF: REF, SUPABASE_API_URL: API = "https://api.supabase.com" } = process.env;
const CARPETA = new URL("../supabase/migrations/", import.meta.url);
const HECHAS_A_MANO = 15;

const frenar = (message) => { console.error("No se tocó nada más: " + message); process.exit(1); };
if (!TOKEN || !REF) frenar("faltan SUPABASE_ACCESS_TOKEN o SUPABASE_PROJECT_REF.");

// Varias instrucciones en un solo pedido son una sola operación en Postgres: entra todo o no entra nada.
async function sql(query) {
  const response = await fetch(API + "/v1/projects/" + REF + "/database/query", {
    method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify({ query }),
  });
  const text = await response.text();
  if (response.status === 401 || response.status === 403) throw new Error("Supabase no aceptó el token (" + response.status + "): puede haber vencido o no tener permiso sobre la base.");
  if (!response.ok) throw new Error("Supabase respondió " + response.status + ": " + text.slice(0, 500));
  return text ? JSON.parse(text) : [];
}

const archivos = (await readdir(CARPETA)).filter((name) => name.endsWith(".sql") && !name.endsWith(".down.sql")).sort();
const raro = archivos.find((name) => !/^\d{3}_[a-z0-9_]+\.sql$/.test(name));
if (raro) frenar("el nombre de " + raro + " no sigue el formato 000_nombre.sql.");
const anotar = (names) => "insert into publicacion.migraciones (nombre) values " + names.map((name) => "('" + name + "')").join(", ") + ";";

try {
  const [estado] = await sql("select to_regclass('publicacion.migraciones') is not null as control, to_regclass('public.payees') is not null as hechas");
  if (!estado.control) {
    // public.payees la crea la 015: si no está, no se puede saber hasta dónde se llegó a mano.
    if (!estado.hechas) frenar("la base no tiene la migración 015 y no se puede saber cuáles faltan. Corré a mano las que falten hasta la 015 y volvé a probar.");
    await sql("create schema publicacion; create table publicacion.migraciones (nombre text primary key, aplicada_en timestamptz not null default now()); " + anotar(archivos.filter((name) => Number(name.slice(0, 3)) <= HECHAS_A_MANO)));
  }
  const hechas = new Set((await sql("select nombre from publicacion.migraciones")).map((row) => row.nombre));
  const faltan = archivos.filter((name) => !hechas.has(name));
  for (const name of faltan) {
    await sql((await readFile(new URL(name, CARPETA), "utf8")) + "\n" + anotar([name]));
    console.log("Aplicada: " + name);
  }
  console.log(faltan.length === 0 ? "La base ya estaba al día." : "La base quedó al día.");
} catch (error) {
  frenar(error.message);
}
