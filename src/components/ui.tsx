import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Tag, X } from "lucide-react";
import { ICONS, type Category } from "../lib/categories";
import { conPuntos, money, monthLabel, shiftMonth } from "../lib/format";
import { useContador } from "../lib/movimiento";

export function CategoryIcon({ category, size = 40 }: { category: Pick<Category, "icon" | "color">; size?: number }) {
  const Icon = ICONS[category.icon] ?? Tag;
  return (
    <span className="tinte flex shrink-0 items-center justify-center" style={{ "--c": category.color, width: size, height: size, borderRadius: size * 0.32 } as CSSProperties}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.1} />
    </span>
  );
}

// La categoría en palabras, con su color de fondo.
export const Etiqueta = ({ category }: { category: Pick<Category, "name" | "color"> }) => (
  <span className="tinte inline-block max-w-28 truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ "--c": category.color } as CSSProperties}>{category.name}</span>
);

// Un monto que llega contando. A los lectores de pantalla les llega directo el valor.
export function Numero({ value, className, style }: { value: number; className?: string; style?: CSSProperties }) {
  const shown = useContador(value);
  return <><span aria-hidden className={className} style={style}>{money(shown)}</span><span className="sr-only">{money(value)}</span></>;
}

// El cuadro principal de cada pantalla, con las ondas atrás.
export function Hero({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={"hero p-5 sm:p-6 " + className}><Ondas />{children}</section>;
}

function Ondas() {
  return (
    <div className="ondas" aria-hidden>
      <svg viewBox="0 0 800 200" preserveAspectRatio="none"><path d="M0 120C100 40 100 40 200 120S300 200 400 120 500 40 600 120 700 200 800 120V200H0z" fill="#2fdc9c" fillOpacity=".2" /></svg>
      <svg viewBox="0 0 800 200" preserveAspectRatio="none"><path d="M0 150C100 90 100 90 200 150S300 210 400 150 500 90 600 150 700 210 800 150V200H0z" fill="#8b6cf5" fillOpacity=".34" /></svg>
    </div>
  );
}

// Un porcentaje en anillo, del verde al morado.
export function Anillo({ parte, size = 72, children }: { parte: number; size?: number; children?: ReactNode }) {
  const [largo, setLargo] = useState(0);
  const valor = Math.max(0, Math.min(100, parte));
  useEffect(() => { const id = setTimeout(() => setLargo(valor), 60); return () => clearTimeout(id); }, [valor]);
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs><linearGradient id="anillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7a5cf0" /><stop offset="1" stopColor="#2fdc9c" /></linearGradient></defs>
        <circle cx="36" cy="36" r="30" fill="none" stroke="var(--surface-2)" strokeWidth="8" />
        {valor > 0 && <circle cx="36" cy="36" r="30" fill="none" stroke="url(#anillo)" strokeWidth="8" strokeLinecap="round" pathLength={100} strokeDasharray={largo + " 100"} style={{ transition: "stroke-dasharray .9s cubic-bezier(.2, .8, .2, 1)" }} />}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

// detail: debajo del mes, por ejemplo «del 5/10 al 4/11» cuando el mes va de un cobro al siguiente.
export function MonthPicker({ month, onChange, detail }: { month: string; onChange: (month: string) => void; detail?: string }) {
  const button = "flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)]";
  return (
    <div className="flex items-center justify-between gap-2 tarjeta rounded-2xl p-1.5">
      <button type="button" className={button} onClick={() => onChange(shiftMonth(month, -1))} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
      <span className="text-center"><span className="block text-base font-semibold">{monthLabel(month)}</span>{detail && <span className="block text-xs text-[var(--muted)]">{detail}</span>}</span>
      <button type="button" className={button} onClick={() => onChange(shiftMonth(month, 1))} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
    </div>
  );
}

// suave: para adentro de una tarjeta.
export function Tabs<T extends string>({ value, onChange, options, suave = false }: { value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; suave?: boolean }) {
  return (
    <div className={"flex rounded-2xl p-1 " + (suave ? "bg-[var(--surface-2)]" : "tarjeta")}>
      {options.map((option) => (
        <button key={option.value} type="button" onClick={() => onChange(option.value)} aria-pressed={value === option.value} className={"toca min-h-10 flex-1 rounded-xl text-sm font-semibold transition " + (value === option.value ? "bg-[var(--primary)] text-white shadow-sm" : "text-[var(--muted)] hover:text-[var(--text)]")}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={"tarjeta rounded-3xl p-4 sm:p-5 " + className}>{children}</div>;
}

// Una sección que arranca cerrada: a la vista queda solo lo importante y el resto está a un toque.
export function Desplegable({ icon, title, detail, abierto = false, children }: { icon?: ReactNode; title: ReactNode; detail?: ReactNode; abierto?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(abierto);
  return (
    <Card className="!py-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 text-left">
        {icon}
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{detail && <span className="block text-sm text-[var(--muted)]">{detail}</span>}</span>
        <ChevronDown size={18} className={"shrink-0 text-[var(--muted)] transition " + (open ? "rotate-180" : "")} />
      </button>
      {open && <div className="aparecen mb-3 mt-1">{children}</div>}
    </Card>
  );
}

export function Barra({ parte, color }: { parte: number; color: string }) {
  return <span className="block h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="crece-x block h-full rounded-full transition-all" style={{ width: Math.max(0, Math.min(100, parte)) + "%", backgroundColor: color }} /></span>;
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return <p role="alert" className="rounded-2xl bg-[var(--expense-soft)] px-4 py-3 text-sm text-[var(--expense)]">{message}</p>;
}

export function StackedBar({ parts }: { parts: { key: string; value: number; color: string }[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
      {total > 0 && parts.map((part) => <span key={part.key} style={{ width: (part.value / total) * 100 + "%", backgroundColor: part.color }} />)}
    </div>
  );
}

export const sheetField = "h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-base outline-none focus:border-[var(--primary)]";
export const sheetLabel = "mb-2 block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]";

// Un monto en pesos: pone los puntos mientras se escribe.
export function MontoInput({ value, onChange, label, autoFocus }: { value: string; onChange: (value: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-semibold text-[var(--muted)]">$</span>
      <input autoFocus={autoFocus} value={value} onChange={(event) => onChange(conPuntos(event.target.value))} inputMode="numeric" placeholder="0" aria-label={label} className={sheetField + " pl-9 text-lg font-semibold tabular-nums"} />
    </span>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const cerrar = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onClose]);
  return (
    <div className="hoja-fondo fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()} className="hoja max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 pb-[calc(2rem+env(safe-area-inset-bottom))] text-[var(--text)] shadow-2xl sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Cerrar"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
