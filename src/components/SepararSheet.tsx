import { useState } from "react";
import { ProviderIcon } from "./sheets";
import { SelectorDeMoneda } from "./Comparador";
import { Sheet, Tabs, sheetField, sheetLabel } from "./ui";
import { Wallet } from "lucide-react";
import { useCambioSugerido } from "../lib/cambio";
import { daysAgoISO, money, parseAmount, todayISO } from "../lib/format";
import type { Currency, Movement, NewMovement } from "../lib/movements";
import { findProvider, PROVIDERS } from "../lib/providers";
import { cambioEnPesos, monedaDe, montoEn } from "../../shared/monedas";
import { cambioDelIngreso, cuentasParaSeparar, EFECTIVO, montoParaEditar, nombreDeCuenta, separados, separarPara, type Cuenta, type Separado } from "../../shared/saldos";

export function LogoDeCuenta({ id, size = 42 }: { id: string; size?: number }) {
  const provider = findProvider(id);
  return provider ? <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={size} />
    : <span className="flex shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-2)] text-[var(--income)]" style={{ width: size, height: size }}><Wallet size={Math.round(size * 0.5)} /></span>;
}

const CERCA = 5; // Cuántas cuentas se ofrecen sin abrir la lista.
const SIMBOLO = (currency: Currency) => monedaDe(currency)?.simbolo ?? "$";
type Desde = { provider?: string | null; currency?: Currency };

// Separar plata para ahorrar, o volver a usarla. Sigue en la misma cuenta: lo único que cambia es que no figura en lo que queda (shared/saldos.ts).
// desde: el ingreso del que se separa, si se llegó desde su detalle.
export default function SepararSheet({ movements, cuentas, desde, volver = false, onSave, onClose }: { movements: Movement[]; cuentas: Cuenta[]; desde?: Desde; volver?: boolean; onSave: (input: NewMovement) => Promise<boolean>; onClose: () => void }) {
  const hay = separados(movements);
  const [modo, setModo] = useState<"separar" | "volver">(volver && hay.length > 0 ? "volver" : "separar");
  return (
    <Sheet title={modo === "separar" ? "Separar para ahorrar" : "Volver a usar"} onClose={onClose}>
      {hay.length > 0 && <div className="mb-5"><Tabs suave value={modo} onChange={setModo} options={[{ value: "separar", label: "Separar" }, { value: "volver", label: "Volver a usar" }]} /></div>}
      {modo === "separar" ? <Separar movements={movements} cuentas={cuentas} desde={desde} onSave={onSave} onClose={onClose} /> : <Volver hay={hay} onSave={onSave} onClose={onClose} />}
    </Sheet>
  );
}

function CampoMonto({ value, onChange, currency }: { value: string; onChange: (value: string) => void; currency: Currency }) {
  return <span className="relative block"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-[var(--muted)]">{SIMBOLO(currency)}</span><input autoFocus value={value} onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" placeholder="0" aria-label="Cuánto" className={sheetField + " text-lg font-semibold tabular-nums " + (currency === "ARS" ? "!pl-9" : "!pl-[68px]")} /></span>;
}

const boton = "toca mt-5 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60";

function Separar({ movements, cuentas, desde, onSave, onClose }: { movements: Movement[]; cuentas: Cuenta[]; desde?: Desde; onSave: (input: NewMovement) => Promise<boolean>; onClose: () => void }) {
  const conocidas = cuentasParaSeparar(movements, cuentas, daysAgoISO(60));
  const [provider, setProvider] = useState(desde?.provider || conocidas[0]);
  // La moneda en la que cobra en esa cuenta.
  const suya = (id: string): Currency => movements.filter((item) => item.type === "ingreso" && item.source === id).sort((a, b) => b.date.localeCompare(a.date))[0]?.currency ?? "ARS";
  const [currency, setCurrency] = useState<Currency>(desde?.currency ?? suya(provider));
  const [monto, setMonto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { cambio, listo } = useCambioSugerido(currency);
  const delIngreso = currency === "ARS" ? null : cambioDelIngreso(movements, currency, provider) ?? cambioDelIngreso(movements, currency);
  const rate = currency === "ARS" ? null : delIngreso ?? cambio?.compra ?? null;
  const value = parseAmount(monto);
  const cerca = [...new Set([provider, ...conocidas.filter((id) => id !== EFECTIVO).slice(0, CERCA - 1), EFECTIVO])];
  const otras = PROVIDERS.filter((entry) => (entry.kind === "billetera" || entry.kind === "banco") && !cerca.includes(entry.id));
  const elegir = (id: string) => { setProvider(id); if (!monto) setCurrency(suya(id)); };

  const guardar = async () => {
    if (!(value > 0)) { setError("Escribí cuánto separás."); return; }
    if (currency !== "ARS" && rate === null) { setError(listo ? "No pude traer la cotización. Probá en un rato." : "Esperá un segundo: estoy buscando la cotización."); return; }
    setBusy(true);
    const ok = await onSave(separarPara({ provider, currency, monto: value, rate, date: todayISO() }));
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };

  return (
    <>
      <p className="-mt-1 mb-4 text-[var(--muted)]">La plata sigue en tu cuenta, pero no figura en lo que te queda para gastar.</p>
      <span className={sheetLabel}>Cuánto</span>
      <div className="grid grid-cols-2 gap-2.5"><CampoMonto value={monto} onChange={(text) => { setMonto(text); setError(""); }} currency={currency} /><SelectorDeMoneda conPesos value={currency} onChange={setCurrency} className="h-12 w-full !rounded-2xl" /></div>
      {rate !== null && value > 0 && <p className="mt-2 text-sm text-[var(--muted)]">Son <strong className="tabular-nums text-[var(--text)]">{money(Math.round(value * rate))}</strong>, a {cambioEnPesos(rate)}: {delIngreso !== null ? "lo mismo que se tomó tu ingreso." : "el cambio de hoy."}</p>}
      <span className={sheetLabel + " mt-5"}>Dónde está</span>
      <div className="flex flex-wrap gap-2">
        {cerca.map((id) => <button key={id} type="button" aria-pressed={provider === id} onClick={() => elegir(id)} className={"toca flex min-h-11 items-center gap-2 rounded-xl border py-1 pl-1.5 pr-3 text-sm font-semibold " + (provider === id ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)]")}><LogoDeCuenta id={id} size={30} />{nombreDeCuenta(id)}</button>)}
        <select value="" onChange={(event) => elegir(event.target.value)} aria-label="Otra cuenta" className="min-h-11 w-28 rounded-xl border border-[var(--border)] bg-transparent px-3 text-base font-semibold text-[var(--muted)] outline-none"><option value="" disabled>Otra…</option>{otras.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-[var(--expense)]">{error}</p>}
      <button type="button" disabled={busy} onClick={guardar} className={boton}>{busy ? "Guardando…" : "Separar"}</button>
    </>
  );
}

function Volver({ hay, onSave, onClose }: { hay: Separado[]; onSave: (input: NewMovement) => Promise<boolean>; onClose: () => void }) {
  const [cual, setCual] = useState(0);
  const elegido = hay[cual] ?? hay[0];
  const [monto, setMonto] = useState(montoParaEditar(elegido.monto));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = parseAmount(monto);
  const guardar = async () => {
    if (!(value > 0)) { setError("Escribí cuánto vas a usar."); return; }
    if (value > elegido.monto) { setError("Ahí tenés separados " + montoEn(elegido.monto, elegido.currency) + "."); return; }
    setBusy(true);
    const ok = await onSave(separarPara({ provider: elegido.provider, currency: elegido.currency, monto: value, rate: elegido.currency === "ARS" ? null : elegido.pesos / elegido.monto, date: todayISO(), volver: true }));
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };
  return (
    <>
      <p className="-mt-1 mb-3 text-[var(--muted)]">Vuelve a figurar en lo que te queda para gastar.</p>
      <ul className="mb-5 space-y-2">
        {hay.map((entry, index) => (
          <li key={entry.provider + entry.currency}><button type="button" aria-pressed={entry === elegido} onClick={() => { setCual(index); setMonto(montoParaEditar(entry.monto)); setError(""); }} className={"toca flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-3 text-left " + (entry === elegido ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)]")}><LogoDeCuenta id={entry.provider} size={36} /><span className="min-w-0 flex-1 truncate font-semibold">{nombreDeCuenta(entry.provider)}</span><span className="text-right font-semibold tabular-nums">{montoEn(entry.monto, entry.currency)}{entry.currency !== "ARS" && <span className="block text-sm font-normal text-[var(--muted)]">≈ {money(entry.pesos)}</span>}</span></button></li>
        ))}
      </ul>
      <span className={sheetLabel}>Cuánto vas a usar</span>
      <CampoMonto value={monto} onChange={(text) => { setMonto(text); setError(""); }} currency={elegido.currency} />
      {error && <p role="alert" className="mt-4 text-sm text-[var(--expense)]">{error}</p>}
      <button type="button" disabled={busy} onClick={guardar} className={boton}>{busy ? "Guardando…" : "Volver a usar"}</button>
    </>
  );
}
