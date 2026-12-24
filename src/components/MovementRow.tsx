import { CategoryIcon, Etiqueta } from "./ui";
import { ProviderIcon } from "./sheets";
import { findCategory, type Category } from "../lib/categories";
import { diaCorto, money, usd } from "../lib/format";
import { hasDetail, notaDelPago, type Movement } from "../lib/movements";
import { findPayee, type usePayees } from "../lib/payees";
import { findProvider } from "../lib/providers";

// Un movimiento en una lista: qué fue, cuándo, cuánto y su categoría. Lo usan Inicio y Movimientos.
// simple: la categoría va en palabras al lado del día, y lo demás queda en el detalle.
export default function MovementRow({ item, categories, payees, onOpen, simple = false }: { item: Movement; categories: Category[]; payees: ReturnType<typeof usePayees>["payees"]; onOpen: () => void; simple?: boolean }) {
  const category = findCategory(categories, item.type, item.category);
  const payee = findPayee(payees, item);
  const provider = item.category === "transferencias" ? findProvider(item.source) : null;
  const conDetalle = hasDetail(item, category.name);
  const titulo = conDetalle ? item.description : category.name;
  return (
    <div className={"flex items-center gap-1 " + (item.excluded ? "opacity-60" : "")}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left" aria-label={"Ver el detalle de " + titulo + ", " + money(item.amount)}>
        {payee?.icon ? <CategoryIcon category={{ icon: payee.icon, color: payee.color ?? category.color }} size={42} /> : provider ? <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={42} /> : <CategoryIcon category={category} size={42} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{titulo}</span>
          {simple ? <span className="block truncate text-[13px] leading-5 text-[var(--muted)]">{[diaCorto(item.date), conDetalle ? category.name : "", item.excluded ? "No cuenta" : item.type === "gasto" && !item.paid ? "Pendiente" : ""].filter(Boolean).join(" · ")}</span> : <span className="block text-xs leading-5 text-[var(--muted)]">{diaCorto(item.date)}{item.excluded && " · no es un gasto"}{notaDelPago(item) && " · " + notaDelPago(item)}{item.place.name && " · " + item.place.name}{item.type === "gasto" && !item.paid && " · pendiente de pago"}{item.currency === "USD" && item.original !== null && <> · {usd(item.original)} a {money(item.rate ?? 0)}</>}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className={"block font-bold tabular-nums " + (item.excluded ? "line-through" : "")} style={{ color: item.type === "ingreso" ? "var(--income)" : "var(--text)" }}>{item.type === "ingreso" ? "+" : "−"}{money(item.amount)}</span>
          {!simple && <Etiqueta category={category} />}
        </span>
      </button>
    </div>
  );
}
