import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import Seccion, { TituloSeccion, VerMas } from "./Seccion";
import { Numero } from "./ui";
import { money, monthLabel, shiftMonth, shortMonth } from "../lib/format";
import { inCycle, type Cobro } from "../../shared/cobro";
import { sinMesesVacios } from "../../shared/comparar";
import { marcas, textoMarca } from "../../shared/escala";
import { quedoAfuera, sobranteDe } from "../../shared/reinicio";
import { totalesDe, type Movement } from "../lib/movements";

const MESES = 6;
const ALTO = 168;
const PIE = 34; // Donde va el nombre de cada mes.
const TOPE = 161; // Hasta dónde llega la barra más alta.

// Lo que entró y lo que salió en los últimos seis meses, o desde el mes en que empezó de cero. Tocando un mes se ven sus montos; el detalle completo está en Gráficos.
export default function MesAMes({ movements, month, cobro }: { movements: Movement[]; month: string; cobro: Cobro }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const data = useMemo(() => sinMesesVacios(Array.from({ length: MESES }, (_, index) => shiftMonth(month, index - MESES + 1)).filter((id) => id === month || !quedoAfuera(id, cobro)).map((id) => {
    const { income, expense, available } = totalesDe(movements.filter((item) => inCycle(item.date, id, cobro)));
    return { id, entro: income, salio: expense, quedo: available + sobranteDe(id, movements, cobro) }; // Lo que quedó ya viene sin lo ahorrado.
  }), (row) => row.entro + row.salio > 0), [movements, month, cobro]);
  const encontrado = data.findIndex((row) => row.id === elegido);
  const lugar = encontrado === -1 ? data.length - 1 : encontrado;
  const actual = data[lugar];
  // Con un solo mes no hay nada que comparar.
  if (!actual || data.filter((row) => row.entro + row.salio > 0).length < 2) return null;

  const max = Math.max(1, ...data.flatMap((row) => [row.entro, row.salio]));
  const eje = max >= 1_000_000 ? 38 : 50;
  const barra = (value: number, color: string, orden: number) => <span className="crece-y block w-[36%] max-w-3.5 rounded-t-[4px]" style={{ height: value > 0 ? Math.max(2, (value / max) * TOPE) : 0, background: color, "--orden": orden } as CSSProperties} />;
  return (
    <Seccion className="min-w-0">
      <TituloSeccion title="Mes a mes"><span className="text-[var(--muted)]">{monthLabel(actual.id).replace(/ de \d+$/, "")}</span></TituloSeccion>
      <dl className="mt-3.5 grid grid-cols-3 gap-3" aria-live="polite">
        {([["Ingresos", actual.entro, "var(--chart-income)"], ["Gastos", actual.salio, "var(--chart-expense)"], ["Te quedó", actual.quedo, null]] as const).map(([titulo, monto, color]) => (
          <div key={titulo} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-sm text-[var(--muted)]">{color && <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />}{titulo}</dt>
            <dd className={"truncate font-semibold tabular-nums " + (money(monto).length > 11 ? "max-[420px]:text-[13px]" : "")}><Numero value={monto} /></dd>
          </div>
        ))}
      </dl>
      <div className="relative mt-3.5" style={{ height: ALTO + PIE }}>
        <div className="absolute inset-y-0 right-0" style={{ left: eje }} aria-hidden>
          <span className="block h-full rounded-lg bg-[var(--surface-2)] transition-transform duration-[320ms] ease-[cubic-bezier(.2,.9,.25,1)]" style={{ width: 100 / data.length + "%", transform: `translateX(${lugar * 100}%)` }} />
        </div>
        <div className="absolute inset-x-0 top-0" style={{ height: ALTO }} aria-hidden>
          {[0, ...marcas(max)].map((valor) => <span key={valor} className="absolute inset-x-0 border-b border-[var(--border)] pb-px text-xs leading-4 tabular-nums text-[var(--muted)]" style={{ bottom: (valor / max) * TOPE }}>{textoMarca(valor, max)}</span>)}
        </div>
        <div className="absolute inset-y-0 right-0 flex" style={{ left: eje }}>
          {data.map((row, index) => (
            <button key={row.id} type="button" onClick={() => setElegido(row.id)} aria-pressed={index === lugar} aria-label={monthLabel(row.id) + ": ingresos " + money(row.entro) + ", gastos " + money(row.salio)} className="flex min-w-0 flex-1 flex-col items-stretch rounded-lg">
              <span className={"flex items-end justify-center gap-0.5 transition-opacity duration-300 " + (index === lugar ? "" : "opacity-[.42]")} style={{ height: ALTO }}>{barra(row.entro, "var(--chart-income)", index)}{barra(row.salio, "var(--chart-expense)", index + 1)}</span>
              <span className={"mt-[7px] text-center text-sm leading-5 " + (index === lugar ? "font-semibold" : "text-[var(--muted)]")}>{shortMonth(row.id)}</span>
            </button>
          ))}
        </div>
      </div>
      <Link to="/graficos" className={VerMas}>Ver todos los gráficos</Link>
    </Seccion>
  );
}
