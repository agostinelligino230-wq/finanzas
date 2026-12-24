import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CategoryIcon, Numero } from "./ui";
import { findCategory, type Category } from "../lib/categories";
import { money, monthLabel, shortMonth } from "../lib/format";
import { MAX_ARCOS, arcos } from "../../shared/anillo";

const R = 84;
const GROSOR = 20;
const VUELTA = 2 * Math.PI * R;
const OTRAS: Pick<Category, "id" | "name" | "icon" | "color"> = { id: "_otras", name: "Otras", icon: "Tag", color: "#607D8B" };

export type Reparto = { month: string; gastos: Map<string, number> };

// En qué se fue la plata: un anillo con las puntas redondas. Al cambiar de mes (flechas o deslizando) cada categoría se estira o se achica.
// Tocando una categoría se destaca y el centro muestra lo suyo.
export default function Dona({ meses, month, onMonth, categories }: { meses: Reparto[]; month: string; onMonth: (month: string) => void; categories: Category[] }) {
  const [elegida, setElegida] = useState<string | null>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const indice = Math.max(0, meses.findIndex((item) => item.month === month));
  const gastos = meses[indice].gastos;
  const filas = useMemo(() => [...gastos.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ category: findCategory(categories, "gasto", id), value })), [gastos, categories]);
  const total = filas.reduce((sum, row) => sum + row.value, 0);
  // Las más grandes tienen su arco; el resto va junto. El orden es el mismo todos los meses, para que nada salte de lugar.
  const conArco = useMemo(() => new Set(filas.slice(0, filas.length > MAX_ARCOS + 1 ? MAX_ARCOS : filas.length).map((row) => row.category.id)), [filas]);
  const todas = useMemo(() => [...new Set(meses.flatMap((item) => [...item.gastos.keys()]))].sort(), [meses]);
  const segmentos = arcos([...todas.map((id) => ({ id, value: conArco.has(id) ? gastos.get(id) ?? 0 : 0 })), { id: OTRAS.id, value: filas.filter((row) => !conArco.has(row.category.id)).reduce((sum, row) => sum + row.value, 0) }], VUELTA, GROSOR);
  const arcoDe = (id: string) => (conArco.has(id) ? id : OTRAS.id);
  const activa = filas.find((row) => row.category.id === elegida) ?? null;

  const mover = (paso: number) => { const next = meses[indice + paso]; if (next) { setElegida(null); onMonth(next.month); } };
  const soltar = (event: PointerEvent) => {
    const from = inicio.current;
    inicio.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(event.clientY - from.y)) mover(dx < 0 ? 1 : -1);
  };
  const flecha = "toca flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] disabled:opacity-25";

  return (
    <Card>
      <h2 className="text-lg font-bold">En qué se fue</h2>
      <div className="mt-1 flex items-center justify-between">
        <button type="button" className={flecha} disabled={indice === 0} onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
        <div className="flex items-baseline gap-3 whitespace-nowrap" aria-live="polite">
          <span aria-hidden className="w-10 text-right text-sm text-[var(--muted)] opacity-60">{indice > 0 && shortMonth(meses[indice - 1].month)}</span>
          <strong>{monthLabel(meses[indice].month).replace(" de ", " ")}</strong>
          <span aria-hidden className="w-10 text-sm text-[var(--muted)] opacity-60">{indice < meses.length - 1 && shortMonth(meses[indice + 1].month)}</span>
        </div>
        <button type="button" className={flecha} disabled={indice === meses.length - 1} onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
      </div>

      <div className="relative mx-auto mt-2 h-[228px] w-[228px] touch-pan-y select-none" onPointerDown={(event) => { inicio.current = { x: event.clientX, y: event.clientY }; }} onPointerUp={soltar} onPointerCancel={() => { inicio.current = null; }}>
        <svg viewBox="0 0 210 210" className="dona h-full w-full -rotate-90" role="img" aria-label={"Gastos por categoría en " + monthLabel(meses[indice].month).toLowerCase() + ". Total " + money(total)}>
          <circle cx="105" cy="105" r={R} fill="none" stroke="var(--surface-2)" strokeWidth={GROSOR} />
          {segmentos.map((arco) => (
            <circle key={arco.id} cx="105" cy="105" r={R} fill="none" strokeWidth={GROSOR} strokeLinecap="round" onClick={() => setElegida(arco.id === OTRAS.id || arco.id === elegida ? null : arco.id)}
              strokeDasharray={arco.largo + " " + VUELTA} strokeDashoffset={-arco.desde}
              style={{ "--c": arco.id === OTRAS.id ? OTRAS.color : findCategory(categories, "gasto", arco.id).color, opacity: !arco.visible ? 0 : elegida && arcoDe(elegida) !== arco.id ? 0.25 : 1, pointerEvents: arco.visible ? "stroke" : "none" } as CSSProperties} />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-14 text-center">
          <span className="max-w-full truncate text-xs text-[var(--muted)]">{activa ? activa.category.name : "Total"}</span>
          <strong className="text-[22px] leading-7 tracking-tight"><Numero value={activa ? activa.value : total} /></strong>
          {activa && <span className="text-xs text-[var(--muted)]">{Math.round((activa.value / total) * 100)} %</span>}
        </div>
      </div>

      {filas.length === 0 ? <p className="mt-3 text-center text-sm text-[var(--muted)]">No hay gastos cargados ese mes.</p> : (
        <div key={month} className="aparecen mt-4 grid gap-x-4 sm:grid-cols-2">
          {filas.map((row) => (
            <button key={row.category.id} type="button" onClick={() => setElegida(elegida === row.category.id ? null : row.category.id)} aria-pressed={elegida === row.category.id}
              className={"flex min-h-[52px] items-center gap-3 rounded-2xl px-2 text-left transition-colors " + (elegida === row.category.id ? "bg-[var(--surface-2)]" : "")}>
              <CategoryIcon category={row.category} size={34} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{row.category.name}</span><span className="block text-xs tabular-nums text-[var(--muted)]">{Math.round((row.value / total) * 100)} %</span></span>
              <strong className="shrink-0 text-sm tabular-nums">{money(row.value)}</strong>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}
