import { useState } from "react";
import { Laptop, PiggyBank, Plane, Plus, Smartphone, type LucideIcon } from "lucide-react";
import { AhorroDelMes } from "./AssistantCard";
import MetaForm from "./MetaForm";
import Cara from "./Cara";
import { Anillo, Card, ErrorBox, Hero, Sheet } from "./ui";
import { useAsistente } from "../lib/asistente";
import { money, todayISO } from "../lib/format";
import type { Goal } from "../../shared/ahorro";
import { etiquetaDeMeta, mesEnTexto, type EstadoMeta, type Plan } from "../../shared/metas";

const ICONOS: Record<Goal["icon"], LucideIcon> = { phone: Smartphone, laptop: Laptop, trip: Plane, piggy: PiggyBank };
const TONO = { bien: "bg-[var(--income-soft)] text-[var(--income)]", ojo: "bg-[var(--expense-soft)] text-[var(--expense)]", info: "bg-[var(--primary-soft)] text-[var(--primary-text)]" };

// Tus metas: cuánto hay que ahorrar este mes en total y, de cada una, cuánto cuesta, cuánto hay, cuánto falta y para cuándo es.
export default function SavingsPage() {
  const { analisis, loaded, error, metas, hoy, agregar } = useAsistente();
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<EstadoMeta | null>(null);

  // Separar es cargar un gasto de Ahorro con el nombre de la meta: se suma solo y baja lo disponible.
  const separar = (goal: Goal, amount: number) => agregar({ description: "Ahorro " + goal.name, amount, category: "ahorro", date: todayISO(), type: "gasto", paid: true });

  if (!loaded && !error) return <p className="mx-auto max-w-3xl py-16 text-center text-[var(--muted)]">Cargando tus metas…</p>;
  const lista = [...analisis.metas].sort((a, b) => Number(a.completa) - Number(b.completa) || (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"));
  const ingreso = analisis.ingresoHabitual || analisis.ingresoBase;
  const otras = (id?: string) => lista.filter((item) => !item.completa && item.goal.id !== id).map((item) => item.goal);

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <ErrorBox message={error} />
      {analisis.conPlan && <Hero><AhorroDelMes analisis={analisis} /></Hero>}
      {metas.sinMeta > 0 && lista.length > 0 && <p className="rounded-2xl bg-[var(--primary-soft)] px-4 py-3 text-sm text-[var(--primary-text)]">Ya completaste tus metas y te sobran {money(metas.sinMeta)} ahorrados.</p>}
      {lista.length === 0 && (
        <Card className="py-8 text-center">
          <Cara size={64} gesto="contento" className="mx-auto" />
          <p className="mt-3 text-lg font-semibold">¿Para qué querés ahorrar?</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--muted)]">Decime qué querés y para cuándo. Te digo cuánto ahorrar por mes y te ayudo a cumplirlo.</p>
        </Card>
      )}
      {lista.map((estado) => <MetaCard key={estado.goal.id} estado={estado} month={analisis.month} onSeparar={separar} onAceptar={(plan) => metas.aceptarPlan(estado.goal.id, plan)} onEditar={() => setEditando(estado)} />)}
      <button type="button" onClick={() => setCreando(true)} className="tarjeta toca flex min-h-14 w-full items-center justify-center gap-2 rounded-3xl font-semibold text-[var(--primary-text)]"><Plus size={18} />Nueva meta</button>

      {creando && <Sheet title="Nueva meta" onClose={() => setCreando(false)}><MetaForm hoy={hoy} ingreso={ingreso} otras={otras()} onSave={async (meta) => { const ok = await metas.crear(meta); if (ok) setCreando(false); return ok; }} /></Sheet>}
      {editando && (
        <Sheet title="Editar meta" onClose={() => setEditando(null)}>
          <MetaForm hoy={hoy} ingreso={ingreso} otras={otras(editando.goal.id)} inicial={editando} boton="Guardar"
            onSave={async ({ saved, ...meta }) => { const ok = await metas.editar(editando.goal.id, { ...meta, ...(saved !== Math.round(editando.goal.saved) ? { saved } : {}) }); if (ok) setEditando(null); return ok; }}
            onQuitar={async () => { const ok = await metas.quitar(editando.goal.id); if (ok) setEditando(null); return ok; }} />
        </Sheet>
      )}
    </div>
  );
}

function MetaCard({ estado, month, onSeparar, onAceptar, onEditar }: { estado: EstadoMeta; month: string; onSeparar: (goal: Goal, amount: number) => Promise<boolean>; onAceptar: (plan: Plan) => Promise<boolean>; onEditar: () => void }) {
  const { goal, completa, falta, nuevo } = estado;
  const [busy, setBusy] = useState(false);
  const Icon = ICONOS[goal.icon];
  const parte = (goal.saved / goal.target) * 100;
  const etiqueta = etiquetaDeMeta(estado, month);
  const run = async (action: () => Promise<boolean>) => { setBusy(true); await action(); setBusy(false); };
  const boton = "min-h-11 rounded-2xl px-4 text-sm font-semibold disabled:opacity-60 ";
  return (
    <Card>
      <button type="button" onClick={onEditar} aria-label={"Editar la meta " + goal.name} className="flex w-full items-center gap-3.5 text-left">
        <Anillo parte={parte} size={66}>{completa ? <Cara size={42} gesto="contento" /> : <Icon size={23} className="text-[var(--primary-text)]" />}</Anillo>
        <span className="min-w-0 flex-1"><span className="block truncate text-lg font-bold">{goal.name}</span><span className="mt-0.5 block text-sm text-[var(--muted)]"><strong className="tabular-nums text-[var(--text)]">{Math.floor(Math.min(100, parte))} %</strong> · {goal.plan ? "para " + mesEnTexto(goal.plan.due) : "tocá para ponerle fecha"}</span><span className={"mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold " + TONO[etiqueta.tono]}>{etiqueta.texto}</span></span>
      </button>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {[["Cuesta", goal.target], ["Juntaste", goal.saved], ["Falta", Math.max(0, goal.target - goal.saved)]].map(([titulo, monto]) => (
          <div key={titulo} className="min-w-0"><dt className="text-xs text-[var(--muted)]">{titulo}</dt><dd className="text-sm font-bold tabular-nums">{money(Number(monto))}</dd></div>
        ))}
      </dl>

      {completa ? null
        : !goal.plan ? <button type="button" onClick={onEditar} className={boton + "mt-4 w-full bg-[var(--primary-soft)] text-[var(--primary-text)]"}>Armar un plan</button>
        : nuevo ? (
          <div className="mt-4 rounded-2xl bg-[var(--surface-2)] p-4">
            <p className="text-sm">{nuevo.due === goal.plan.due ? <>Para llegar en {mesEnTexto(nuevo.due)}, ahora son <strong>{money(nuevo.monthly)}</strong> por mes.</> : <>Llegó la fecha. Con {money(nuevo.monthly)} por mes llegás en <strong>{mesEnTexto(nuevo.due)}</strong>.</>}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => run(() => onAceptar(nuevo))} className={boton + "flex-1 bg-[var(--accent)] text-[var(--accent-text)]"}>Aceptar</button>
              <button type="button" onClick={onEditar} className={boton + "flex-1 border border-[var(--border)]"}>Cambiarlo</button>
            </div>
          </div>
        ) : month < goal.plan.from ? <p className="mt-3 text-sm text-[var(--muted)]">Arranca en {mesEnTexto(goal.plan.from)}, con {money(goal.plan.monthly)} por mes.</p>
        : falta > 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-3 pl-4">
            <p className="min-w-0 flex-1 text-sm text-[var(--muted)]"><span className="block">Este mes ahorrá</span><strong className="block text-lg leading-6 tracking-tight text-[var(--text)]">{money(falta)}</strong>{falta < goal.plan.monthly && <span className="text-xs">de {money(goal.plan.monthly)}</span>}</p>
            <button type="button" disabled={busy} onClick={() => run(() => onSeparar(goal, falta))} aria-label={"Ya separé " + money(falta) + " para " + goal.name} className={boton + "shrink-0 bg-[var(--accent)] text-[var(--accent-text)]"}>{busy ? "Guardando…" : "Ya los separé"}</button>
          </div>
        ) : <p className="mt-3 text-sm text-[var(--muted)]">Lo de este mes ya está. Seguís con {money(goal.plan.monthly)} por mes.</p>}
    </Card>
  );
}
