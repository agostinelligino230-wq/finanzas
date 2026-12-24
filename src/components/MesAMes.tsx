import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "./ui";
import { money, monthLabel, shiftMonth, shortMonth } from "../lib/format";
import { inCycle, type Cobro } from "../../shared/cobro";
import { sinMesesVacios } from "../../shared/comparar";
import type { Movement } from "../lib/movements";

const MESES = 6;

// Lo que entró y lo que salió en los últimos seis meses. Tocando un mes se ven sus montos; el detalle completo está en Gráficos.
export default function MesAMes({ movements, month, cobro }: { movements: Movement[]; month: string; cobro: Cobro }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const data = useMemo(() => sinMesesVacios(Array.from({ length: MESES }, (_, index) => {
    const id = shiftMonth(month, index - MESES + 1);
    const items = movements.filter((item) => inCycle(item.date, id, cobro));
    const suma = (type: Movement["type"]) => items.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);
    return { id, entro: suma("ingreso"), salio: suma("gasto") };
  }), (row) => row.entro + row.salio > 0), [movements, month, cobro]);
  const max = Math.max(1, ...data.flatMap((row) => [row.entro, row.salio]));
  // Con un solo mes no hay nada que comparar.
  if (data.filter((row) => row.entro + row.salio > 0).length < 2) return null;
  const actual = data.find((row) => row.id === elegido) ?? data[data.length - 1];
  const barra = (value: number, color: string, orden: number) => <span className="crece-y block w-[34%] max-w-4 rounded-t-[4px]" style={{ height: value > 0 ? Math.max(2, (value / max) * 100) + "%" : 0, background: `linear-gradient(to top, color-mix(in srgb, ${color} 62%, transparent), ${color})`, animationDelay: orden * 45 + "ms" }} />;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">Mes a mes</h2>
        <Link to="/graficos" className="-my-2 inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold text-[var(--primary-text)]">Gráficos<ChevronRight size={16} /></Link>
      </div>
      <div className="mt-2 flex h-32 gap-1 border-b border-[var(--border)]">
        {data.map((row, index) => (
          <button key={row.id} type="button" onClick={() => setElegido(row.id)} aria-pressed={row.id === actual.id} aria-label={monthLabel(row.id) + ": entró " + money(row.entro) + ", salió " + money(row.salio)}
            className={"flex min-w-0 flex-1 items-end justify-center gap-0.5 rounded-t-xl px-0.5 pt-2 transition-colors " + (row.id === actual.id ? "bg-[var(--surface-2)]" : "")}>
            {barra(row.entro, "var(--chart-income)", index)}{barra(row.salio, "var(--chart-expense)", index + 1)}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1" aria-hidden>{data.map((row) => <span key={row.id} className={"min-w-0 flex-1 text-center text-xs " + (row.id === actual.id ? "font-bold" : "text-[var(--muted)]")}>{shortMonth(row.id)}</span>)}</div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        {[["Entró", actual.entro, "var(--chart-income)"], ["Salió", actual.salio, "var(--chart-expense)"]].map(([titulo, monto, color]) => (
          <p key={titulo} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: String(color) }} /><span className="text-[var(--muted)]">{titulo}</span><strong className="truncate tabular-nums">{money(Number(monto))}</strong></p>
        ))}
      </div>
    </Card>
  );
}
