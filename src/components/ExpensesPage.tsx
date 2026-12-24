import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import AddMovementSheet from "./AddMovementSheet";
import { Barra, CategoryIcon, Card, Desplegable, ErrorBox, Hero, Numero, Sheet, Tabs } from "./ui";
import { findCategory, useCategories } from "../lib/categories";
import { dayLabel, monthLabel, money, shiftMonth, timeLabel, todayISO, usd } from "../lib/format";
import { currentCycle, cycleText, inCycle } from "../../shared/cobro";
import { compararConElAnterior } from "../../shared/comparar";
import { yaSumadoDelResumen } from "../../shared/compras-tarjeta";
import { cardMonthSummary, useCards, type CreditCard } from "../lib/cards";
import StatementSources from "./StatementSources";
import { countedFixedRows, upcomingReminders, useFixed, type FixedRowView } from "../lib/fixed";
import { PaySheet, ProviderIcon } from "./sheets";
import { hasDetail, notaDelPago, useMovements, type MovementType } from "../lib/movements";
import { usePayees } from "../lib/payees";
import { Origin, ReviewCard } from "./ReviewCard";
import LocationPrompt from "./LocationPrompt";
import MovementDetail from "./MovementDetail";
import MovementRow from "./MovementRow";
import MesAMes from "./MesAMes";
import CargaSola from "./CargaSola";
import AssistantCard from "./AssistantCard";
import { analizar, publicarAnalisis, useInflacion, useLimites } from "../lib/asistente";
import { useMetas } from "../lib/metas";

const ULTIMOS = 5; // Cuántos movimientos se ven en Inicio; el resto, en Movimientos.

export default function ExpensesPage() {
  const { user, cobro } = useAuth();
  const data = useMovements(user.id);
  const { all, loaded, movements, toReview, error, add, togglePaid, confirm, reread, remove, reload, setPlace } = data;
  const payees = usePayees(user.id);
  const [detail, setDetail] = useState<string | null>(null);
  const openItem = all.find((item) => item.id === detail) ?? null;
  const { categories, addCategory } = useCategories(user.id);
  const cardsData = useCards(user.id);
  const [month, setMonth] = useState(() => currentCycle(cobro));
  const [tab, setTab] = useState<MovementType>("gasto");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<MovementType | null>(null);
  const fixed = useFixed(user.id, month);
  const [paying, setPaying] = useState<{ kind: "fijo"; row: FixedRowView } | { kind: "tarjeta"; card: CreditCard; amount: number } | null>(null);

  const monthItems = useMemo(() => movements.filter((item) => inCycle(item.date, month, cobro)), [movements, month, cobro]);
  const income = monthItems.filter((item) => item.type === "ingreso").reduce((sum, item) => sum + item.amount, 0);
  const expense = monthItems.filter((item) => item.type === "gasto").reduce((sum, item) => sum + item.amount, 0);
  const available = income - expense;
  const cambio = useMemo(() => compararConElAnterior(movements, month, cobro), [movements, month, cobro]);
  const sinDatos = !loaded && all.length === 0; // La primera carga: nunca $ 0 antes de saberlo.
  const ultimos = useMemo(() => [...monthItems].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, ULTIMOS), [monthItems]);
  // Lo que falta pagar del mes: gastos fijos y tarjetas sin marcar como pagados.
  const pendingFixed = countedFixedRows(fixed.rows, cardsData.statements, month).filter((row) => !row.paid && row.amount > 0);
  // Los avisos de vencimiento se ven solo en el mes actual.
  const reminders = month === currentCycle(cobro) ? upcomingReminders(fixed.rows, month, todayISO(), cobro) : [];
  const pendingCards = cardsData.cards.map((card) => ({ card, summary: cardMonthSummary(cardsData.items, cardsData.statements, card.id, month, cardsData.payments) })).filter((entry) => !entry.summary.payment && entry.summary.total > 0);
  const pendingTotal = pendingFixed.reduce((sum, row) => sum + row.amount, 0) + pendingCards.reduce((sum, entry) => sum + entry.summary.total, 0);
  // El asistente habla del mes en curso, no de los que ya cerraron.
  const { limites, ingreso: ingresoDeclarado } = useLimites(user.id);
  const { metas } = useMetas(user.id, all, cobro);
  const inflacion = useInflacion();
  const { cards, items: cardItems, statements, payments } = cardsData;
  const analisis = useMemo(() => (loaded && month === currentCycle(cobro) ? analizar({ movements: all, categories, fijos: fixed.rows, tarjetas: { cards, items: cardItems, statements, payments }, limites, cobro, inflacion, today: todayISO(), metas, ingresoDeclarado }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, month, all, categories.length, fixed.rows, cards, cardItems, statements, payments, limites, cobro, inflacion, metas, ingresoDeclarado]);
  useEffect(() => { if (analisis) publicarAnalisis(user.id, analisis); }, [analisis, user.id]);
  // Lo que falta pagar de Naranja X que ya se descontó, compra por compra.
  const yaDescontado = pendingCards.reduce((sum, { card, summary }) => sum + yaSumadoDelResumen(all, cards, card.id, month, summary.total), 0);
  const dollarIncome = monthItems.filter((item) => item.type === "ingreso" && item.currency === "USD");
  const dollarTotal = dollarIncome.reduce((sum, item) => sum + (item.original ?? 0), 0);
  const dollarPesos = dollarIncome.reduce((sum, item) => sum + item.amount, 0);
  const pending = monthItems.filter((item) => item.type === "gasto" && !item.paid).reduce((sum, item) => sum + item.amount, 0);

  const tabItems = monthItems.filter((item) => item.type === tab);
  const tabTotal = tabItems.reduce((sum, item) => sum + item.amount, 0);
  const groups = useMemo(() => {
    const map = new Map<string, typeof tabItems>();
    tabItems.forEach((item) => map.set(item.category, [...(map.get(item.category) ?? []), item]));
    return [...map.entries()]
      .map(([id, items]) => {
        const category = findCategory(categories, tab, id);
        return { category, items, total: items.reduce((sum, item) => sum + item.amount, 0) };
      })
      .sort((a, b) => b.total - a.total);
  }, [tabItems, categories, tab]);

  const abierto = groups.find((group) => group.category.id === open);
  const proximo = reminders[0];
  const changeMonth = (offset: number) => { setMonth(shiftMonth(month, offset)); setOpen(null); };
  const flecha = "toca flex h-10 w-9 items-center justify-center rounded-full opacity-85 hover:bg-white/10";
  const pagar = "min-h-10 rounded-full bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]";

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <Hero>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium opacity-85">Disponible</p>
          <div className="-mr-1.5 flex items-center rounded-full bg-white/12 text-center ring-1 ring-white/10">
            <button type="button" className={flecha} onClick={() => changeMonth(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
            <p className="text-[13px] font-semibold leading-tight">{monthLabel(month).replace(" de ", " ")}{cycleText(month, cobro) && <span className="block text-[11px] font-normal opacity-80">{cycleText(month, cobro)}</span>}</p>
            <button type="button" className={flecha} onClick={() => changeMonth(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
          </div>
        </div>
        {sinDatos ? <span className="cargando mt-3 block h-11 w-52" role="status" aria-label="Cargando tu disponible" /> : <p className="mt-2 text-[42px] font-bold leading-tight tracking-tight"><Numero value={available} style={{ color: available < 0 ? "#ffc2cb" : undefined }} /></p>}
        <p className="mt-1 text-sm opacity-85">{available < 0 ? "Salió más de lo que entró" : "Lo que te queda de este mes"}</p>
        {pending > 0 && <p className="mt-1 text-xs opacity-80">Incluye {money(pending)} que todavía no pagaste</p>}
        {dollarTotal > 0 && <p className="mt-1 text-xs opacity-80">Incluye {usd(dollarTotal)} ≈ {money(dollarPesos)}</p>}
      </Hero>

      <div className="grid grid-cols-2 gap-3">
        <Flujo tipo="ingreso" monto={income} cambio={cambio.ingresos} contra={cambio.contra} cargando={sinDatos} onCargar={() => setAdding("ingreso")} />
        <Flujo tipo="gasto" monto={expense} cambio={cambio.gastos} contra={cambio.contra} cargando={sinDatos} onCargar={() => setAdding("gasto")} />
      </div>

      <ErrorBox message={error} />

      <CargaSola userId={user.id} />

      {analisis && <AssistantCard analisis={analisis} />}

      <ReviewCard cerrada items={toReview} onConfirm={confirm} onRemove={remove} onReread={reread} onOpen={(item) => setDetail(item.id)} />

      <StatementSources userId={user.id} onlyPending />

      {pendingTotal > 0 && (
        <Desplegable icon={<CalendarClock size={20} className="shrink-0 text-[var(--primary-text)]" />} title={"Te falta pagar " + money(pendingTotal)} detail={proximo ? proximo.row.item.name + " vence " + (proximo.days === 0 ? "hoy" : proximo.days === 1 ? "mañana" : "en " + proximo.days + " días") : undefined}>
          <div className="divide-y divide-[var(--border)]">
            {pendingFixed.map((row) => (
              <div key={row.item.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{row.item.name}</span><span className="block text-xs text-[var(--muted)]">Vence el {row.item.dueDay}{row.usd !== null && " · " + usd(row.usd)}</span></span>
                <span className="text-sm font-semibold tabular-nums">{money(row.amount)}</span>
                <button type="button" onClick={() => setPaying({ kind: "fijo", row })} className={pagar}>Pagar</button>
              </div>
            ))}
            {pendingCards.map(({ card, summary }) => (
              <div key={card.id} className="flex items-center gap-3 py-2">
                <ProviderIcon name={card.name} color={card.color} provider={card.provider} size={28} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">Tarjeta {card.name}</span>{card.dueDay && <span className="block text-xs text-[var(--muted)]">Vence el {card.dueDay}</span>}</span>
                <span className="text-sm font-semibold tabular-nums">{money(summary.total)}</span>
                <button type="button" onClick={() => setPaying({ kind: "tarjeta", card, amount: summary.total })} className={pagar}>Pagar</button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm">Si pagás todo, te quedan <strong className="tabular-nums" style={{ color: available - pendingTotal + yaDescontado < 0 ? "var(--expense)" : undefined }}>{money(available - pendingTotal + yaDescontado)}</strong>.{yaDescontado > 0 && <span className="block text-xs text-[var(--muted)]">{money(yaDescontado)} de la tarjeta ya se descontaron, compra por compra.</span>}</p>
        </Desplegable>
      )}

      <MesAMes movements={movements} month={month} cobro={cobro} />

      <Card>
        <Tabs suave value={tab} onChange={(value) => { setTab(value); setOpen(null); }} options={[{ value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }]} />
        {groups.length === 0 ? <p className="py-8 text-center text-[var(--muted)]">{tab === "gasto" ? "Todavía no hay gastos este mes." : "Todavía no hay ingresos este mes."}</p> : (
          <div key={tab} className="aparecen sin-barra -mx-4 mt-3 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:scroll-px-5 sm:px-5">
            {groups.map(({ category, total }) => (
              <button key={category.id} type="button" onClick={() => setOpen(category.id)} aria-label={category.name + ", " + money(total) + ". Ver los movimientos"} className="toca w-[118px] shrink-0 snap-start rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-left">
                <CategoryIcon category={category} size={36} />
                <span className="mt-2.5 block truncate text-[13px] text-[var(--muted)]">{category.name}</span>
                <span className="mb-2 block truncate font-bold tabular-nums">{money(total)}</span>
                <Barra parte={(total / tabTotal) * 100} color={category.color} />
              </button>
            ))}
          </div>
        )}
      </Card>

      {ultimos.length > 0 && (
        <Card className="!pb-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Últimos movimientos</h2>
            <Link to="/movimientos" className="-my-2 inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold text-[var(--primary-text)]">Ver todos<ChevronRight size={16} /></Link>
          </div>
          <div className="divide-y divide-[var(--border)]">{ultimos.map((item) => <MovementRow key={item.id} item={item} categories={categories} payees={payees.payees} onOpen={() => setDetail(item.id)} />)}</div>
        </Card>
      )}

      {abierto && (
        <Sheet title={abierto.category.name} onClose={() => setOpen(null)}>
          <p className="-mt-2 mb-3 text-sm text-[var(--muted)]"><strong className="tabular-nums text-[var(--text)]">{money(abierto.total)}</strong> en {monthLabel(month).toLowerCase()} · {Math.round((abierto.total / tabTotal) * 100)} % de tus {tab === "gasto" ? "gastos" : "ingresos"}</p>
          <div className="divide-y divide-[var(--border)]">
            {abierto.items.map((item) => (
              <div key={item.id} className="flex items-center gap-2 py-2">
                {item.type === "gasto" && <button type="button" onClick={() => togglePaid(item)} className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center" aria-label={item.paid ? "Marcar como pendiente" : "Marcar como pagado"}><span className={"flex h-7 w-7 items-center justify-center rounded-full border-2 " + (item.paid ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]" : "border-[var(--border)] text-transparent")}><Check size={15} strokeWidth={3} /></span></button>}
                <button type="button" onClick={() => { setOpen(null); setDetail(item.id); }} className="min-w-0 flex-1 text-left">
                  <span className={"block truncate text-sm font-medium " + (item.type === "gasto" && !item.paid ? "text-[var(--muted)]" : "")}>{hasDetail(item, abierto.category.name) ? item.description : abierto.category.name}{item.type === "gasto" && !item.paid && " · pendiente"}</span>
                  <span className="block text-xs text-[var(--muted)]">{dayLabel(item.date)} · {timeLabel(item.createdAt)}{item.place.name && " · " + item.place.name}{item.currency === "USD" && item.original !== null && <> · {usd(item.original)} a {money(item.rate ?? 0)}</>}<Origin item={item} />{notaDelPago(item) && " · " + notaDelPago(item)}</span>
                </button>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{money(item.amount)}</span>
                <button type="button" onClick={() => { if (window.confirm("¿Eliminar este movimiento?")) remove(item); }} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--expense-soft)] hover:text-[var(--expense)]" aria-label="Eliminar"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {paying?.kind === "fijo" && <PaySheet title={paying.row.item.name} month={month} suggested={paying.row.amount} onConfirm={async (amount, addToExpenses) => { const ok = await fixed.pay(paying.row, amount, addToExpenses); if (ok) reload(); return ok; }} onClose={() => setPaying(null)} />}
      {paying?.kind === "tarjeta" && <PaySheet provider={paying.card.provider} title={"tarjeta " + paying.card.name} detail={"Resumen de " + monthLabel(month).toLowerCase()} month={month} suggested={paying.amount} onConfirm={async (amount, addToExpenses) => { const ok = await cardsData.payCard(paying.card, month, amount, addToExpenses); if (ok) reload(); return ok; }} onClose={() => setPaying(null)} />}
      {openItem && <MovementDetail key={openItem.id} item={openItem} categories={categories} data={data} payees={payees} onClose={() => setDetail(null)} />}
      <LocationPrompt userId={user.id} movements={movements} onSave={setPlace} />
      <AddMovementSheet open={adding !== null} initialKind={adding ?? "gasto"} categories={categories} onAddCategory={addCategory} onSave={add} onClose={() => setAdding(null)} />
    </div>
  );
}

// Lo que entró o lo que salió, cuánto cambió contra el mes anterior a la misma altura, y el botón para cargar a mano.
function Flujo({ tipo, monto, cambio, contra, cargando, onCargar }: { tipo: MovementType; monto: number; cambio: number | null; contra: string; cargando: boolean; onCargar: () => void }) {
  const entra = tipo === "ingreso";
  const Icon = entra ? ArrowDownLeft : ArrowUpRight;
  const bien = cambio !== null && (cambio > 0) === entra;
  return (
    <section className="tarjeta rounded-3xl p-3.5">
      <div className="flex items-center justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: entra ? "var(--income-soft)" : "var(--primary-soft)", color: entra ? "var(--income)" : "var(--primary-text)" }}><Icon size={19} strokeWidth={2.3} /></span>
        <button type="button" onClick={onCargar} aria-label={entra ? "Cargar un ingreso" : "Cargar un gasto"} className="toca -my-1 flex min-h-11 items-center"><span className="flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-bold" style={entra ? { background: "var(--accent)", color: "var(--accent-text)" } : { background: "var(--primary)", color: "#fff" }}><Plus size={15} strokeWidth={2.8} />Cargar</span></button>
      </div>
      <h2 className="mt-2 text-sm text-[var(--muted)]">{entra ? "Ingresos" : "Gastos"}</h2>
      {cargando ? <span className="cargando mt-1 block h-6 w-24" /> : <p className="truncate text-xl font-bold tracking-tight"><Numero value={monto} /></p>}
      <p className="mt-0.5 h-4 text-xs text-[var(--muted)]">{cambio !== null && <><span className="font-semibold" style={{ color: bien ? "var(--income)" : "var(--expense)" }}>{cambio > 0 ? "↑" : "↓"} {Math.abs(cambio)} %</span> vs. {contra}<span className="sr-only"> a esta altura del mes</span></>}</p>
    </section>
  );
}
