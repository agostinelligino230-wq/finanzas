import { useEffect, useState } from "react";
import { ChevronRight, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

// Si todavía no hay nada conectado, Inicio lo ofrece: con una conexión, los movimientos entran solos. Con algo andando, no se muestra.
export default function CargaSola({ userId }: { userId: string }) {
  const [falta, setFalta] = useState(false);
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
  if (!falta) return null;
  return (
    <Link to="/conectar" className="tarjeta toca flex items-center gap-3 rounded-3xl p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--income-soft)] text-[var(--income)]"><Zap size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">Que se cargue solo</span><span className="block text-sm text-[var(--muted)]">Conectá tus cuentas una vez y cada gasto entra apenas pasa.</span></span>
      <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
    </Link>
  );
}
