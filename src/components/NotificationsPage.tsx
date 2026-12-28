import { Moon } from "lucide-react";
import { useAuth } from "./AuthGate";
import AvisosWeb from "./AvisosWeb";
import { Card, ErrorBox } from "./ui";
import { useLimites } from "../lib/asistente";
import { QUE_AVISA } from "../../shared/avisos-ejemplos";

// Prender las alertas de este navegador y ver cuáles son, con un ejemplo de cada una.
export default function NotificationsPage() {
  const { user } = useAuth();
  const limits = useLimites(user.id);
  return (
    <div className="mx-auto max-w-[540px] space-y-9 px-1 pb-4 sm:px-0">
      <ErrorBox message={limits.error} />
      <div className="space-y-3 empty:hidden">
      {limits.ajustes && <AvisosWeb activas={limits.ajustes.avisos} onActivar={() => limits.ajustar({ avisos: true })} />}
      {limits.repaso !== null && (
        <Card className="!py-1">
          <label className="flex min-h-16 cursor-pointer items-center gap-3 py-3">
            <Moon size={20} className="shrink-0 text-[var(--primary-text)]" />
            <span className="min-w-0 flex-1"><span className="block font-semibold">El repaso de las 22</span><span className="block text-sm text-[var(--muted)]">Para decir en qué fue lo del día. En el aparato donde tengas prendidas las alertas.</span></span>
            <input type="checkbox" checked={limits.repaso} onChange={(event) => limits.prenderRepaso(event.target.checked)} role="switch" className="interruptor" />
          </label>
        </Card>
      )}
      </div>
      <section>
        <h2 className="text-lg font-semibold leading-6">Qué te avisamos</h2>
        <ul className="aparecen mt-4 space-y-7">
          {QUE_AVISA.map(({ titulo, detalle, ejemplo }) => (
            <li key={titulo}>
              <p className="font-medium">{titulo}</p>
              <p className="text-sm text-[var(--muted)]">{detalle}</p>
              <div className="mt-2.5 flex items-center gap-3 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3" aria-label="Ejemplo">
                <img src="/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-[10px]" />
                <div className="min-w-0 flex-1 text-[15px] leading-5"><p className="flex justify-between gap-3"><strong className="min-w-0">{ejemplo.titulo}</strong><span className="shrink-0 text-[13px] text-[var(--muted)]">ahora</span></p><p>{ejemplo.texto}</p></div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
