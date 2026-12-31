import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search, Upload, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import Cara from "./Cara";
import { Card, ErrorBox } from "./ui";
import MovementDetail from "./MovementDetail";
import MovementRow from "./MovementRow";
import { findCategory, useCategories, type Category } from "../lib/categories";
import { money, monthLabel, shiftMonth, timeLabel } from "../lib/format";
import { currentCycle, cycleText, inCycle } from "../../shared/cobro";
import { counts, esAhorro, plenoDe, useMovements, type Movement } from "../lib/movements";
import { usePayees } from "../lib/payees";
import { ReviewCard } from "./ReviewCard";
import { useMes } from "../lib/mes";

type Filter = "todos" | "gasto" | "ingreso";
const FILTROS: { value: Filter; label: string }[] = [{ value: "todos", label: "Todos" }, { value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }];
const A_LA_VISTA = 8; // Cuántos se ven sin tocar «Ver todos».

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[;"\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
};

function downloadCsv(rows: Movement[], categories: Category[], fileName: string) {
  const header = ["Fecha", "Hora", "Tipo", "Categoría", "Detalle", "Monto (pesos)", "Estado", "Moneda original", "Monto original", "Cotización"];
  const lines = rows.map((item) => {
    const category = findCategory(categories, item.type, item.category);
    // Un gasto compartido va entero y su devolución aparte: así la suma de la planilla da lo que salió y entró de verdad.
    const monto = Math.round((plenoDe(item) - item.yaSumado) * 100) / 100;
    return [item.date, timeLabel(item.createdAt), esAhorro(item) ? "Ahorro" : item.type === "gasto" ? "Gasto" : "Ingreso", category.name, item.description, item.type === "gasto" ? -monto : monto, esAhorro(item) ? (item.type === "gasto" ? "Separado" : "Vuelto a usar") : item.type === "gasto" ? (item.paid ? "Pagado" : "Pendiente") : "Cobrado", item.currency, item.original ?? "", item.rate ?? ""].map(csvCell).join(";");
  });
  const blob = new Blob(["﻿" + [header.join(";"), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Dos bloques: lo que hay que revisar y la lista del mes.
export default function TransactionsPage() {
  const { user, cobro } = useAuth();
  const data = useMovements(user.id);
  const { all, listed, toReview, error, confirm, reread, remove } = data;
  const payees = usePayees(user.id);
  const [detail, setDetail] = useState<string | null>(null);
  const open = all.find((item) => item.id === detail) ?? null;
  const { categories } = useCategories(user.id);
  const [month, setMonth] = useMes(cobro);
  const [filter, setFilter] = useState<Filter>("todos");
  const [buscando, setBuscando] = useState(false);
  const [query, setQuery] = useState("");
  const [todos, setTodos] = useState(false);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return listed.filter((item) => {
      if (!inCycle(item.date, month, cobro)) return false;
      if (filter !== "todos" && (item.type !== filter || esAhorro(item))) return false; // Lo que se separa para ahorrar no es un gasto ni un ingreso.
      if (!text) return true;
      const category = findCategory(categories, item.type, item.category);
      return item.description.toLowerCase().includes(text) || category.name.toLowerCase().includes(text) || (item.note ?? "").toLowerCase().includes(text) || (item.place.name ?? "").toLowerCase().includes(text);
    });
  }, [listed, month, filter, query, categories, cobro]);

  const total = visible.filter(counts).reduce((sum, item) => sum + item.amount, 0);
  const texto = query.trim();
  const lista = todos || texto ? visible : visible.slice(0, A_LA_VISTA);
  const detalle = cycleText(month, cobro);
  const irA = (offset: number) => { setMonth(shiftMonth(month, offset)); setTodos(false); };
  const cerrarBusqueda = () => { setBuscando(false); setQuery(""); };
  const redondo = "toca flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)]";

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <ErrorBox message={error} />
      <ReviewCard items={toReview} onConfirm={confirm} onRemove={remove} onReread={reread} onOpen={(item) => setDetail(item.id)} />

      <section className="space-y-2 pt-2">
        <div className="flex items-center pl-1">
          <h2 className="min-w-0 flex-1"><span className="block truncate text-xl font-bold tracking-tight">{monthLabel(month)}</span>{detalle && <span className="block text-xs text-[var(--muted)]">{detalle}</span>}</h2>
          <button type="button" className={redondo} onClick={() => irA(-1)} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
          <button type="button" className={redondo} onClick={() => irA(1)} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
          <button type="button" className={redondo} onClick={() => (buscando ? cerrarBusqueda() : setBuscando(true))} aria-label={buscando ? "Cerrar la búsqueda" : "Buscar un movimiento"}>{buscando ? <X size={19} /> : <Search size={19} />}</button>
        </div>
        {buscando && (
          <label className="aparecen flex h-12 items-center gap-2 tarjeta rounded-2xl px-4">
            <Search size={18} className="text-[var(--muted)]" />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar un movimiento" aria-label="Buscar por categoría, detalle, nota o lugar" className="w-full bg-transparent text-base outline-none" />
          </label>
        )}
        <div className="flex items-center gap-1">
          {FILTROS.map(({ value, label }) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setTodos(false); }} className={"toca min-h-11 rounded-full px-4 text-sm font-semibold " + (filter === value ? "bg-[var(--surface-2)]" : "text-[var(--muted)] hover:text-[var(--text)]")}>{label}</button>)}
          {filter !== "todos" && <span className="min-w-0 flex-1 truncate pr-1 text-right font-bold tabular-nums" style={{ color: filter === "ingreso" ? "var(--income)" : undefined }}>{money(total)}</span>}
        </div>

        {lista.length === 0 ? (
          <Card className="py-10 text-center">
            {!texto && <Cara size={84} gesto="duerme" className="mx-auto mb-4" />}
            <p className="font-semibold">{texto ? "Nada coincide con «" + texto + "»" : filter === "gasto" ? "No hay gastos en este mes" : filter === "ingreso" ? "No hay ingresos en este mes" : "No hay movimientos en este mes"}</p>
            {texto && <button type="button" onClick={cerrarBusqueda} className="mt-2 min-h-11 text-sm font-semibold text-[var(--primary-text)]">Borrar la búsqueda</button>}
          </Card>
        ) : (
          <div className="tarjeta rounded-3xl px-4 py-1">
            <div className="divide-y divide-[var(--border)]">{lista.map((item) => <MovementRow key={item.id} item={item} categories={categories} payees={payees.payees} onOpen={() => setDetail(item.id)} simple />)}</div>
            {!texto && visible.length > A_LA_VISTA && <button type="button" onClick={() => setTodos(!todos)} className="min-h-12 w-full border-t border-[var(--border)] text-sm font-semibold text-[var(--primary-text)]">{todos ? "Ver menos" : "Ver los " + visible.length + (filter === "gasto" ? " gastos" : filter === "ingreso" ? " ingresos" : " movimientos")}</button>}
          </div>
        )}
      </section>

      <div className="flex justify-center gap-2 text-sm font-semibold text-[var(--muted)]">
        <Link to="/importar" className="toca flex min-h-11 items-center gap-2 rounded-full px-4 hover:text-[var(--text)]" title="Importar el archivo de movimientos de tu banco o billetera"><Upload size={16} />Importar</Link>
        <button type="button" onClick={() => downloadCsv(visible, categories, "movimientos-" + month + ".csv")} disabled={visible.length === 0} className="toca flex min-h-11 items-center gap-2 rounded-full px-4 hover:text-[var(--text)] disabled:opacity-50" title="Descargar en Excel / CSV"><Download size={16} />Descargar</button>
      </div>
      {open && <MovementDetail key={open.id + open.type} item={open} categories={categories} data={data} payees={payees} onClose={() => setDetail(null)} />}
    </div>
  );
}
