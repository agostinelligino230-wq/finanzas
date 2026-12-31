import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";
import { cuentaDelAtajo, enlaceDelAtajo, nombreDelAtajo, versionDelAtajo } from "../../shared/atajo";

export type AtajoDeCuenta = { id: string; cuenta: string; ultimo: string | null };

// Atajos de iPhone que mandan las notificaciones de los bancos (shared/atajo.ts). Uno por cuenta.
export function useAtajos(userId: string) {
  const [atajos, setAtajos] = useState<AtajoDeCuenta[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error: loadError } = await supabase.from("devices").select("id, app_version, last_seen_at").eq("platform", "ios").is("revoked_at", null).order("created_at", { ascending: true });
    if (loadError) { setError("No se pudieron cargar tus atajos."); return; }
    setAtajos((data ?? []).flatMap((row) => { const cuenta = cuentaDelAtajo(row.app_version); return cuenta ? [{ id: row.id as string, cuenta, ultimo: row.last_seen_at as string | null }] : []; }));
    setLoaded(true);
  }, []);

  const vuelta = useVuelta();
  useEffect(() => { load(); }, [load, userId, vuelta]);

  const cortar = async (ids: string[]) => {
    if (!supabase) return false;
    const client = supabase;
    const results = await Promise.all(ids.map((id) => client.rpc("revoke_device", { p_id: id })));
    return results.every((result) => !result.error);
  };

  // Devuelve el enlace, que se ve una sola vez. Si esa cuenta ya tenía un atajo, el de antes deja de andar.
  const crear = async (cuenta: string) => {
    if (!supabase) return null;
    setBusy(true);
    setError("");
    const { data, error: createError } = await supabase.rpc("register_device", { p_platform: "ios", p_model: nombreDelAtajo(cuenta), p_app_version: versionDelAtajo(cuenta) });
    const nuevo = data as { id: string; token: string } | null;
    if (createError || !nuevo) { setBusy(false); setError("No se pudo crear el enlace. Probá de nuevo."); return null; }
    await cortar(atajos.filter((atajo) => atajo.cuenta === cuenta).map((atajo) => atajo.id));
    await load();
    setBusy(false);
    return { id: nuevo.id, enlace: enlaceDelAtajo(import.meta.env.VITE_SUPABASE_URL, nuevo.token, cuenta) };
  };

  const quitar = async (id: string) => {
    setBusy(true);
    setError("");
    if (!(await cortar([id]))) setError("No se pudo quitar. Probá de nuevo.");
    await load();
    setBusy(false);
  };

  return { atajos, loaded, busy, error, crear, quitar, reload: load };
}
