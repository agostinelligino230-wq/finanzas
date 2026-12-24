import { useState } from "react";
import { Check, ChevronDown, RefreshCw, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { Card } from "./ui";
import { dayLabel, money, timeLabel } from "../lib/format";
import { originLabel, type Movement } from "../lib/movements";

// Movimientos que llegaron sin un aviso verificado del banco (mail sin firma, texto que no reconocimos…).
// No suman hasta que los confirmes; si no son tuyos o están mal, los borrás.
// cerrada: en Inicio arranca como un renglón y se abre al tocarla.
export function ReviewCard({ items, cerrada = false, onConfirm, onRemove, onReread, onOpen }: { cerrada?: boolean; items: Movement[]; onConfirm: (item: Movement) => void; onRemove: (item: Movement) => void; onReread: (item: Movement) => Promise<void>; onOpen?: (item: Movement) => void }) {
  const [open, setOpen] = useState(!cerrada);
  if (items.length === 0) return null;
  return (
    <Card className="!py-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 text-left">
        <ShieldAlert size={20} className="shrink-0 text-[var(--warning)]" />
        <span className="flex-1 font-semibold">{items.length === 1 ? "1 movimiento para revisar" : items.length + " movimientos para revisar"}</span>
        <ChevronDown size={18} className={"shrink-0 text-[var(--muted)] transition " + (open ? "rotate-180" : "")} />
      </button>
      {open && (
        <>
          <p className="text-sm text-[var(--muted)]">Llegaron sin un aviso verificado del banco. No suman hasta que los confirmes.</p>
          <div className="mt-2 divide-y divide-[var(--border)]">
            {items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
                <button type="button" onClick={() => onOpen?.(item)} className="min-w-[55%] flex-1 text-left">
                  <span className="block truncate text-sm font-medium">{item.description}</span>
                  <span className="block text-xs text-[var(--muted)]">{dayLabel(item.date)} · {timeLabel(item.createdAt)}{originLabel(item) && " · " + originLabel(item)}</span>
                </button>
                <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: item.type === "ingreso" ? "var(--income)" : undefined }}>{item.type === "ingreso" ? "+" : "−"}{money(item.amount)}</span>
                <span className="flex w-full items-center justify-end gap-1 sm:w-auto">
                <RereadButton item={item} onReread={onReread} />
                <button type="button" onClick={() => onConfirm(item)} className="flex h-11 flex-1 justify-center sm:flex-none shrink-0 items-center gap-1 rounded-full bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]" aria-label={"Confirmar " + item.description}><Check size={15} />Es mío</button>
                <button type="button" onClick={() => { if (window.confirm("¿Borrar «" + item.description + "»? Si no era tuyo, no suma en ningún lado.")) onRemove(item); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--expense-soft)] hover:text-[var(--expense)]" aria-label={"Borrar " + item.description}><Trash2 size={16} /></button>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

// Lo que vino de un mail se puede volver a leer con los lectores de hoy (corrige monto y descripción).
export function RereadButton({ item, onReread }: { item: Movement; onReread: (item: Movement) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  if (!item.fromMail) return null;
  const run = async () => { setBusy(true); await onReread(item); setBusy(false); };
  return (
    <button type="button" disabled={busy} onClick={run} title="Volver a leer el mail" aria-label={"Volver a leer el mail de " + item.description}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)] disabled:opacity-60">
      <RefreshCw size={16} className={busy ? "animate-spin" : undefined} />
    </button>
  );
}

// Detalle de dónde vino un movimiento automático, con el sello si está verificado.
export function Origin({ item }: { item: Movement }) {
  const label = originLabel(item);
  if (!label) return null;
  return <> · {item.trust === "verified" && <ShieldCheck size={12} className="inline -mt-0.5 text-[var(--income)]" aria-hidden />}{label}</>;
}
