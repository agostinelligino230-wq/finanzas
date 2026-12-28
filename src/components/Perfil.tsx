import { useRef, useState, type ChangeEvent } from "react";
import { Camera, ChevronRight, Landmark, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorBox, Sheet, Tabs, sheetField as field, sheetLabel as label } from "./ui";
import { useMovimiento } from "../lib/movimiento";
import { achicarFoto, type Perfil } from "../lib/perfil";
import { MAX_NOMBRE, inicial } from "../../shared/perfil";

// Tu foto; sin foto (o si no carga), tu inicial.
export function Avatar({ foto, texto, size = 40 }: { foto: string | null; texto: string; size?: number }) {
  const [rota, setRota] = useState<string | null>(null);
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface-2)] font-semibold text-[var(--text)]" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {foto && foto !== rota ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setRota(foto)} className="h-full w-full object-cover" /> : inicial(texto)}
    </span>
  );
}

export default function PerfilSheet({ perfil, email, dark, onTheme, onSignOut, onClose }: { perfil: Perfil; email: string; dark: boolean; onTheme: (dark: boolean) => void; onSignOut: () => void; onClose: () => void }) {
  const [nombre, setNombre] = useState(perfil.nombre.slice(0, MAX_NOMBRE));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [animaciones, elegirAnimaciones] = useMovimiento();
  const input = useRef<HTMLInputElement>(null);
  const guardar = async (cambio: Parameters<Perfil["guardar"]>[0]) => {
    setBusy(true);
    setError("");
    const ok = await perfil.guardar(cambio);
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Probá de nuevo.");
    return ok;
  };
  const elegir = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const photo = await achicarFoto(file);
    if (photo) await guardar({ photo }); else setError("No pudimos abrir esa imagen. Probá con otra.");
  };
  const limpio = nombre.trim();
  return (
    <Sheet title="Tu perfil" onClose={onClose}>
      <div className="flex items-center gap-4">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="toca relative rounded-full" aria-label="Cambiar tu foto">
          <Avatar foto={perfil.foto} texto={perfil.nombre || email} size={76} />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-text)] ring-4 ring-[var(--surface)]"><Camera size={15} /></span>
        </button>
        <input ref={input} type="file" accept="image/*" onChange={elegir} className="hidden" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{perfil.nombre || "Poné tu nombre"}</p>
          <p className="truncate text-sm text-[var(--muted)]" title={email}>{email}</p>
          {perfil.fotoPropia && <button type="button" disabled={busy} onClick={() => guardar({ photo: null })} className="min-h-9 text-sm font-semibold text-[var(--primary-text)]">Quitar la foto</button>}
        </div>
      </div>
      <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (limpio !== perfil.nombre) guardar({ display_name: limpio || null }); }}>
        <label className="block"><span className={label}>Cómo te llamamos</span>
          <span className="flex gap-2">
            <input value={nombre} onChange={(event) => setNombre(event.target.value)} maxLength={MAX_NOMBRE} autoComplete="given-name" placeholder="Tu nombre" className={field} />
            {limpio !== perfil.nombre && <button type="submit" disabled={busy} className="toca h-12 shrink-0 rounded-2xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-text)] disabled:opacity-60">Guardar</button>}
          </span>
        </label>
      </form>
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
      <p className={label + " mt-5"}>Cómo se ve</p>
      <Tabs suave value={dark ? "oscuro" : "claro"} onChange={(value) => onTheme(value === "oscuro")} options={[{ value: "oscuro", label: "Oscuro" }, { value: "claro", label: "Claro" }]} />
      <p className={label + " mt-5"}>Animaciones</p>
      <Tabs suave value={animaciones} onChange={elegirAnimaciones} options={[{ value: "completo", label: "Completas" }, { value: "suave", label: "Suaves" }, { value: "sin", label: "Ninguna" }]} />
      <div className="mt-5 divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface-2)] px-4">
        <Link to="/conectar" onClick={onClose} className="flex min-h-14 items-center gap-3 font-semibold"><Landmark size={19} className="text-[var(--primary-text)]" /><span className="flex-1">Conectar cuentas</span><ChevronRight size={18} className="text-[var(--muted)]" /></Link>
        <button type="button" onClick={onSignOut} className="flex min-h-14 w-full items-center gap-3 font-semibold text-[var(--expense)]"><LogOut size={19} />Cerrar sesión</button>
      </div>
    </Sheet>
  );
}
