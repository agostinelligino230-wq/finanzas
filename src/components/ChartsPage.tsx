import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthGate";
import { Card, ErrorBox, Tabs } from "./ui";
import Dona, { type Reparto } from "./Dona";
import { useCategories } from "../lib/categories";
import { compactMoney, monthLabel, money, shiftMonth, shortMonth } from "../lib/format";
import { currentCycle, inCycle } from "../../shared/cobro";
import { sinMesesVacios } from "../../shared/comparar";
import { useMovements } from "../lib/movements";

type Range = "6" | "12";
const SERIES = [
  { key: "income", label: "Ingresos", color: "var(--chart-income)" },
  { key: "expense", label: "Gastos", color: "var(--chart-expense)" },
  { key: "saving", label: "Ahorro", color: "var(--chart-saving)" },
] as const;
type SeriesKey = (typeof SERIES)[number]["key"];

const H = 240;
const PAD = { top: 16, right: 8, bottom: 28, left: 48 };

function barPath(x: number, y: number, width: number, height: number) {
  if (height <= 0) return "";
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

export default function ChartsPage() {
  const { user, cobro } = useAuth();
  const { movements, error } = useMovements(user.id);
  const { categories } = useCategories(user.id);
  const [range, setRange] = useState<Range>("6");
  const [selected, setSelected] = useState(() => currentCycle(cobro));
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(360);
  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const months = useMemo(() => {
    const count = Number(range);
    const last = currentCycle(cobro);
    return Array.from({ length: count }, (_, index) => shiftMonth(last, index - count + 1));
  }, [range, cobro]);

  const data = useMemo(() => sinMesesVacios(months.map((month) => {
    const items = movements.filter((item) => inCycle(item.date, month, cobro));
    const income = items.filter((item) => item.type === "ingreso").reduce((sum, item) => sum + item.amount, 0);
    const expense = items.filter((item) => item.type === "gasto").reduce((sum, item) => sum + item.amount, 0);
    const saving = items.filter((item) => item.type === "gasto" && item.category === "ahorro").reduce((sum, item) => sum + item.amount, 0);
    return { month, income, expense, saving, result: income - expense };
  }), (row) => row.income + row.expense > 0), [months, movements, cobro]);

  const accumulated = movements.reduce((sum, item) => sum + (item.type === "ingreso" ? item.amount : -item.amount), 0);
  const max = Math.max(1, ...data.flatMap((row) => [row.income, row.expense, row.saving]));
  const niceMax = (() => { const step = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / step) * step; })();
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const groupW = plotW / data.length;
  const barW = Math.max(4, Math.min(18, (groupW - 12) / 3 - 2));
  const y = (value: number) => PAD.top + plotH - (value / niceMax) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ratio * niceMax);

  const current = data.find((row) => row.month === selected) ?? data[data.length - 1];
  const reparto = useMemo<Reparto[]>(() => data.map(({ month }) => {
    const gastos = new Map<string, number>();
    movements.filter((item) => item.type === "gasto" && inCycle(item.date, month, cobro)).forEach((item) => gastos.set(item.category, (gastos.get(item.category) ?? 0) + item.amount));
    return { month, gastos };
  }), [data, movements, cobro]);

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <ErrorBox message={error} />
      <Tabs value={range} onChange={setRange} options={[{ value: "6", label: "6 meses" }, { value: "12", label: "12 meses" }]} />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Mes a mes</h2>
          <div className="flex flex-wrap gap-3 text-sm text-[var(--muted)]">
            {SERIES.map((serie) => <span key={serie.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: serie.color }} />{serie.label}</span>)}
          </div>
        </div>
        <div ref={boxRef} className="relative mt-3">
          <svg key={range} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Ingresos, gastos y ahorro por mes">
            <defs>{SERIES.map((serie) => <linearGradient key={serie.key} id={"barra-" + serie.key} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={serie.color} /><stop offset="1" stopColor={serie.color} stopOpacity=".6" /></linearGradient>)}</defs>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeWidth="1" />
                <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{compactMoney(tick)}</text>
              </g>
            ))}
            {data.map((row, index) => {
              const x0 = PAD.left + index * groupW;
              const start = x0 + (groupW - (barW * 3 + 4)) / 2;
              const active = row.month === current.month;
              return (
                <g key={row.month} onMouseEnter={() => setSelected(row.month)} onClick={() => setSelected(row.month)} style={{ cursor: "pointer" }}>
                  {active && <rect x={x0 + 2} y={PAD.top} width={groupW - 4} height={plotH} rx="8" fill="var(--surface-2)" />}
                  {SERIES.map((serie, serieIndex) => { const value = row[serie.key as SeriesKey]; return <path key={serie.key} d={barPath(start + serieIndex * (barW + 2), y(value), barW, PAD.top + plotH - y(value))} fill={"url(#barra-" + serie.key + ")"} className="barra-svg" style={{ animationDelay: index * 45 + serieIndex * 40 + "ms" }} />; })}
                  <text x={x0 + groupW / 2} y={H - 8} textAnchor="middle" fontSize="12" fontWeight={active ? 700 : 400} fill={active ? "var(--text)" : "var(--muted)"}>{shortMonth(row.month)}</text>
                  <rect x={x0} y={PAD.top} width={groupW} height={plotH + PAD.bottom} fill="transparent" />
                </g>
              );
            })}
          </svg>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--surface-2)] p-3 text-sm sm:grid-cols-4">
          <p className="col-span-2 font-semibold sm:col-span-4">{monthLabel(current.month)}</p>
          <p><span className="block text-[var(--muted)]">Ingresos</span><strong className="tabular-nums">{money(current.income)}</strong></p>
          <p><span className="block text-[var(--muted)]">Gastos</span><strong className="tabular-nums">{money(current.expense)}</strong></p>
          <p><span className="block text-[var(--muted)]">Ahorro</span><strong className="tabular-nums">{money(current.saving)}</strong></p>
          <p><span className="block text-[var(--muted)]">Te quedó</span><strong className="tabular-nums" style={{ color: current.result < 0 ? "var(--expense)" : "var(--income)" }}>{money(current.result)}</strong></p>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Tocá un mes en el gráfico para ver el detalle. Saldo acumulado de todos los meses: <strong className="tabular-nums text-[var(--text)]">{money(accumulated)}</strong></p>
      </Card>

      <Dona meses={reparto} month={current.month} onMonth={setSelected} categories={categories} />
    </div>
  );
}
