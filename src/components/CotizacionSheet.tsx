import { useState } from "react";
import { Link } from "react-router-dom";
import { CreditoReferencia } from "./Comparador";
import { Sheet, sheetField } from "./ui";
import { useCambioSugerido } from "../lib/cambio";
import { diaCorto, money, parseAmount } from "../lib/format";
import type { Movement } from "../lib/movements";
import { corregirCambio, ingresosEnOtraMoneda, type EnOtraMoneda } from "../../shared/cambio";
import { cambioEnPesos, cambioParaEditar, monedaDe, montoEn } from "../../shared/monedas";
import type { CambioDeMovimiento } from "../../shared/preguntas";

// A cuánto se tomó cada ingreso en otra moneda. Si te lo cambiaron a otro valor, se corrige acá y el total queda exacto.
export default function CotizacionSheet({ items, onCorregir, onClose }: { items: Movement[]; onCorregir: (cambios: CambioDeMovimiento[]) => Promise<boolean>; onClose: () => void }) {
  const grupos = ingresosEnOtraMoneda(items);
  return (
    <Sheet title="A cuánto se tomó" onClose={onClose}>
      <div className="space-y-7">{grupos.map((grupo) => <Grupo key={grupo.moneda} grupo={grupo} onCorregir={onCorregir} onClose={onClose} />)}</div>
    </Sheet>
  );
}

function Grupo({ grupo, onCorregir, onClose }: { grupo: EnOtraMoneda; onCorregir: (cambios: CambioDeMovimiento[]) => Promise<boolean>; onClose: () => void }) {
  const { moneda, original, pesos, items } = grupo;
  const { una } = monedaDe(moneda)!;
  const { cambio } = useCambioSugerido(moneda);
  const [editando, setEditando] = useState<string | null>(null);
  return (
    <section>
      <p className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">{montoEn(original, moneda)} <span className="text-[var(--muted)]">≈</span> {money(pesos)}</p>
      {cambio && <p className="mt-1 text-sm text-[var(--muted)]">Hoy {una} = {cambioEnPesos(cambio.compra)}, {cambio.referencia ? <CreditoReferencia /> : cambio.fuente}. Con ese cambio serían {money(Math.round(original * cambio.compra))}.</p>}
      <ul className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {items.map((item) => (
          <li key={item.id} className="py-2.5">
            <div className="flex min-h-11 items-center gap-3">
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.description || "Ingreso"}</span><span className="block text-sm text-[var(--muted)]">{diaCorto(item.date)} · {montoEn(item.original ?? 0, moneda)} a <strong className="tabular-nums text-[var(--text)]">{cambioEnPesos(item.rate ?? 0)}</strong></span></span>
              {editando !== item.id && <button type="button" onClick={() => setEditando(item.id)} aria-label={"Corregir a cuánto se tomó " + (item.description || "este ingreso")} className="toca -my-1.5 flex min-h-11 shrink-0 items-center"><span className="flex h-8 items-center rounded-lg bg-[var(--primary-soft)] px-3 text-[13px] font-semibold text-[var(--primary-text)]">Corregir</span></button>}
            </div>
            {editando === item.id && <Corregir item={item} una={una} onGuardar={async (rate) => { const ok = await onCorregir([corregirCambio(item, rate)]); if (ok) setEditando(null); return ok; }} onCancelar={() => setEditando(null)} />}
          </li>
        ))}
      </ul>
      <Link to={"/cambiar?moneda=" + moneda + "&monto=" + original} onClick={onClose} className="toca mt-4 flex min-h-12 items-center justify-center rounded-xl bg-[var(--primary-soft)] px-4 font-semibold text-[var(--primary-text)]">Ver dónde conviene cambiar</Link>
    </section>
  );
}

function Corregir({ item, una, onGuardar, onCancelar }: { item: Movement; una: string; onGuardar: (rate: number) => Promise<boolean>; onCancelar: () => void }) {
  const [texto, setTexto] = useState(cambioParaEditar(item.rate ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rate = parseAmount(texto);
  const guardar = async () => {
    if (!(rate > 0)) { setError("Escribí a cuántos pesos te lo cambiaron."); return; }
    setBusy(true);
    const ok = await onGuardar(rate);
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Probá de nuevo.");
  };
  return (
    <div className="mb-1 mt-2">
      <label className="flex items-center gap-2"><span className="shrink-0 text-sm text-[var(--muted)]">{una} =</span><input autoFocus value={texto} onChange={(event) => { setTexto(event.target.value.replace(/[^\d.,]/g, "")); setError(""); }} inputMode="decimal" aria-label="A cuántos pesos" className={sheetField + " text-lg font-semibold tabular-nums"} /></label>
      {rate > 0 && <p className="mt-2 text-sm text-[var(--muted)]">Este ingreso queda en <strong className="tabular-nums text-[var(--text)]">{money(Math.round((item.original ?? 0) * rate))}</strong>.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-[var(--expense)]">{error}</p>}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onCancelar} className="toca min-h-12 rounded-xl border border-[var(--border)] font-semibold">Cancelar</button>
        <button type="button" disabled={busy} onClick={guardar} className="toca min-h-12 rounded-xl bg-[var(--accent)] font-semibold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </div>
  );
}
