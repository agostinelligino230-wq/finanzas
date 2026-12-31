// Vuelta de Google o Mercado Pago a la app (…/conectar?gmail=confirmar#codigo=…).
// La conexión recién se guarda cuando la app manda ese código con la sesión de quien la empezó
// (el porqué está en supabase/functions/_shared/conexion.ts). La persona no tiene que hacer nada.
export type ConnectResult = "ok" | "cancelado" | "sin-permiso" | "sin-configurar" | "otra-cuenta" | "vencido" | "error";
type Llamar = (body: { accion: "confirmar"; codigo: string }) => Promise<{ data: { ok?: boolean; error?: string } | null; error: unknown }>;

export const OTRA_CUENTA = "No se conectó: el permiso lo pidió otra cuenta de Prismy. Si alguien te pasó un enlace para conectarte, no lo uses: tocá «Conectar» acá, desde tu cuenta.";
export const VENCIDO = "Pasó mucho tiempo y el permiso venció. Tocá «Conectar» de nuevo.";

// Lo último que se leyó de Gmail: la lectura diaria (o a mano) o el aviso al instante, lo que haya pasado después.
export const ultimaLectura = (link: { last_sync_at: string | null; last_push_at?: string | null }) => [link.last_sync_at, link.last_push_at].filter((date): date is string => Boolean(date)).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

// El celular puede avisar la vuelta dos veces (el navegador y el enlace a la app): el mismo código se confirma una sola vez.
const enCurso = new Map<string, Promise<ConnectResult>>();
export function confirmarConexion(codigo: string | null | undefined, llamar: Llamar): Promise<ConnectResult> {
  if (!codigo) return Promise.resolve("error");
  const actual = enCurso.get(codigo);
  if (actual) return actual;
  const pedido = (async (): Promise<ConnectResult> => {
    try {
      const { data, error } = await llamar({ accion: "confirmar", codigo });
      if (!error && data?.ok) return "ok";
      return data?.error === "otra-cuenta" || data?.error === "vencido" ? data.error : "error";
    } catch { return "error"; }
  })();
  enCurso.set(codigo, pedido);
  return pedido;
}
