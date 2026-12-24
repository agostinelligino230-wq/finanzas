import { useState } from "react";
import { MontoInput, sheetField as field, sheetLabel as label } from "./ui";
import { conPuntos, money, monthLabel, parseAmount, shiftMonth } from "../lib/format";
import type { NuevaMeta } from "../lib/metas";
import type { Goal } from "../../shared/ahorro";
import { IDEAS_DE_META, mesEnTexto, mesQueSigue, opcionesDePlan, textoDelPlan, type EstadoMeta, type Hoy, type Opcion } from "../../shared/metas";

// Armar una meta: qué, cuánto y para cuándo. Con eso propone cuánto separar por mes y se acepta el plan.
// inicial: para editar una que ya existe. Si no se toca el costo, lo juntado ni la fecha, se puede seguir con el mismo plan.
// otras: las demás metas en curso, para sumarlas y para poder arrancar cuando termine la última.
export default function MetaForm({ hoy, ingreso, inicial, otras = [], onSave, onQuitar, boton = "Aceptar este plan" }: { hoy: Hoy; ingreso: number; inicial?: EstadoMeta; otras?: Goal[]; onSave: (meta: NuevaMeta) => Promise<boolean>; onQuitar?: () => Promise<boolean>; boton?: string }) {
  const goal = inicial?.goal;
  const actual = inicial?.nuevo ?? goal?.plan ?? null;
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? conPuntos(String(Math.round(goal.target))) : "");
  const [saved, setSaved] = useState(goal ? conPuntos(String(Math.round(goal.saved))) : "");
  const [due, setDue] = useState(actual && actual.due > hoy.month ? actual.due : "");
  const [elegida, setElegida] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const objetivo = parseAmount(target) || 0;
  const juntado = parseAmount(saved) || 0;
  const opciones = opcionesDePlan({ faltan: objetivo - juntado, hoy, due: due || null, ingreso, otras, desde: inicial ? mesQueSigue(inicial, hoy.month) : null, actual: goal && actual && due === actual.due && objetivo === Math.round(goal.target) && juntado === Math.round(goal.saved) ? actual : null });
  const plan = opciones[Math.min(elegida, opciones.length - 1)] as Opcion | undefined;

  const save = async () => {
    if (!name.trim()) { setError("Contame para qué querés ahorrar."); return; }
    if (!plan && !(goal && objetivo > 0)) return;
    setError("");
    setBusy(true);
    const ok = await onSave({ name: name.trim().slice(0, 80), target: objetivo, saved: juntado, plan: plan ? { due: plan.due, from: plan.from, monthly: plan.monthly } : null });
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Probá de nuevo.");
  };
  const quitar = async () => {
    if (!goal || !onQuitar || !window.confirm("¿Eliminar la meta «" + goal.name + "»? Tus movimientos quedan igual.")) return;
    setBusy(true);
    const ok = await onQuitar();
    setBusy(false);
    if (!ok) setError("No se pudo eliminar. Probá de nuevo.");
  };

  return (
    <div className="space-y-5">
      <div>
        <label><span className={label}>¿Qué querés lograr?</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ej.: irme de vacaciones" className={field} /></label>
        {!name && <div className="mt-2 flex flex-wrap gap-2">{IDEAS_DE_META.map((idea) => <button key={idea} type="button" onClick={() => setName(idea)} className="min-h-11 rounded-full bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]">{idea}</button>)}</div>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><span className={label}>¿Cuánto sale?</span><MontoInput value={target} onChange={setTarget} label="Cuánto sale" /></div>
        <div><span className={label}>Ya tengo</span><MontoInput value={saved} onChange={setSaved} label="Cuánto ya tenés juntado" /></div>
      </div>
      {goal && goal.auto > 0 && <p className="-mt-2 text-sm text-[var(--muted)]">{money(goal.auto)} se sumaron solos desde tus movimientos.</p>}
      <label className="block"><span className={label}>¿Para cuándo?</span>
        <select value={due} onChange={(event) => { setDue(event.target.value); setElegida(0); }} className={field}>
          <option value="">No sé todavía</option>
          {Array.from({ length: 36 }, (_, index) => shiftMonth(hoy.month, index + 1)).map((month) => <option key={month} value={month}>{monthLabel(month)}</option>)}
        </select>
      </label>
      {opciones.length > 0 && (
        <fieldset>
          <legend className={label}>{opciones.length > 1 ? "Elegí tu plan" : "Tu plan"}</legend>
          <div className="space-y-2">
            {opciones.map((opcion, index) => {
              const activa = opcion === plan;
              return (
                <label key={opcion.titulo} className={"flex cursor-pointer items-start gap-3 rounded-2xl border p-4 " + (activa ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)]")}>
                  <input type="radio" name="plan" checked={activa} onChange={() => setElegida(index)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-[var(--muted)]">{opcion.titulo} · llegás en {mesEnTexto(opcion.due)}</span>
                    <span className="block text-lg font-bold tabular-nums">{money(opcion.monthly)} <span className="text-sm font-semibold">por mes</span></span>
                    {opcion.parte !== null && <span className="block text-sm" style={{ color: opcion.parte > 30 ? "var(--expense)" : "var(--muted)" }}>{opcion.parte > 100 ? (opcion.total > opcion.monthly ? "Con tus otras metas es más de lo que te entra" : "Es más de lo que te entra por mes") : (opcion.total > opcion.monthly ? "Con tus otras metas son " + money(opcion.total) + ", el " : "Es el ") + Math.max(1, Math.round(opcion.parte)) + " % de lo que te entra" + (opcion.parte > 30 ? ": va a costar" : "")}</span>}
                  </span>
                </label>
              );
            })}
          </div>
          {plan && <p className="mt-2 text-sm text-[var(--muted)]">Separás {textoDelPlan(plan)}.</p>}
        </fieldset>
      )}
      {error && <p role="alert" className="rounded-2xl bg-[var(--expense-soft)] px-4 py-3 text-sm text-[var(--expense)]">{error}</p>}
      {objetivo > 0 && juntado >= objetivo && <p className="rounded-2xl bg-[var(--surface-2)] px-4 py-3 text-sm">Con lo que ya tenés, llegaste.</p>}
      {(plan || (goal && objetivo > 0)) && <button type="button" disabled={busy} onClick={save} className="w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : boton}</button>}
      {goal && onQuitar && <button type="button" disabled={busy} onClick={quitar} className="!mt-2 h-11 w-full rounded-2xl text-sm font-semibold text-[var(--expense)]">Eliminar la meta</button>}
    </div>
  );
}
