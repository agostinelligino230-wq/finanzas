import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { A_LA_VISTA, COLORS, type Category } from "../lib/categories";
import { useCambioSugerido } from "../lib/cambio";
import { daysAgoISO, money, parseAmount, todayISO } from "../lib/format";
import type { Currency, MovementType, NewMovement } from "../lib/movements";
import { cambioParaEditar, monedaDe, montoEn } from "../../shared/monedas";
import Comparador, { CreditoReferencia, SelectorDeMoneda } from "./Comparador";
import { CategoryIcon, Tabs } from "./ui";
import IconColorPicker from "./IconColorPicker";

type Props = {
  open: boolean;
  initialKind: MovementType;
  usa: string[]; // Las billeteras y bancos que ya usa, para marcarlos al comparar cambios.
  categories: Category[];
  onAddCategory: (input: { name: string; kind: MovementType; icon: string; color: string }) => Promise<Category | null>;
  onSave: (input: NewMovement) => Promise<boolean>;
  onClose: () => void;
};

const field = "h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-base outline-none focus:border-[var(--primary)]";

function CategoryCreator({ kind, onCreate, onCancel }: { kind: MovementType; onCreate: Props["onAddCategory"]; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Tag");
  const [color, setColor] = useState(COLORS[5]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    if (!name.trim()) { setError("Poné un nombre para la categoría."); return; }
    setBusy(true);
    const created = await onCreate({ name: name.trim(), kind, icon, color });
    setBusy(false);
    if (!created) setError("No se pudo crear la categoría. Probá de nuevo.");
  };

  return (
    <div className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="flex items-center gap-3">
        <CategoryIcon category={{ icon, color }} size={44} />
        <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === "gasto" ? "Ej.: Plataformas" : "Ej.: Alquiler cobrado"} className={field + " bg-[var(--surface)]"} />
      </div>
      <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      {error && <p className="text-sm text-[var(--expense)]">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-2xl border border-[var(--border)] font-semibold">Cancelar</button>
        <button type="button" disabled={busy} onClick={create} className="h-11 flex-1 rounded-2xl bg-[var(--accent)] font-semibold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Creando…" : "Crear categoría"}</button>
      </div>
    </div>
  );
}

export default function AddMovementSheet({ open, initialKind, usa, categories, onAddCategory, onSave, onClose }: Props) {
  const [kind, setKind] = useState<MovementType>(initialKind);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [todas, setTodas] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [paid, setPaid] = useState(true);
  const [creating, setCreating] = useState(false);
  const [mas, setMas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [currency, setCurrency] = useState<Currency>("ARS");
  const [rate, setRate] = useState("");
  const [rateTouched, setRateTouched] = useState(false);
  const [comparando, setComparando] = useState(false);
  const [elegida, setElegida] = useState(""); // La plataforma de la que se tomó el cambio.
  const moneda = monedaDe(currency); // null: pesos.
  const { cambio, listo } = useCambioSugerido(open ? currency : "ARS");

  useEffect(() => {
    if (!open) return;
    setKind(initialKind); setAmount(""); setCategory(""); setTodas(false); setDate(todayISO()); setDescription(""); setPaid(true); setCreating(false); setMas(false); setError("");
    setCurrency("ARS"); setRate(""); setRateTouched(false); setComparando(false); setElegida("");
  }, [open, initialKind]);

  // Al elegir otra moneda se propone el cambio del momento. Se puede corregir, o tomar el de una plataforma.
  useEffect(() => {
    if (cambio && !rateTouched) setRate(cambioParaEditar(kind === "ingreso" ? cambio.compra : cambio.venta));
  }, [cambio, kind, rateTouched]);

  if (!open) return null;

  const delTipo = categories.filter((item) => item.kind === kind);
  const cerrada = !todas && delTipo.length > A_LA_VISTA + 1 && !delTipo.slice(A_LA_VISTA).some((item) => item.id === category);
  const list = cerrada ? delTipo.slice(0, A_LA_VISTA) : delTipo;
  const value = parseAmount(amount);
  const rateValue = parseAmount(rate);
  const pesos = moneda ? Math.round(value * rateValue * 100) / 100 : value;
  const quickDates = [{ label: "Hoy", value: todayISO() }, { label: "Ayer", value: daysAgoISO(1) }, { label: "Anteayer", value: daysAgoISO(2) }];
  const isQuick = quickDates.some((item) => item.value === date);

  const changeKind = (next: MovementType) => { setKind(next); setCategory(""); setCreating(false); setComparando(false); };
  const cambiarMoneda = (next: Currency) => { setCurrency(next); setRate(""); setRateTouched(false); setComparando(false); setElegida(""); setError(""); };

  const save = async () => {
    if (!(value > 0)) { setError("Escribí un monto mayor a cero."); return; }
    if (moneda && !(rateValue > 0)) { setError("Escribí a cuántos pesos está " + moneda.una + "."); return; }
    if (!category) { setError("Elegí una categoría."); return; }
    if (!date) { setError("Elegí una fecha."); return; }
    setBusy(true);
    const ok = await onSave({ description: description.trim(), amount: pesos, category, date, type: kind, paid: kind === "ingreso" ? true : paid, ...(moneda ? { currency, original: value, rate: rateValue } : {}) });
    setBusy(false);
    if (ok) onClose();
    else setError("No se pudo guardar. Revisá tu conexión y probá de nuevo.");
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={kind === "gasto" ? "Nuevo gasto" : "Nuevo ingreso"} onClick={(event) => event.stopPropagation()} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-5 pb-8 text-[var(--text)] shadow-2xl sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{kind === "gasto" ? "Nuevo gasto" : "Nuevo ingreso"}</h2>
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <Tabs suave value={kind} onChange={changeKind} options={[{ value: "gasto", label: "Gasto" }, { value: "ingreso", label: "Ingreso" }]} />

        <div className="mt-5 text-center">
          <input autoFocus value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" placeholder="0" aria-label="Monto" className="w-full bg-transparent text-center text-4xl font-bold tabular-nums outline-none placeholder:text-[var(--muted)]" style={{ color: kind === "gasto" ? "var(--expense)" : "var(--income)" }} />
          <div className="mt-2 flex justify-center"><SelectorDeMoneda conPesos value={currency} onChange={cambiarMoneda} /></div>
          {moneda && (
            <div className="mt-3 space-y-2">
              <label className="mx-auto flex max-w-xs items-center gap-2 rounded-2xl bg-[var(--surface-2)] px-4 py-2 text-left">
                <span className="whitespace-nowrap text-sm text-[var(--muted)]">{moneda.una} =</span>
                <input value={rate} onChange={(event) => { setRate(event.target.value.replace(/[^\d.,]/g, "")); setRateTouched(true); setElegida(""); }} inputMode="decimal" placeholder={listo ? "0" : "Buscando…"} aria-label={"A cuántos pesos está " + moneda.una} className="w-full min-w-0 bg-transparent text-base font-semibold tabular-nums outline-none" />
                <span className="text-sm text-[var(--muted)]">pesos</span>
              </label>
              {value > 0 && rateValue > 0 && <p>{montoEn(value, currency)} ≈ <strong className="tabular-nums">{money(pesos)}</strong></p>}
              <p className="text-sm text-[var(--muted)]">{elegida ? "Con el cambio de " + elegida + "." : rateTouched ? "" : cambio ? cambio.referencia ? <>Cambio de referencia de hoy. Corregilo si te dieron otro. <CreditoReferencia /></> : "Es el " + cambio.fuente + " de hoy. Corregilo si te dieron otro." : listo ? "No pude traer la cotización: escribila vos." : ""}</p>
              {kind === "ingreso" && <button type="button" aria-expanded={comparando} onClick={() => setComparando(!comparando)} className="toca min-h-11 px-3 font-semibold text-[var(--primary-text)]">{comparando ? "Cerrar" : "¿Dónde me lo pagan mejor?"}</button>}
              {comparando && <div className="pb-2 text-left"><Comparador moneda={moneda.id} monto={value > 0 ? value : 0} usa={usa} onElegir={(opcion) => { setRate(cambioParaEditar(opcion.cambio)); setRateTouched(true); setElegida(opcion.nombre); setComparando(false); }} /></div>}
            </div>
          )}
        </div>

        <p className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Categoría</p>
        {creating ? (
          <CategoryCreator kind={kind} onCancel={() => setCreating(false)} onCreate={async (input) => { const created = await onAddCategory(input); if (created) { setCategory(created.id); setCreating(false); } return created; }} />
        ) : (
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {list.map((item) => {
              const active = category === item.id;
              return (
                <button key={item.id} type="button" onClick={() => setCategory(item.id)} className="flex flex-col items-center gap-1.5">
                  <span className={"rounded-full p-0.5 " + (active ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : "")}><CategoryIcon category={item} size={48} /></span>
                  <span className={"line-clamp-2 w-full text-center text-xs leading-4 " + (active ? "font-bold" : "text-[var(--muted)]")}>{item.name}</span>
                </button>
              );
            })}
            {cerrada ? (
              <button type="button" onClick={() => setTodas(true)} className="flex flex-col items-center gap-1.5">
                <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 border-[var(--border)] text-sm font-semibold text-[var(--primary-text)]">+{delTipo.length - A_LA_VISTA}</span>
                <span className="text-xs font-semibold text-[var(--primary-text)]">Ver todas</span>
              </button>
            ) : <button type="button" onClick={() => setCreating(true)} className="flex flex-col items-center gap-1.5">
              <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 border-dashed border-[var(--border)] text-[var(--muted)]"><Plus size={22} /></span>
              <span className="text-xs text-[var(--muted)]">Crear</span>
            </button>}
          </div>
        )}

        <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Fecha</p>
        <div className="flex flex-wrap items-center gap-2">
          {quickDates.map((item) => <button key={item.label} type="button" onClick={() => setDate(item.value)} className={"h-10 rounded-full px-4 text-sm font-semibold " + (date === item.value ? "bg-[var(--primary)] text-white" : "bg-[var(--surface-2)] text-[var(--muted)]")}>{item.label}</button>)}
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Otra fecha" className={"h-10 rounded-full border px-3 text-base " + (isQuick ? "border-[var(--border)] bg-transparent text-[var(--muted)]" : "border-[var(--primary)] bg-[var(--primary-soft)]")} />
        </div>

        <label className="mt-5 block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Detalle <span className="normal-case tracking-normal">(opcional)</span></span>
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={kind === "gasto" ? "Ej.: luz, gas, súper" : "Ej.: sueldo de octubre"} className={field} />
        </label>

        {!mas && kind === "gasto" && <button type="button" onClick={() => { setMas(true); setPaid(false); }} className="mt-2 min-h-11 text-sm font-semibold text-[var(--primary-text)]">Todavía no lo pagué</button>}
        {mas && kind === "gasto" && (
          <label className="mt-3 flex cursor-pointer items-center justify-between rounded-2xl bg-[var(--surface-2)] px-4 py-3">
            <span><span className="block font-semibold">Ya lo pagué</span><span className="text-sm text-[var(--muted)]">Si no, queda como pendiente de pago.</span></span>
            <input type="checkbox" checked={paid} onChange={(event) => setPaid(event.target.checked)} role="switch" className="interruptor" />
          </label>
        )}

        {error && <p role="alert" className="mt-4 rounded-2xl bg-[var(--expense-soft)] px-4 py-3 text-sm text-[var(--expense)]">{error}</p>}

        <button type="button" disabled={busy} onClick={save} className="mt-5 h-13 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">
          {busy ? "Guardando…" : kind === "gasto" ? "Agregar gasto" : "Agregar ingreso"}
        </button>
      </div>
    </div>
  );
}
