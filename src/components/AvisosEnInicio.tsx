import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { esCelular, prenderYContar, useAvisosWeb } from "../lib/avisosWeb";
import { PRENDER_AVISOS } from "../../shared/avisos-ejemplos";

const CLAVE = "finanzas-avisos-inicio";
const cerrada = () => { try { return localStorage.getItem(CLAVE) === "cerrada"; } catch { return false; } };
const BOTON = "toca flex min-h-11 shrink-0 items-center rounded-xl border border-[var(--muted)] px-4 font-semibold disabled:opacity-60";

type Props = { activas: boolean; onActivar: () => Promise<boolean> };

// En el celular, Inicio ofrece prender las notificaciones hasta que se prenden o se cierra. En la computadora no: están en el menú.
export default function AvisosEnInicio(props: Props) {
  const [oculta, setOculta] = useState(() => !esCelular || cerrada());
  if (oculta) return null;
  return <Ofrecer {...props} onCerrar={() => { try { localStorage.setItem(CLAVE, "cerrada"); } catch { /* dura hasta recargar */ } setOculta(true); }} />;
}

function Ofrecer({ activas, onActivar, onCerrar }: Props & { onCerrar: () => void }) {
  const { estado, refrescar } = useAvisosWeb();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const prender = async () => {
    setBusy(true);
    setNotice("");
    setNotice(await prenderYContar({ activas, onActivar, refrescar }));
    setBusy(false);
  };
  const enSafari = estado === "falta-inicio"; // En el iPhone solo llegan con la app en la pantalla de inicio.
  if (!busy && !enSafari && estado !== "apagadas") return notice ? <p role="status" className="border-y border-[var(--border)] py-[18px] text-[var(--muted)]">{notice}</p> : null;
  return (
    <div className="border-y border-[var(--border)] py-[18px]">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1"><p className="text-lg font-semibold leading-6">{PRENDER_AVISOS.titulo}</p><p className="mt-1 text-sm text-[var(--muted)]">{enSafari ? "Llegan con Prismy en tu pantalla de inicio." : PRENDER_AVISOS.detalle}</p></div>
        {enSafari ? <Link to="/avisos" className={BOTON}>Ver cómo</Link> : <button type="button" disabled={busy} aria-busy={busy} onClick={prender} className={BOTON + " relative"}><span className={busy ? "invisible" : undefined}>Prender</span>{busy && <Loader2 size={18} aria-label="Prendiendo…" className="absolute inset-0 m-auto animate-spin" />}</button>}
        <button type="button" onClick={onCerrar} className="toca -mx-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)]" aria-label="Cerrar"><X size={18} /></button>
      </div>
      {notice && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{notice}</p>}
    </div>
  );
}
