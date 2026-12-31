import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import AddMovementSheet from "./AddMovementSheet";
import { ErrorBox, Numero, Sheet } from "./ui";
import { findCategory, porUso, useCategories } from "../lib/categories";
import { dayLabel, daysAgoISO, monthLabel, money, shiftMonth, timeLabel, todayISO, usd } from "../lib/format";
import { currentCycle, cycleText, inCycle } from "../../shared/cobro";
import { compararConElAnterior } from "../../shared/comparar";
import { repartir } from "../../shared/prisma";
import { cuandoVence } from "../../shared/vence";
import { yaSumadoDelResumen } from "../../shared/compras-tarjeta";
import { cardMonthSummary, useCards, type CreditCard } from "../lib/cards";
import StatementSources from "./StatementSources";
import { countedFixedRows, useFixed, type FixedRowView } from "../lib/fixed";
import { PaySheet, ProviderIcon } from "./sheets";
import { esAhorro, hasDetail, notaDelPago, textoDelCambio, totalesDe, useMovements, type MovementType } from "../lib/movements";
import { usePayees } from "../lib/payees";
import { useAvisoDePlata } from "../lib/plata";
import { Origin, ReviewCard } from "./ReviewCard";
import LocationPrompt from "./LocationPrompt";
import MovementDetail from "./MovementDetail";
import MovementRow from "./MovementRow";
import MesAMes from "./MesAMes";
import AvisosEnInicio from "./AvisosEnInicio";
import CargaSola from "./CargaSola";
import PreguntaEnInicio from "./PreguntaEnInicio";
import ReinicioEnInicio from "./ReinicioEnInicio";
import CategoriasDelMes from "./CategoriasDelMes";
import CotizacionSheet from "./CotizacionSheet";
import SepararSheet from "./SepararSheet";
import Seccion, { TituloSeccion, VerMas } from "./Seccion";
import { MetaEnInicio, PrisEnInicio } from "./AssistantCard";
import { PrismaInicio } from "./PrismaInicio";
import { despedirEntrada, useFase } from "../lib/entrada";
import { analizar, publicarAnalisis, useInflacion, useLimites } from "../lib/asistente";
import { useCuentas } from "../lib/cuentas";
import { useMetas } from "../lib/metas";
import { hayCompartidos, preguntasDe, type Respuesta } from "../../shared/preguntas";
import { ingresosEnOtraMoneda, textoEnOtraMoneda } from "../../shared/cambio";
import { ahorroDeHoy, ofrecerReinicio, sobranteDe, sueldoAdelantado, textoDeAhorro, textoDelAdelantado, textoDelSobrante, veniaDeAntes } from "../../shared/reinicio";
import { porOrdenar, textoEnInicio } from "../../shared/repaso";
import { cuentasParaSeparar, loQueQueda, notaDeLoQueQueda, tituloDeLoQueQueda } from "../../shared/saldos";
import { useMes } from "../lib/mes";

const PENDIENTES = 4; // Cuántos pagos se ven antes de «Ver todos».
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
  const [month, setMonth] = useMes(cobro);
  const [tab, setTab] = useState<MovementType>("gasto");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<MovementType | null>(null);
  const [separando, setSeparando] = useState(false);
  const [cotizacion, setCotizacion] = useState(false);
  const fixed = useFixed(user.id, month);
  const [paying, setPaying] = useState<{ kind: "fijo"; row: FixedRowView } | { kind: "tarjeta"; card: CreditCard; amount: number } | null>(null);

  const monthItems = useMemo(() => movements.filter((item) => inCycle(item.date, month, cobro)), [movements, month, cobro]);
  // Lo que se separa para ahorrar va aparte: no es un gasto y tampoco está en lo que queda.
  const { income, expense, savings, available: segunMovimientos } = totalesDe(monthItems);
  // Este mes, lo que queda sale de los saldos de las cuentas, si los puso. Los meses que ya cerraron, de sus movimientos.
  const enCurso = month === currentCycle(cobro);
  const saldos = useCuentas(user.id, all, cobro);
  const plata = enCurso ? saldos.plata : null;
  // Si empezó de cero, con cuánto arrancó el mes. Con los saldos cargados ya está en las cuentas.
  const sobrante = useMemo(() => (plata?.real ? 0 : sobranteDe(month, movements, cobro)), [plata?.real, month, movements, cobro]);
  const available = loQueQueda(plata, segunMovimientos + sobrante);
  const cambio = useMemo(() => compararConElAnterior(movements, month, cobro), [movements, month, cobro]);
  const sinDatos = (!loaded && all.length === 0) || !saldos.listas; // La primera carga: nunca $ 0 antes de saberlo.
  const fase = useFase();
  const [todosLosPagos, setTodosLosPagos] = useState(false);
  useEffect(() => { if (error && !loaded) despedirEntrada(); }, [error, loaded]);
  const ultimos = useMemo(() => [...monthItems].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, ULTIMOS), [monthItems]);
  // Lo que falta pagar del mes: gastos fijos y tarjetas sin marcar como pagados.
  const pendingFixed = countedFixedRows(fixed.rows, cardsData.statements, month).filter((row) => !row.paid && row.amount > 0);
  const pendingCards = cardsData.cards.map((card) => ({ card, summary: cardMonthSummary(cardsData.items, cardsData.statements, card.id, month, cardsData.payments) })).filter((entry) => !entry.summary.payment && entry.summary.total > 0);
  const pendingTotal = pendingFixed.reduce((sum, row) => sum + row.amount, 0) + pendingCards.reduce((sum, entry) => sum + entry.summary.total, 0);
  // El asistente habla del mes en curso, no de los que ya cerraron.
  const { limites, ingreso: ingresoDeclarado, ajustes, ajustar } = useLimites(user.id);
  useAvisoDePlata(user.id, movements, loaded, { cobro, ingreso: ingresoDeclarado });
  const { metas } = useMetas(user.id, all, cobro);
  const inflacion = useInflacion();
  const { cards, items: cardItems, statements, payments } = cardsData;
  const analisis = useMemo(() => (loaded && enCurso && saldos.listas ? analizar({ movements: all, categories, fijos: fixed.rows, tarjetas: { cards, items: cardItems, statements, payments }, limites, cobro, inflacion, today: todayISO(), metas, ingresoDeclarado, plata }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, enCurso, saldos.listas, plata, all, categories.length, fixed.rows, cards, cardItems, statements, payments, limites, cobro, inflacion, metas, ingresoDeclarado]);
  useEffect(() => { if (analisis) publicarAnalisis(user.id, analisis); }, [analisis, user.id]);
  const preguntas = useMemo(() => (loaded && enCurso && saldos.listas ? preguntasDe({ movements: all, rows: countedFixedRows(fixed.rows, statements, month), month, cards, statements, cuentas: saldos.cuentas, cobraEn: saldos.cobraEn, cobro, today: todayISO() }) : []),
    [loaded, enCurso, saldos.listas, all, fixed.rows, statements, month, cards, saldos.cuentas, saldos.cobraEn, cobro]);
  const responder = async ({ cambios, cobraEn, pagar }: Respuesta) => {
    if (pagar && !(await fixed.pay(pagar.row, pagar.amount, true, pagar.con))) return false;
    if (cambios.length > 0 && !(await data.responder(cambios))) return false;
    if (cobraEn && !(await saldos.cobrarEn(cobraEn))) return false;
    if (pagar) reload();
    return true;
  };
  // Lo que falta pagar de Naranja X que ya se descontó, compra por compra. Con saldos, todavía no salió de ninguna cuenta.
  const yaDescontado = plata?.real ? 0 : pendingCards.reduce((sum, { card, summary }) => sum + yaSumadoDelResumen(all, cards, card.id, month, summary.total), 0);
  const enOtraMoneda = textoEnOtraMoneda(ingresosEnOtraMoneda(monthItems));
  const repaso = useMemo(() => (loaded && enCurso ? porOrdenar(all, todayISO(), cobro) : { lista: [], deHoy: 0 }), [loaded, enCurso, all, cobro]);
  const reinicio = useMemo(() => (loaded && enCurso ? ofrecerReinicio(cobro) : null), [loaded, enCurso, cobro]);
  // Con los saldos cargados esa plata ya está en las cuentas.
  const adelantado = useMemo(() => (loaded && enCurso && !plata?.real ? sueldoAdelantado(movements, month, cobro) : null), [loaded, enCurso, plata?.real, movements, month, cobro]);
  const aparte = useMemo(() => (loaded && enCurso ? textoDeAhorro(ahorroDeHoy(all, saldos.cuentas)) : ""), [loaded, enCurso, all, saldos.cuentas]);
  const paraElegir = useMemo(() => porUso(categories, all), [categories, all]);
  const usa = useMemo(() => cuentasParaSeparar(all, saldos.cuentas, daysAgoISO(60)), [all, saldos.cuentas]);
  const pending = monthItems.filter((item) => item.type === "gasto" && !item.paid).reduce((sum, item) => sum + item.amount, 0);

  const tabItems = monthItems.filter((item) => item.type === tab && !esAhorro(item));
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

  // Lo que se dibuja en el prisma: siempre los gastos del mes, aunque abajo se estén mirando los ingresos. Lo ahorrado tiene su propia cinta.
  const partes = useMemo(() => {
    if (sinDatos) return null;
    const map = new Map<string, number>();
    monthItems.forEach((item) => { if (item.type === "gasto" && !esAhorro(item)) map.set(item.category, (map.get(item.category) ?? 0) + item.amount); });
    const ahorrado = Math.max(0, savings);
    if (ahorrado > 0) map.set("ahorro", ahorrado);
    return repartir([...map.entries()].map(([id, total]) => ({ id, nombre: findCategory(categories, "gasto", id).name, total })), expense + ahorrado + Math.max(0, available));
  }, [sinDatos, monthItems, categories, expense, savings, available]);

  const abierto = groups.find((group) => group.category.id === open);
  const nombreDelMes = (id: string) => monthLabel(id).replace(/ de \d+$/, "").toLowerCase();
  // El mes en curso se compara hasta hoy; uno cerrado, entero.
  const contra = "que en " + nombreDelMes(shiftMonth(month, -1)) + (month === currentCycle(cobro) ? " a esta altura" : "");
  const enRojo = !sinDatos && available < 0;
  const nota = notaDeLoQueQueda(plata);
  const pagos = [
    ...pendingFixed.map((row) => ({ id: row.item.id, icono: null, titulo: row.item.name, detalle: cuandoVence(month, row.item.dueDay, todayISO(), cobro) + (row.usd !== null ? " · " + usd(row.usd) : ""), monto: row.amount, pagar: () => setPaying({ kind: "fijo", row }) })),
    ...pendingCards.map(({ card, summary }) => ({ id: card.id, icono: <ProviderIcon name={card.name} color={card.color} provider={card.provider} size={28} />, titulo: "Tarjeta " + card.name, detalle: card.dueDay ? cuandoVence(month, card.dueDay, todayISO(), cobro) : "", monto: summary.total, pagar: () => setPaying({ kind: "tarjeta", card, amount: summary.total }) })),
  ];
  const changeMonth = (offset: number) => { setMonth(shiftMonth(month, offset)); setOpen(null); };
  const flecha = "toca flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--surface-2)]";

  return (
    <div className="inicio mx-auto max-w-[540px] px-1 pb-4 sm:px-0 xl:max-w-5xl">
      <div className="xl:grid xl:grid-cols-2 xl:gap-x-16">
        <div className="min-w-0">
          <div className="-mt-2 flex items-center justify-center gap-1">
            <button type="button" className={flecha} onClick={() => changeMonth(-1)} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
            <p className="min-w-[158px] text-center font-medium leading-6" aria-live="polite">{monthLabel(month)}{cycleText(month, cobro) && <span className="block text-xs font-normal leading-4 text-[var(--muted)]">{cycleText(month, cobro)}</span>}</p>
            <button type="button" className={flecha} onClick={() => changeMonth(1)} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
          </div>
          <div className="-mx-5 sm:-ml-6 sm:mr-0 sm:w-[468px]"><PrismaInicio partes={partes} entro={income} /></div>

          <p className="mt-5 font-medium leading-6">{tituloDeLoQueQueda(plata, sinDatos ? 0 : available)}</p>
          {sinDatos ? <span className="cargando mt-1 block h-14 w-60" role="status" aria-label="Cargando lo que te queda" />
            : <p className="whitespace-nowrap font-semibold leading-[61px] tracking-[-0.035em]" style={{ fontSize: "min(58px, calc((100vw - 40px) / " + (money(available).length * 0.56).toFixed(2) + "))" }}><Numero value={fase === "entrando" ? 0 : available} style={{ color: enRojo ? "var(--expense)" : undefined }} /></p>}
          {!sinDatos && sobrante > 0 && (enCurso
            ? <Link to="/reinicio?corregir=1" className="toca flex min-h-11 items-center text-sm text-[var(--muted)]"><span>{textoDelSobrante(month, sobrante)}. <span className="font-semibold text-[var(--primary-text)]">Corregir</span></span></Link>
            : <p className="flex min-h-11 items-center text-sm text-[var(--muted)]">{textoDelSobrante(month, sobrante)}.</p>)}
          {!sinDatos && enCurso && (sobrante === 0 || plata) && <Link to="/saldos" className="toca flex min-h-11 items-center text-sm text-[var(--muted)]"><span>{nota.texto} <span className="font-semibold text-[var(--primary-text)]">{nota.enlace}</span></span></Link>}
          {adelantado && <button type="button" onClick={() => changeMonth(1)} className="toca flex min-h-11 items-center text-left text-sm text-[var(--muted)]"><span>{textoDelAdelantado(adelantado, month)} <span className="whitespace-nowrap font-semibold text-[var(--primary-text)]">Ver {nombreDelMes(shiftMonth(month, 1))}</span></span></button>}
          {pending > 0 && <p className="text-sm text-[var(--muted)]">Incluye {money(pending)} que todavía no pagaste</p>}
          {enOtraMoneda && <button type="button" onClick={() => setCotizacion(true)} className="toca flex min-h-11 items-center text-left text-sm text-[var(--muted)]"><span>{enOtraMoneda}. <span className="whitespace-nowrap font-semibold text-[var(--primary-text)]">Ver el cambio</span></span></button>}

          <div className="mt-4 grid grid-cols-2 gap-4">
            <Flujo titulo="Ingresos" color="var(--income)" monto={income} cambio={cambio.ingresos} contra={contra} cargando={sinDatos} />
            <Flujo titulo="Gastos" color="var(--primary-text)" monto={expense} cambio={cambio.gastos} contra={contra} cargando={sinDatos} />
          </div>
          {!sinDatos && (enCurso || savings !== 0) && (
            <div className="mt-4 flex items-center gap-3 border-y border-[var(--border)] py-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm text-[var(--muted)]">{savings < 0 ? "Usaste de tus ahorros" : "Ahorrado"}</h2>
                {savings !== 0 && <p className="truncate text-lg font-semibold leading-6 tabular-nums"><Numero value={Math.abs(savings)} /></p>}
                <p className="text-sm leading-[18px] text-[var(--muted)]">{savings >= 0 && aparte ? aparte : savings > 0 ? "Aparte: no está en lo que te queda." : savings < 0 ? "Volvió a lo que te queda." : "Separá lo que guardás y deja de figurar arriba."}</p>
              </div>
              {enCurso && <button type="button" onClick={() => setSeparando(true)} className="toca flex min-h-11 shrink-0 items-center rounded-xl bg-[var(--primary-soft)] px-4 font-semibold text-[var(--primary-text)]">Separar</button>}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {(["ingreso", "gasto"] as const).map((tipo) => (
              <button key={tipo} type="button" onClick={() => setAdding(tipo)} aria-label={tipo === "ingreso" ? "Cargar un ingreso" : "Cargar un gasto"} className="toca flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl font-semibold" style={tipo === "ingreso" ? { background: "var(--accent)", color: "var(--accent-text)" } : { background: "var(--primary)", color: "#fff" }}><Plus size={20} strokeWidth={2.4} />{tipo === "ingreso" ? "Ingreso" : "Gasto"}</button>
            ))}
          </div>
          {error && <div className="mt-4"><ErrorBox message={error} /></div>}
          <div className="mt-6 empty:hidden [&>*+*]:border-t-0"><ReinicioEnInicio month={enCurso && hayCompartidos(all, todayISO(), cobro) ? null : reinicio} venia={reinicio !== null && veniaDeAntes(movements, reinicio, cobro)}><PreguntaEnInicio preguntas={preguntas} onResponder={responder} /></ReinicioEnInicio>{repaso.lista.length > 0 && <Link to="/repaso" className="toca flex min-h-[52px] items-center gap-3 border-y border-[var(--border)]"><span className="min-w-0 flex-1">{textoEnInicio(repaso.lista.length, repaso.deHoy)}</span><span className="font-semibold text-[var(--primary-text)]">Ordenar</span></Link>}<CargaSola userId={user.id}>{ajustes && <AvisosEnInicio activas={ajustes.avisos} onActivar={() => ajustar({ avisos: true })} />}</CargaSola></div>
        </div>

        <div className="inicio-lado mt-5 min-w-0 space-y-9 xl:mt-14">
          {analisis && <PrisEnInicio analisis={analisis} />}
          {analisis && <MetaEnInicio analisis={analisis} />}
          <div className="space-y-3 empty:hidden">
            <ReviewCard cerrada items={toReview} onConfirm={confirm} onRemove={remove} onReread={reread} onOpen={(item) => setDetail(item.id)} />
            <StatementSources userId={user.id} onlyPending />
          </div>
          {pendingTotal > 0 && (
            <Seccion>
              <TituloSeccion title="Te falta pagar"><span className="text-[22px] font-semibold leading-7 tabular-nums tracking-[-0.02em]"><Numero value={pendingTotal} /></span></TituloSeccion>
              <ul className="mt-2.5 border-y border-[var(--border)]">
                {(todosLosPagos ? pagos : pagos.slice(0, PENDIENTES)).map((pago) => (
                  <li key={pago.id} className="flex min-h-[60px] items-center gap-3 border-b border-[var(--border)] py-2 last:border-0">
                    {pago.icono}
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{pago.titulo}</span>{pago.detalle && <span className="block truncate text-sm leading-[18px] text-[var(--muted)]">{pago.detalle}</span>}</span>
                    <span className="font-medium tabular-nums">{money(pago.monto)}</span>
                    <button type="button" onClick={pago.pagar} aria-label={"Pagar " + pago.titulo} className="toca -my-1.5 flex min-h-11 items-center"><span className="flex h-8 items-center rounded-lg bg-[var(--primary-soft)] px-3 text-[13px] font-semibold text-[var(--primary-text)]">Pagar</span></button>
                  </li>
                ))}
              </ul>
              {pagos.length > PENDIENTES && <button type="button" onClick={() => setTodosLosPagos(!todosLosPagos)} className={VerMas}>{todosLosPagos ? "Ver menos" : "Ver todos (" + pagos.length + ")"}</button>}
              <p className="mt-3 text-sm text-[var(--muted)]">Si pagás todo, te quedan <strong className="tabular-nums" style={{ color: available - pendingTotal + yaDescontado < 0 ? "var(--expense)" : "var(--text)" }}>{money(available - pendingTotal + yaDescontado)}</strong>{yaDescontado > 0 && <span className="block">{money(yaDescontado)} de la tarjeta ya se descontaron, compra por compra.</span>}</p>
            </Seccion>
          )}
        </div>
      </div>

      <div className="mt-9 grid gap-9 empty:hidden xl:mt-14 xl:grid-cols-2 xl:gap-x-16">
        <MesAMes movements={movements} month={month} cobro={cobro} />
        <CategoriasDelMes grupos={groups} tab={tab} onTab={(value) => { setTab(value); setOpen(null); }} onOpen={setOpen} mes={nombreDelMes(month)} />
      </div>

      {ultimos.length > 0 && (
        <Seccion className="mt-9 xl:mt-14">
          <TituloSeccion title="Últimos movimientos" />
          <div className="mt-2.5 divide-y divide-[var(--border)] border-t border-[var(--border)]">{ultimos.map((item) => <MovementRow key={item.id} item={item} categories={categories} payees={payees.payees} onOpen={() => setDetail(item.id)} />)}</div>
          <Link to="/movimientos" className={VerMas}>Ver todos los movimientos</Link>
        </Seccion>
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
                  <span className="block text-xs text-[var(--muted)]">{dayLabel(item.date)} · {timeLabel(item.createdAt)}{item.place.name && " · " + item.place.name}{textoDelCambio(item) && " · " + textoDelCambio(item)}<Origin item={item} />{notaDelPago(item) && " · " + notaDelPago(item)}</span>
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
      {openItem && <MovementDetail key={openItem.id + openItem.type} item={openItem} categories={categories} data={data} payees={payees} onClose={() => setDetail(null)} />}
      {fase === "lista" && <LocationPrompt userId={user.id} movements={movements} onSave={setPlace} />}
      {separando && <SepararSheet movements={all} cuentas={saldos.cuentas} onSave={add} onClose={() => setSeparando(false)} />}
      {cotizacion && <CotizacionSheet items={monthItems} onCorregir={data.responder} onClose={() => setCotizacion(false)} />}
      <AddMovementSheet open={adding !== null} initialKind={adding ?? "gasto"} usa={usa} categories={paraElegir} onAddCategory={addCategory} onSave={add} onClose={() => setAdding(null)} />
    </div>
  );
}

// Lo que entró o lo que salió, y cuánto cambió contra el mes anterior. Siempre en gris: gastar más no se marca en rojo.
function Flujo({ titulo, color, monto, cambio, contra, cargando }: { titulo: string; color: string; monto: number; cambio: number | null; contra: string; cargando: boolean }) {
  return (
    <div className="min-w-0">
      <h2 className="text-sm text-[var(--muted)]">{titulo}</h2>
      {cargando ? <span className="cargando mt-1 block h-5 w-24" /> : <p className="truncate text-lg font-semibold leading-6 tabular-nums" style={{ color }}><Numero value={monto} /></p>}
      {!cargando && cambio !== null && <p className="mt-0.5 text-sm text-[var(--muted)]">{Math.abs(cambio)} % {cambio > 0 ? "más" : "menos"} {contra}</p>}
    </div>
  );
}
