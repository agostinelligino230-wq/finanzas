import { useState } from "react";
import { BellRing } from "lucide-react";
import { Card } from "./ui";
import { apagarAvisos, esCelular, esIphone, prenderYContar, useAvisosWeb } from "../lib/avisosWeb";

// Un solo interruptor para todas las alertas de este navegador.
export default function AvisosWeb({ activas, onActivar }: { activas: boolean; onActivar: () => Promise<boolean> }) {
  const { estado, refrescar } = useAvisosWeb();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  if (estado === null) return null;

  const prendidas = estado === "prendidas" && activas;
  const cambiar = async () => {
    setBusy(true);
    setNotice(prendidas ? "" : "Prendiendo…");
    if (prendidas) {
      setNotice(await apagarAvisos() ? "" : "No se pudieron apagar. Probá de nuevo.");
      await refrescar();
    } else setNotice(await prenderYContar({ activas, onActivar, refrescar }));
    setBusy(false);
  };

  const detalle = estado === "falta-inicio" ? "Agregá la app a la pantalla de inicio: tocá Compartir y después «Agregar a inicio». Abrila desde ese ícono y prendelas acá."
    : estado === "no-disponible" ? "Este navegador no puede recibir alertas. Probá desde el celular, con la app en la pantalla de inicio."
    : estado === "bloqueadas" ? "Están bloqueadas. Permitilas en " + (esIphone ? "Ajustes → Notificaciones → Prismy." : "los permisos de este sitio, en tu navegador.")
    : "Si gastás de más, cuando entra un movimiento por mail y antes de un vencimiento.";
  const texto = <><BellRing size={20} className="shrink-0 text-[var(--primary-text)]" /><span className="min-w-0 flex-1"><span className="block font-semibold">{esCelular ? "Avisarme en el celular" : "Avisarme en esta computadora"}</span><span className="block text-sm text-[var(--muted)]">{detalle}</span></span></>;
  return (
    <Card className="!py-1">
      {estado === "falta-inicio" || estado === "bloqueadas" || estado === "no-disponible" ? <div className="flex min-h-16 items-center gap-3 py-3">{texto}</div> : (
        <label className="flex min-h-16 cursor-pointer items-center gap-3 py-3">
          {texto}
          <input type="checkbox" checked={prendidas} disabled={busy} onChange={cambiar} role="switch" className="interruptor" />
        </label>
      )}
      {notice && <p role="status" className="border-t border-[var(--border)] py-3 text-sm text-[var(--muted)]">{notice}</p>}
    </Card>
  );
}
