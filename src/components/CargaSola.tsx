import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

const CLAVE = "finanzas-carga-sola";
const cerrada = () => { try { return localStorage.getItem(CLAVE) === "cerrada"; } catch { return false; } };

// Si todavía no hay nada conectado, Inicio lo ofrece: con una conexión, los movimientos entran solos. Con algo andando no se muestra, y se puede cerrar.
// De a una cosa: lo que va adentro espera a que esto no esté.
export default function CargaSola({ userId, children }: { userId: string; children?: ReactNode }) {
  const [falta, setFalta] = useState<boolean | null>(null); // null: todavía no se sabe.
  const [oculta, setOculta] = useState(cerrada);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    Promise.all([
      supabase.from("gmail_links").select("email").limit(1),
      supabase.from("mp_links").select("email").limit(1),
      supabase.from("devices").select("id").eq("listener_enabled", true).is("revoked_at", null).limit(1),
    ]).then((respuestas) => { if (active) setFalta(respuestas.every(({ data, error }) => !error && (data ?? []).length === 0)); });
    return () => { active = false; };
  }, [userId]);
  if (falta === null) return null;
  if (!falta || oculta) return children;
  const cerrar = () => { try { localStorage.setItem(CLAVE, "cerrada"); } catch { /* dura hasta recargar */ } setOculta(true); };
  return (
    <div className="flex items-center gap-3 border-y border-[var(--border)] py-[18px]">
      <div className="min-w-0 flex-1"><p className="text-lg font-semibold leading-6">Que se cargue solo</p><p className="mt-1 text-sm text-[var(--muted)]">Conectá tus cuentas una vez y cada gasto entra apenas pasa.</p></div>
      <Link to="/conectar" className="toca flex min-h-11 items-center rounded-xl border border-[var(--muted)] px-4 font-semibold">Conectar</Link>
      <button type="button" onClick={cerrar} className="toca -mx-3 flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)]" aria-label="Cerrar"><X size={18} /></button>
    </div>
  );
}
