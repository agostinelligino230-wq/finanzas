import { useEffect, useState } from "react";
import { Check, Copy, Plus, Smartphone } from "lucide-react";
import { ProviderIcon } from "./sheets";
import { Card, ErrorBox, Sheet, sheetLabel } from "./ui";
import { useAtajos } from "../lib/atajos";
import { findProvider } from "../lib/providers";
import { ATAJO, CON_NOTIFICACION, pasosDelAtajo } from "../../shared/atajo";

const CADA_MS = 4000; // Mientras se arma, cada cuánto se mira si ya llegó el primer aviso.
const cuando = (date: string) => new Date(date).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// En iPhone la app no puede leer las notificaciones de los bancos: las manda un atajo que se arma una vez por cuenta.
export default function IphoneAtajo({ userId }: { userId: string }) {
  const data = useAtajos(userId);
  const [armando, setArmando] = useState(false);
  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3">
        <Smartphone size={20} className="mt-0.5 shrink-0 text-[var(--primary-text)]" />
        <div><p className="font-semibold">{ATAJO.titulo}</p><p className="text-sm text-[var(--muted)]">{ATAJO.detalle}</p></div>
      </div>
      <ErrorBox message={data.error} />
      {data.atajos.length > 0 && (
        <ul className="divide-y divide-[var(--border)]">
          {data.atajos.map((atajo) => {
            const provider = findProvider(atajo.cuenta);
            return (
              <li key={atajo.id} className="flex items-center gap-3 py-2">
                {provider && <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} />}
                <span className="min-w-0 flex-1"><span className="block font-semibold">{provider?.name}</span><span className="block text-sm text-[var(--muted)]">{atajo.ultimo ? "Último aviso: " + cuando(atajo.ultimo) : "Todavía no llegó ningún aviso"}</span></span>
                <button type="button" disabled={data.busy} onClick={() => { if (window.confirm("¿Quitar el atajo de " + provider?.name + "? Lo que ya entró queda.")) data.quitar(atajo.id); }} className="toca -mr-2 min-h-11 px-2 text-sm font-semibold text-[var(--primary-text)] disabled:opacity-60">Quitar</button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" disabled={!data.loaded} onClick={() => setArmando(true)} className="toca flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary-soft)] font-semibold text-[var(--primary-text)] disabled:opacity-60"><Plus size={18} />{data.atajos.length > 0 ? "Sumar otra cuenta" : "Sumar una cuenta"}</button>
      {armando && <Armar data={data} onClose={() => setArmando(false)} />}
    </Card>
  );
}

function Armar({ data, onClose }: { data: ReturnType<typeof useAtajos>; onClose: () => void }) {
  const [nuevo, setNuevo] = useState<{ id: string; enlace: string; cuenta: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const llego = Boolean(nuevo && data.atajos.find((atajo) => atajo.id === nuevo.id)?.ultimo);

  const { reload } = data;
  useEffect(() => {
    if (!nuevo || llego) return;
    const reloj = setInterval(() => { if (document.visibilityState === "visible") reload(); }, CADA_MS);
    return () => clearInterval(reloj);
  }, [nuevo, llego, reload]);

  const elegir = async (cuenta: string) => {
    const hay = data.atajos.some((atajo) => atajo.cuenta === cuenta);
    if (hay && !window.confirm("Esa cuenta ya tiene un atajo. Si hacés uno nuevo, el de antes deja de andar. ¿Seguimos?")) return;
    const creado = await data.crear(cuenta);
    if (creado) setNuevo({ ...creado, cuenta });
  };
  const copiar = async () => {
    if (!nuevo) return;
    try { await navigator.clipboard.writeText(nuevo.enlace); setCopiado(true); } catch { /* Se puede copiar a mano: el enlace está a la vista. */ }
  };

  if (!nuevo) return (
    <Sheet title="¿Qué cuenta sumamos?" onClose={onClose}>
      <p className="-mt-1 mb-4 text-[var(--muted)]">{ATAJO.requisito}</p>
      <ErrorBox message={data.error} />
      <div className="grid grid-cols-2 gap-2">
        {CON_NOTIFICACION.map((id) => {
          const provider = findProvider(id);
          return provider && (
            <button key={id} type="button" disabled={data.busy} onClick={() => elegir(id)} className="toca flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-[var(--border)] px-2.5 py-2 text-left disabled:opacity-60">
              <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={34} /><span className="min-w-0 text-sm font-semibold leading-tight">{provider.name}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
  return (
    <Sheet title={"Atajo de " + findProvider(nuevo.cuenta)?.name} onClose={onClose}>
      <span className={sheetLabel}>Tu enlace</span>
      <input readOnly value={nuevo.enlace} onFocus={(event) => event.target.select()} aria-label="Enlace del atajo" className="h-12 w-full rounded-2xl bg-[var(--surface-2)] px-4 text-base outline-none" />
      <button type="button" onClick={copiar} className="toca mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] font-bold text-[var(--accent-text)]">{copiado ? <Check size={18} /> : <Copy size={18} />}{copiado ? "Copiado" : "Copiar el enlace"}</button>
      <p className="mt-2 text-sm text-[var(--muted)]">{ATAJO.privado} No se vuelve a mostrar.</p>
      <ol className="mt-5 space-y-3">
        {pasosDelAtajo(nuevo.cuenta).map((paso, index) => (
          <li key={paso} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary-text)]">{index + 1}</span><span className="pt-0.5 leading-6">{paso}</span></li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-[var(--muted)]">Los nombres pueden cambiar un poco según tu iPhone.</p>
      <p role="status" className={"mt-4 rounded-2xl px-4 py-3 text-sm font-semibold " + (llego ? "bg-[var(--income-soft)] text-[var(--income)]" : "bg-[var(--surface-2)] text-[var(--muted)]")}>{llego ? ATAJO.llego : ATAJO.esperando}</p>
    </Sheet>
  );
}
