import { useState, type CSSProperties } from "react";
import type { Category } from "../lib/categories";
import type { MovementType } from "../lib/movements";
import { money } from "../lib/format";
import Seccion, { TituloSeccion, VerMas } from "./Seccion";
import { Tabs } from "./ui";

const A_LA_VISTA = 6;

// En qué se fue (o de dónde vino) la plata del mes: una barra por categoría, de la más grande a la más chica. Tocando una se ven sus movimientos.
export default function CategoriasDelMes({ grupos, tab, onTab, onOpen, mes }: { grupos: { category: Category; total: number }[]; tab: MovementType; onTab: (tab: MovementType) => void; onOpen: (id: string) => void; mes: string }) {
  const [todas, setTodas] = useState(false);
  const mayor = Math.max(1, ...grupos.map((grupo) => grupo.total));
  const visibles = todas ? grupos : grupos.slice(0, A_LA_VISTA);
  return (
    <Seccion className="min-w-0">
      <TituloSeccion title="Categorías"><span className="text-sm text-[var(--muted)]">{tab === "gasto" ? "Gastos" : "Ingresos"} de {mes}</span></TituloSeccion>
      <div className="mt-2.5"><Tabs suave value={tab} onChange={onTab} options={[{ value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }]} /></div>
      {grupos.length === 0 ? <p className="py-8 text-center text-sm text-[var(--muted)]">{tab === "gasto" ? "Todavía no hay gastos este mes." : "Todavía no hay ingresos este mes."}</p> : (
        <div key={tab} className="mt-2.5">
          {visibles.map(({ category, total }, index) => (
            <button key={category.id} type="button" onClick={() => onOpen(category.id)} aria-label={category.name + ", " + money(total) + ". Ver los movimientos"} className="toca -mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-2.5 rounded-lg px-2 text-left font-medium hover:bg-[var(--surface-2)]">
              <span className="w-[92px] shrink-0 truncate">{category.name}</span>
              <span className="h-3.5 min-w-0 flex-1"><span className="crece-x block h-full rounded-r-[4px]" style={{ width: Math.max(1.5, (total / mayor) * 100) + "%", background: tab === "gasto" ? "var(--chart-expense)" : "var(--chart-income)", "--orden": index } as CSSProperties} /></span>
              <span className="min-w-[92px] shrink-0 text-right tabular-nums">{money(total)}</span>
            </button>
          ))}
          {grupos.length > A_LA_VISTA && <button type="button" onClick={() => setTodas(!todas)} className={VerMas}>{todas ? "Ver menos" : "Ver las " + grupos.length + " categorías"}</button>}
        </div>
      )}
    </Seccion>
  );
}
