import { useState } from "react";
import { Banknote, BarChart3, BellRing, ChevronRight, Lightbulb, Pencil, Target, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import { AhorroDelMes, AlertRow, metaEnCurso, otrasAlertas } from "./AssistantCard";
import AssistantChat from "./AssistantChat";
import Cara, { GESTO } from "./Cara";
import { Barra, CategoryIcon, Card, Desplegable, ErrorBox, Hero, MontoInput, Numero, Sheet, sheetField as field, sheetLabel as label } from "./ui";
import { conPuntos, money, parseAmount } from "../lib/format";
import { DIA_A_DIA, cortoDia, pasosParaLlegar, preguntasPara, useAsistente, type Analisis } from "../lib/asistente";
import type { EstadoMeta } from "../../shared/metas";

const A_LA_VISTA = 2; // Cuántos avisos se ven sin tocar «Ver todos».
type Edicion = { id: string; nombre: string; actual: number | null; sugerido: number | null };

export default function AssistantPage() {
  const { user } = useAuth();
  const { analisis, loaded, error, limits } = useAsistente();
  const [editing, setEditing] = useState<Edicion | null>(null);
  const [ingreso, setIngreso] = useState(false);
  const [todos, setTodos] = useState(false);
  const [guia, setGuia] = useState(false);

  if (!loaded && !error) return <p className="mx-auto max-w-3xl py-16 text-center text-[var(--muted)]">Mirando tus movimientos…</p>;
  const alertas = otrasAlertas(analisis);
  const meta = metaEnCurso(analisis);

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <ErrorBox message={error} />
      <Resumen analisis={analisis} onIngreso={() => setIngreso(true)} onEdit={() => setEditing({ id: DIA_A_DIA, nombre: "el día a día", actual: analisis.limiteOrigen === "tuyo" ? analisis.limite : null, sugerido: analisis.limiteSugerido })} />

      {alertas.length > 0 && (
        <Card className="!py-1">
          <div className="divide-y divide-[var(--border)]">{(todos ? alertas : alertas.slice(0, A_LA_VISTA)).map((alerta) => <AlertRow key={alerta.clave} alerta={alerta} />)}</div>
          {alertas.length > A_LA_VISTA && <button type="button" onClick={() => setTodos(!todos)} className="min-h-11 w-full border-t border-[var(--border)] text-sm font-semibold text-[var(--primary-text)]">{todos ? "Ver menos" : "Ver los " + alertas.length + " avisos"}</button>}
        </Card>
      )}

      <AssistantChat userId={user.id} preguntas={preguntasPara(analisis)} activo={limits.ajustes?.ia ?? false} disponible={limits.ajustes !== null} onToggle={(ia) => limits.ajustar({ ia })} />

      <Card className="!py-1">
        <Renglon to="/ahorro" icon={<Target size={20} />} title={meta ? meta.goal.name : "Ponete una meta"} detail={meta ? money(meta.goal.saved) + " de " + money(meta.goal.target) : "Te digo cuánto separar por mes para llegar"}>
          {meta && <button type="button" onClick={() => setGuia(!guia)} aria-expanded={guia} aria-label={"Cómo llegar a " + meta.goal.name} title="Cómo llegar a tu meta" className={"toca flex h-11 w-11 shrink-0 items-center justify-center rounded-full " + (guia ? "bg-[var(--primary)] text-white" : "bg-[var(--primary-soft)] text-[var(--primary-text)]")}><Lightbulb size={19} /></button>}
        </Renglon>
        {meta && guia && <ComoLlegar analisis={analisis} meta={meta} />}
      </Card>

      <Desplegable icon={<Wallet size={20} className="shrink-0 text-[var(--primary-text)]" />} title="Cómo repartir tu dinero" detail="Cuánto destinar a cada categoría">
        <p className="text-sm text-[var(--muted)]">Según tus gastos de los últimos meses{analisis.ajustado ? ", a precios de hoy" : ""}. Tocá una categoría para poner tu propio límite.</p>
        {analisis.categorias.length === 0 ? <p className="mt-4 text-sm text-[var(--muted)]">Cuando cargues gastos, aparecen acá.</p> : (
          <div className="mt-2 divide-y divide-[var(--border)]">
            {analisis.categorias.map((entry) => {
              const parte = entry.limite ? entry.gastado / entry.limite : 0;
              return (
                <button key={entry.category.id} type="button" onClick={() => setEditing({ id: entry.category.id, nombre: entry.category.name, actual: entry.limiteOrigen === "tuyo" ? entry.limite : null, sugerido: entry.sugerido })} className="flex w-full items-center gap-3 py-3 text-left" aria-label={"Cambiar el límite de " + entry.category.name}>
                  <CategoryIcon category={entry.category} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="mb-1.5 flex items-baseline justify-between gap-3"><span className="truncate font-semibold">{entry.category.name}</span><span className="shrink-0 text-sm tabular-nums"><strong>{money(entry.gastado)}</strong>{entry.limite !== null && <span className="text-[var(--muted)]"> de {money(entry.limite)}</span>}</span></span>
                    {entry.limite !== null ? <Barra parte={parte * 100} color={parte > 1 ? "var(--expense)" : parte >= 0.8 ? "var(--warning-fill)" : "var(--income)"} />
                      : <span className="block text-sm text-[var(--muted)]">{analisis.mesesComparados > 0 ? "Sin límite: antes no gastabas acá" : "Sin límite hasta tener un mes completo"}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-2 divide-y divide-[var(--border)] border-t border-[var(--border)]">
          <button type="button" onClick={() => setIngreso(true)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
            <Banknote size={20} className="shrink-0 text-[var(--primary-text)]" />
            <span className="min-w-0 flex-1"><span className="block font-semibold">Ingreso mensual</span><span className="block text-sm text-[var(--muted)]">{limits.ingreso ? money(limits.ingreso) : analisis.ingresoHabitual > 0 ? money(analisis.ingresoHabitual) + ", según tus meses anteriores" : "Sin definir"}</span></span>
            <Pencil size={16} className="shrink-0 text-[var(--muted)]" />
          </button>
          <Renglon to="/sugerencias" icon={<BarChart3 size={20} />} title="Guía de presupuesto" detail="Compará tus gastos con lo recomendado" />
        </div>
      </Desplegable>

      {limits.ajustes && (
        <Card className="!py-1">
          <label className="flex min-h-16 cursor-pointer items-center gap-3 py-3">
            <BellRing size={20} className="shrink-0 text-[var(--primary-text)]" />
            <span className="min-w-0 flex-1"><span className="block font-semibold">Avisarme en el celular</span><span className="block text-sm text-[var(--muted)]">Si gastás de más, si entra algo extra y para cumplir tu meta. Uno por día como mucho, en la app.</span></span>
            <input type="checkbox" checked={limits.ajustes.avisos} onChange={(event) => limits.ajustar({ avisos: event.target.checked })} className="h-6 w-6 shrink-0 accent-[var(--primary)]" />
          </label>
        </Card>
      )}

      {editing && <LimitSheet key={editing.id} {...editing} onSave={(amount) => limits.guardar([{ category: editing.id, amount }])} onRemove={() => limits.quitar(editing.id)} onClose={() => setEditing(null)} />}
      {ingreso && <IngresoSheet actual={limits.ingreso} onSave={limits.guardarIngreso} onClose={() => setIngreso(false)} />}
    </div>
  );
}

// children: un botón propio al lado de la flecha.
function Renglon({ to, icon, title, detail, children }: { to: string; icon: React.ReactNode; title: string; detail: string; children?: React.ReactNode }) {
  const flecha = <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />;
  return (
    <div className="flex items-center gap-3">
      <Link to={to} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3">
        <span className="shrink-0 text-[var(--primary-text)]">{icon}</span>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{title}</span><span className="block text-sm text-[var(--muted)]">{detail}</span></span>
        {!children && flecha}
      </Link>
      {children && <>{children}<Link to={to} tabIndex={-1} aria-hidden className="flex min-h-11 items-center">{flecha}</Link></>}
    </div>
  );
}

// Lo que abre el foco: los pasos para llegar a la meta, sin salir de la pantalla.
function ComoLlegar({ analisis, meta }: { analisis: Analisis; meta: EstadoMeta }) {
  return (
    <div className="aparecen border-t border-[var(--border)] py-4">
      <h3 className="font-bold">Cómo llegar a tu meta</h3>
      <ol className="mt-3 space-y-3.5">
        {pasosParaLlegar(analisis, meta).map((paso, index) => (
          <li key={paso.titulo} className="flex gap-3">
            <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary-text)]">{index + 1}</span>
            <span className="min-w-0"><span className="block font-semibold">{paso.titulo}</span><span className="block text-sm text-[var(--muted)]">{paso.detalle}</span></span>
          </li>
        ))}
      </ol>
      <Link to="/sugerencias" className="toca mt-4 flex min-h-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] font-semibold text-[var(--primary-text)]">Ver la guía completa</Link>
    </div>
  );
}

// De dónde sale el límite, en una oración.
function explicacion({ arranque, limiteOrigen, ingresoBase, ingresoEstimado, ingresoDeclarado, reservado, ahorroSugerido, planDelMes, metas }: Analisis) {
  if (limiteOrigen === "tuyo") return "Es el límite que pusiste vos.";
  if (limiteOrigen === "historial") return "Es tu promedio de los últimos meses. Si indicás tu ingreso mensual, lo calculo mejor.";
  const conPlan = planDelMes > 0 || metas.some((item) => item.goal.plan && !item.completa);
  return (ingresoEstimado ? (ingresoDeclarado !== null ? "Tu ingreso mensual (" : "Tu ingreso de otros meses (") : "Lo que entró este mes (") + money(ingresoBase) + "), menos " + money(reservado) + " de fijos y tarjetas, menos " + money(ahorroSugerido) + (conPlan ? " para tu meta" : " para ahorrar") + (arranque ? ". Como empezaste a mitad de mes, cuento solo desde el " + Number(arranque.slice(8)) + "/" + Number(arranque.slice(5, 7)) + "." : ".");
}

function Resumen({ analisis, onEdit, onIngreso }: { analisis: Analisis; onEdit: () => void; onIngreso: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const { limite, gastado, agendado, esperado, queda, ahorrado, faltaAhorrar } = analisis;
  const parte = limite ? Math.min(100, ((gastado + agendado) / limite) * 100) : 0;
  const marca = limite && esperado !== null ? Math.min(100, (esperado / limite) * 100) : null;
  return (
    <Hero>
      <div className="flex items-center gap-3"><Cara size={58} gesto={GESTO[analisis.estado]} className="-ml-1" /><h2 className="text-2xl font-bold leading-7 tracking-tight">{analisis.titulo}</h2></div>
      {limite === null ? (
        <>
          <p className="mt-2 opacity-90">{analisis.detalle}</p>
          <button type="button" onClick={onIngreso} className="mt-4 min-h-12 w-full rounded-2xl bg-white/15 font-semibold hover:bg-white/25">Indicar mi ingreso mensual</button>
        </>
      ) : (
        <>
          {(queda ?? 0) > 0 ? <p className="mt-3"><span className="block text-sm opacity-80">Este mes podés gastar</span><span className="text-4xl font-bold tracking-tight"><Numero value={queda ?? 0} /></span> <span className="whitespace-nowrap opacity-80">hasta el {cortoDia(analisis.to)}</span></p> : <p className="mt-2 opacity-90">{analisis.detalle}</p>}
          <div className="relative mt-4 h-3 rounded-full bg-white/15" role="img" aria-label={"Gastaste el " + Math.round(parte) + " % del límite del mes. La raya marca lo que tocaría llevar gastado hoy: " + money(esperado ?? 0)}>
            <div className="crece-x h-full rounded-full" style={{ width: parte + "%", backgroundColor: analisis.estado === "mucho" ? "#ff8396" : analisis.estado === "atencion" ? "#ffc24d" : "#3fe0a6" }} />
            {marca !== null && <span className="absolute -top-1 h-5 w-0.5 rounded bg-white" style={{ left: marca + "%" }} />}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span className="opacity-90">Llevás <strong className="tabular-nums">{money(gastado + agendado)}</strong> de {money(limite)}</span>
            <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className="min-h-11 shrink-0 font-semibold underline underline-offset-4">¿Por qué?</button>
          </div>
          {abierto && (
            <div className="rounded-2xl bg-white/10 p-4 text-sm">
              <p>{explicacion(analisis)} La raya blanca es lo que tocaría llevar gastado hoy{analisis.proyeccion !== null && <>. A este ritmo terminás el mes en {money(analisis.proyeccion)}</>}.</p>
              <button type="button" onClick={onEdit} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 font-semibold"><Pencil size={15} />{analisis.limiteOrigen === "tuyo" ? "Cambiar mi límite" : "Poner mi límite"}</button>
            </div>
          )}
          {(faltaAhorrar > 0 || ahorrado > 0) && (
            <Link to="/ahorro" className="mt-4 block border-t border-white/15 pt-4"><AhorroDelMes analisis={analisis} /></Link>
          )}
        </>
      )}
    </Hero>
  );
}

function IngresoSheet({ actual, onSave, onClose }: { actual: number | null; onSave: (amount: number | null) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState(actual ? conPuntos(String(Math.round(actual))) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (amount: number | null) => {
    setBusy(true);
    const ok = await onSave(amount);
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };
  return (
    <Sheet title="Ingreso mensual" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); const amount = parseAmount(text); if (amount > 0) run(amount); else setError("Escribí un monto mayor a cero."); }}>
        <p className="mb-4 text-sm text-[var(--muted)]">Un monto aproximado alcanza. Se usa hasta que cobrás y para avisarte si entró algo extra.</p>
        <MontoInput autoFocus value={text} onChange={setText} label="Ingreso mensual" />
        {error && <p role="alert" className="mt-3 text-sm text-[var(--expense)]">{error}</p>}
        <button type="submit" disabled={busy} className="mt-5 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : "Guardar"}</button>
        {actual !== null && <button type="button" disabled={busy} onClick={() => run(null)} className="mt-2 h-11 w-full rounded-2xl text-sm font-semibold text-[var(--muted)]">Usar mis meses anteriores</button>}
      </form>
    </Sheet>
  );
}

function LimitSheet({ id, nombre, actual, sugerido, onSave, onRemove, onClose }: Edicion & { onSave: (amount: number) => Promise<boolean>; onRemove: () => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState(actual !== null ? String(Math.round(actual)) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };
  const save = () => {
    const value = parseAmount(text);
    if (!(value > 0)) { setError("Escribí un monto mayor a cero."); return; }
    run(() => onSave(value));
  };
  return (
    <Sheet title={"Límite para " + nombre} onClose={onClose}>
      <label className="block"><span className={label}>Cuánto querés gastar por mes</span><input autoFocus value={text} onChange={(event) => setText(event.target.value.replace(/[^\d.,]/g, ""))} onKeyDown={(event) => { if (event.key === "Enter") save(); }} inputMode="decimal" placeholder="$ 0" className={field + " text-lg font-semibold tabular-nums"} /></label>
      {sugerido !== null && sugerido > 0 && <button type="button" onClick={() => setText(String(sugerido))} className="mt-3 min-h-11 rounded-2xl bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]">Usar {money(sugerido)}{id === DIA_A_DIA ? " (sugerido)" : " (tu promedio)"}</button>}
      {error && <p role="alert" className="mt-3 text-sm text-[var(--expense)]">{error}</p>}
      <button type="button" disabled={busy} onClick={save} className="mt-5 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : "Guardar límite"}</button>
      {actual !== null && <button type="button" disabled={busy} onClick={() => run(onRemove)} className="mt-2 h-11 w-full rounded-2xl text-sm font-semibold text-[var(--expense)]">Volver al automático</button>}
    </Sheet>
  );
}
