import { Lightbulb } from "lucide-react";
import { Barra, Card, ErrorBox } from "./ui";
import { useAsistente } from "../lib/asistente";
import { money } from "../lib/format";

// La guía de presupuesto con tus números: sale sola de tus ingresos y de lo que gastaste. Si hay un plan de ahorro, se ajusta a él.
export default function SuggestionsPage() {
  const { analisis, loaded, error } = useAsistente();
  if (!loaded && !error) return <p className="mx-auto max-w-3xl py-16 text-center text-[var(--muted)]">Mirando tus movimientos…</p>;
  const { guia, consejos, ingresoBase, ingresoEstimado } = analisis;
  const conPlan = analisis.metas.find((item) => item.goal.plan && !item.completa && item.goal.plan.from <= analisis.month);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <ErrorBox message={error} />
      {ingresoBase === 0 && <Card><p>Todavía no sé cuál es tu ingreso mensual. Contámelo en la pestaña Pris y comparo tus gastos con la guía.</p></Card>}
      {consejos.length > 0 && (
        <Card>
          <h2 className="flex items-center gap-2 font-semibold"><Lightbulb size={18} className="text-[var(--primary-text)]" />Lo que más te conviene mirar</h2>
          <ul className="mt-2 space-y-2 text-[15px]">{consejos.map((texto) => <li key={texto} className="flex gap-2"><span aria-hidden>•</span><span>{texto}</span></li>)}</ul>
        </Card>
      )}
      <Card>
        <p className="text-sm text-[var(--muted)]">{ingresoBase > 0 && <>De {money(ingresoBase)}{ingresoEstimado ? " de ingreso mensual" : " que entraron este mes"}. </>}{conPlan ? "Ajusté la guía a tu plan de «" + conPlan.goal.name + "»." : "La guía es un punto de partida, no una regla."}</p>
        <div className="mt-2 divide-y divide-[var(--border)]">
          {guia.map((fila) => {
            const usado = fila.gastado + fila.porPagar;
            const pasado = fila.key !== "ahorro" && fila.ideal !== null && usado > fila.ideal;
            return (
              <div key={fila.key} className="py-3">
                <p className="flex items-baseline justify-between gap-3"><span className="font-semibold">{fila.label}</span><span className="shrink-0 text-sm tabular-nums"><strong style={{ color: pasado ? "var(--expense)" : undefined }}>{money(usado)}</strong>{fila.ideal !== null && <span className="text-[var(--muted)]"> de {money(fila.ideal)}</span>}</span></p>
                {fila.ideal !== null && <div className="mt-2"><Barra parte={(usado / fila.ideal) * 100} color={pasado ? "var(--expense)" : fila.color} /></div>}
                <p className="mt-1.5 text-xs text-[var(--muted)]">{fila.parte !== null && <>{Math.round(fila.parte)} % · la guía dice {fila.percentage} %</>}{fila.porPagar > 0 && " · incluye " + money(fila.porPagar) + " por pagar"}</p>
              </div>
            );
          })}
        </div>
      </Card>
      <p className="px-2 text-xs text-[var(--muted)]">No es asesoramiento financiero.</p>
    </div>
  );
}
