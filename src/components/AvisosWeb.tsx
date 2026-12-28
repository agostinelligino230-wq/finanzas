import { useState } from "react";
import { BellRing } from "lucide-react";
import { Card } from "./ui";
import { apagarAvisos, esCelular, esIphone, NO_SE_PUDO, prenderAvisos, useAvisosWeb } from "../lib/avisosWeb";

// Un solo interruptor para todas las alertas de este navegador.
// activas: la persona puede haber apagado las del asistente desde la app del celular; al prender acá, vuelven.
export default function AvisosWeb({ activas, onActivar }: { activas: boolean; onActivar: () => Promise<boolean> }) {
  const { estado, refrescar } = useAvisosWeb();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  if (estado === null) return null;

  const prendidas = estado === "prendidas" && activas;
  const cambiar = async () => {
    setBusy(true);
    setNotice(prendidas ? "" : "Prendiendo…");
    let mensaje = "";
    if (prendidas) mensaje = await apagarAvisos() ? "" : "No se pudieron apagar. Probá de nuevo.";
    else {
      const { problema, prueba } = await prenderAvisos();
      if (problema) mensaje = problema;
      else if (prueba !== undefined && !activas && !(await onActivar())) mensaje = NO_SE_PUDO;
      else if (prueba !== undefined) mensaje = prueba ? "Listo. Te mandamos una alerta de prueba." : "Quedaron prendidas, pero la alerta de prueba no salió.";
      // Lo que se dice tiene que coincidir con cómo quedó de verdad.
      if (await refrescar() !== "prendidas" && !problema && prueba !== undefined) mensaje = NO_SE_PUDO;
    }
    if (prendidas) await refrescar();
    setNotice(mensaje);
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
