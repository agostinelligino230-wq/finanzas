import { useState } from "react";
import { MontoInput, Sheet, sheetLabel } from "./ui";
import { diaCorto, money, parseAmount, todayISO } from "../lib/format";
import type { Movement, useMovements } from "../lib/movements";
import { COMPARTIDO, devolucionAMano, devolver, errorDeMonto, FRACCIONES, gastosDe, ingresosPara, montoDeParte, nombreDelGasto } from "../../shared/compartidos";
import { plenoDe } from "../../shared/movimientos";
import type { Respuesta } from "../../shared/preguntas";

const VISIBLES = 5; // Cuántos se ven sin abrir la lista.

// Qué movimiento es el otro lado de un gasto compartido. Desde el gasto se elige lo que entró (o se carga a mano); desde lo que entró, el gasto.
export default function CompartidoSheet({ item, data, onClose }: { item: Movement; data: ReturnType<typeof useMovements>; onClose: () => void }) {
  const gasto = item.type === "gasto";
  const lista = gasto ? ingresosPara(item, data.all) : gastosDe(item, data.all).map((entry) => entry.gasto);
  const [todos, setTodos] = useState(false);
  const [monto, setMonto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (accion: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await accion();
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };
  const elegir = (otro: Movement) => { const { cambios }: Respuesta = gasto ? devolver(otro, item) : devolver(item, otro); guardar(() => data.responder(cambios)); };
  const cargar = () => {
    const value = parseAmount(monto);
    const falla = errorDeMonto(item, value);
    if (falla) { setError(falla); return; }
    guardar(() => data.add(devolucionAMano(item, value, todayISO())));
  };

  return (
    <Sheet title={gasto ? COMPARTIDO.titulo : COMPARTIDO.tituloIngreso} onClose={onClose}>
      <p className="-mt-1 mb-4 text-[var(--muted)]">{gasto ? COMPARTIDO.detalle(item) : COMPARTIDO.detalleIngreso(item)}</p>
      {gasto && lista.length > 0 && <span className={sheetLabel}>{COMPARTIDO.yaEntro}</span>}
      {lista.length > 0 && (
        <ul className="space-y-2">
          {(todos ? lista : lista.slice(0, VISIBLES)).map((otro) => (
            <li key={otro.id}><button type="button" disabled={busy} onClick={() => elegir(otro)} className="toca flex min-h-[60px] w-full items-center gap-3 rounded-2xl border border-[var(--border)] px-4 py-2 text-left disabled:opacity-60">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{gasto ? otro.description : nombreDelGasto(otro)}</span><span className="block text-sm text-[var(--muted)]">{diaCorto(otro.date)}</span></span>
              <span className="shrink-0 font-semibold tabular-nums">{money(plenoDe(otro))}</span>
            </button></li>
          ))}
        </ul>
      )}
      {lista.length > VISIBLES && !todos && <button type="button" onClick={() => setTodos(true)} className="toca mt-1 min-h-11 w-full text-sm font-semibold text-[var(--primary-text)]">Ver más</button>}
      {!gasto && lista.length === 0 && <p className="text-sm text-[var(--muted)]">No encontré un gasto de estos días al que le entre ese monto.</p>}
      {gasto && (
        <div className={lista.length > 0 ? "mt-6" : ""}>
          <span className={sheetLabel}>{COMPARTIDO.aMano}</span>
          <MontoInput value={monto} onChange={(text) => { setMonto(text); setError(""); }} label="Cuánto te devolvieron" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {FRACCIONES.map(({ label, parte }) => <button key={label} type="button" onClick={() => { setMonto(montoDeParte(item, parte).toLocaleString("es-AR")); setError(""); }} className="toca min-h-11 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold">{label}</button>)}
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">{COMPARTIDO.aviso}</p>
          <button type="button" disabled={busy} onClick={cargar} className="toca mt-5 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : "Guardar"}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-[var(--expense)]">{error}</p>}
    </Sheet>
  );
}
