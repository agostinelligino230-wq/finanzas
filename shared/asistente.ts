// El motor del asistente: mira tus movimientos y dice si venís gastando mucho, bien o poco, cuánto podés gastar en lo que
// queda del mes, cuánto te falta ahorrar y qué conviene mirar. Son cuentas (nada de IA): lo usan la web, los avisos al celular y el chat, así los tres dicen lo mismo.
// La IA solo explica estos números: nunca los calcula.
import { renglonDe, type BudgetKey, type Goal } from "./ahorro";
import { findCategory, type Category } from "./categorias";
import { currentCycle, cycleRange, inCycle, type Cobro } from "./cobro";
import { countedFixedRows, dueDateIn, FIXED_EXPENSE_CATEGORY, type FixedRowView } from "./fijos";
import { money, monthLabel, shiftMonth } from "./format";
import { factorInflacion, type Inflacion } from "./inflacion";
import { estadoDeMeta, guiaConPlan, mesEnTexto, planPara, reservaDelMes, textoDelPlan, type EstadoMeta } from "./metas";
import { counts, esAhorro, needsReview, plenoDe, totalesDe, type Movement } from "./movimientos";
import { fijosDelResumen, yaSumadoDelResumen } from "./compras-tarjeta";
import { quedoAfuera, sobranteDe } from "./reinicio";
import { loQueQueda, type Plata } from "./saldos";
import { ordenarPagos } from "./un-pago";
import { cardMonthSummary, type CardsState } from "./tarjetas";

// category: el id de la categoría, o DIA_A_DIA para el límite general del mes.
export type Limite = { category: string; amount: number };
export type LimiteRow = { category: string; amount: number | string };
export const DIA_A_DIA = "total";
export const limiteFromRow = (row: LimiteRow): Limite => ({ category: row.category, amount: Number(row.amount) });

export type Estado = "sin-datos" | "poco" | "bien" | "atencion" | "mucho";
export type Tono = "mal" | "ojo" | "bien" | "info";
// clave: identifica la alerta dentro del mes (para no avisar dos veces lo mismo).
export type Alerta = { clave: string; tono: Tono; titulo: string; detalle: string; enlace: string };
// limiteOrigen «auto»: lo pone el asistente con tu promedio; no hay que cargar nada. Si ponés uno, manda el tuyo.
export type CategoriaAnalisis = {
  category: Category; gastado: number; limite: number | null; limiteOrigen: "tuyo" | "auto" | null; promedio: number | null; habitualHoy: number | null; sugerido: number | null; estado: Estado;
};
// Un renglón de la guía de presupuesto con tus números. ideal: cuánto sería según la guía con lo que entra este mes.
export type GuiaFila = { key: BudgetKey; label: string; note: string; color: string; percentage: number; gastado: number; porPagar: number; ideal: number | null; parte: number | null };
export type Analisis = {
  month: string; from: string; to: string; dia: number; diasTotal: number; diasQuedan: number; mesesComparados: number;
  ingreso: number; ingresoBase: number; ingresoEstimado: boolean;
  ingresoHabitual: number; ingresoDeclarado: number | null; ingresoExtra: number; // Lo de siempre (lo que dijo, o el promedio) y cuánto entró de más este mes.
  gastoTotal: number; ahorrado: number; ahorroSugerido: number; metas: EstadoMeta[]; planDelMes: number; // planDelMes: lo que falta separar este mes para las metas con plan.
  conPlan: boolean; faltaAhorrar: number; // Lo que falta separar este mes: lo que piden los planes o, si no hay, el 10 % de la guía.
  saldo: { total: number; apartado: number; sinCotizar: boolean } | null; // Lo que hay de verdad en las cuentas, si cargó los saldos: de ahí sale «disponible».
  sobrante: number; // Con cuánto arrancó el mes, si empezó de cero en la app y no cargó saldos (shared/reinicio.ts).
  disponible: number; faltaPagar: number; yaDescontado: number; reservado: number;
  // El «día a día»: gastos sin contar fijos, tarjetas ni ahorro. Es lo que se puede manejar.
  gastado: number; agendado: number; limite: number | null; limiteOrigen: "tuyo" | "ingresos" | "historial" | "saldo" | null; limiteSugerido: number | null;
  queda: number | null; esperado: number | null; proyeccion: number | null; promedio: number | null; habitualHoy: number | null;
  arranque: string | null; // Si la persona empezó a usar la app a mitad de este mes: desde qué día se cuenta.
  ajustado: boolean; // Los promedios están a precios de hoy (con la inflación del INDEC).
  estado: Estado; titulo: string; detalle: string; categorias: CategoriaAnalisis[]; guia: GuiaFila[]; consejos: string[]; alertas: Alerta[];
};
export type Entrada = {
  movements: Movement[]; // Todos, también los que están «para revisar»: el motor separa los que suman.
  categories: Category[]; fijos: FixedRowView[]; tarjetas: CardsState; limites: Limite[]; cobro?: Cobro | null; inflacion?: Inflacion | null; today: string;
  metas?: Goal[]; // Ya con los aportes sumados (metasConMovimientos).
  ingresoDeclarado?: number | null; // Lo que dijo que le entra por mes, más o menos.
  plata?: Plata | null; // Los saldos de las cuentas y lo apartado (shared/saldos.ts).
};

const MESES_ATRAS = 3;
const MARGEN_INGRESO = 1.1; // Hasta un 10 % más no es «extra»: el dato es aproximado y los sueldos se mueven.
const AHORRO = 0.1; // La misma guía de presupuesto de Sugerencias: 10 % para ahorro.
const suma = (list: Movement[]) => list.reduce((total, item) => total + item.amount, 0);
const promedioDe = (list: number[]) => (list.length ? list.reduce((total, value) => total + value, 0) / list.length : null);
const dias = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const sumarDias = (day: string, count: number) => new Date(Date.parse(day) + count * 86400000).toISOString().slice(0, 10);
const redondo = (value: number) => Math.max(1000, Math.ceil(value / 1000) * 1000);
export const cortoDia = (day: string) => Number(day.slice(8, 10)) + "/" + Number(day.slice(5, 7));

// Lo que se paga al marcar un fijo o una tarjeta ya está reservado aparte: no es gasto del día a día.
export const esDiaADia = (item: Movement) => item.type === "gasto" && item.source !== "fijo" && item.source !== "tarjeta" && item.category !== "ahorro" && item.category !== "tarjeta";

export function analizar({ movements: todos, categories, fijos, tarjetas, limites, cobro, inflacion, today, ...extra }: Entrada): Analisis {
  const goals = extra.metas ?? [];
  const ingresoDeclarado = extra.ingresoDeclarado ?? null;
  const movements = ordenarPagos(todos, tarjetas.cards, tarjetas.statements, cobro);
  const plata = extra.plata ?? null;
  const month = currentCycle(cobro, today);
  const { from, to } = cycleRange(month, cobro);
  const diasTotal = dias(from, to) + 1;
  const dia = Math.min(diasTotal, Math.max(1, dias(from, today) + 1));
  const diasQuedan = diasTotal - dia + 1; // Cuenta hoy.

  const suman = movements.filter(counts);
  const delMes = suman.filter((item) => inCycle(item.date, month, cobro));
  const gastos = delMes.filter((item) => item.type === "gasto" && !esAhorro(item));
  const { income: ingreso, expense: gastoTotal, savings, available } = totalesDe(delMes);
  const ahorrado = Math.max(0, savings); // Si volvió a usar más de lo que separó, este mes no ahorró nada.
  const diaADia = gastos.filter(esDiaADia);
  const hastaHoy = diaADia.filter((item) => item.date <= today);
  const gastado = suma(hastaHoy);
  const agendado = suma(diaADia) - gastado; // Cargado con fecha de acá a fin de mes.

  // Meses anteriores para comparar: solo los completos (si empezaste a usar la app a mitad de un mes, ese no cuenta).
  const primero = suman.reduce<string | null>((min, item) => (min === null || item.date < min ? item.date : min), null);
  const anteriores = Array.from({ length: MESES_ATRAS }, (_, index) => shiftMonth(month, -index - 1)).flatMap((past) => {
    const range = cycleRange(past, cobro);
    if (primero === null || primero > sumarDias(range.from, 3) || quedoAfuera(past, cobro)) return [];
    const items = suman.filter((item) => inCycle(item.date, past, cobro));
    // Lo que se gastó, a precios de hoy. Los ingresos no se tocan: que suban los precios no quiere decir que haya subido el sueldo.
    const factor = factorInflacion(inflacion, past, month);
    const variables = items.filter(esDiaADia).map((item) => ({ ...item, amount: item.amount * factor }));
    if (variables.length === 0) return [];
    // Hasta el mismo día del mes que hoy, para comparar parejo.
    const corte = sumarDias(range.from, dia - 1);
    return [{ ingreso: totalesDe(items).income, variables, alMismoDia: variables.filter((item) => item.date <= corte) }];
  });
  // Si empezó a mitad de este mes, lo de antes no se sabe: el límite y el ritmo cuentan solo desde ese día.
  const inicio = primero !== null && primero < today ? primero : today;
  const arranque = anteriores.length === 0 && inicio > sumarDias(from, 3) ? inicio : null;
  const previos = arranque === null ? 0 : dias(from, arranque);
  const diaUsado = dia - previos;
  const diasUsados = diasTotal - previos;
  const promedio = promedioDe(anteriores.map((past) => suma(past.variables)));
  const habitualHoy = promedioDe(anteriores.map((past) => suma(past.alMismoDia)));
  const ingresoPrevio = promedioDe(anteriores.map((past) => past.ingreso)) ?? 0;

  // Con qué ingreso contar: el de este mes. Si todavía no entró lo de siempre, lo que la persona dijo que le entra;
  // si no lo dijo, el de los meses anteriores. Pasados dos tercios del mes (o el día 10, si nadie lo dijo), manda lo que entró de verdad.
  // Si todos los meses anteriores entró bastante más de lo que dijo, ese dato quedó viejo: se usa el menor de esos meses.
  const menorPrevio = anteriores.length >= 2 ? Math.min(...anteriores.map((past) => past.ingreso)) : 0;
  const ingresoHabitual = ingresoDeclarado === null ? ingresoPrevio : menorPrevio > ingresoDeclarado * MARGEN_INGRESO ? menorPrevio : ingresoDeclarado;
  const ingresoEstimado = ingreso < ingresoHabitual * 0.8 && (ingreso === 0 || dia <= (ingresoDeclarado !== null ? 20 : 10));
  const ingresoBase = ingresoEstimado ? ingresoHabitual : ingreso;
  const ingresoExtra = ingresoHabitual > 0 && ingreso > ingresoHabitual * MARGEN_INGRESO ? ingreso - ingresoHabitual : 0;

  // Lo que ya tiene destino: gastos fijos y tarjetas del mes, pagados o no.
  const filas = countedFixedRows(fijos, tarjetas.statements, month);
  // ya: la parte del resumen que ya se contó: compra por compra, y los fijos que vinieron adentro.
  // deMas: los fijos que se sabe que van con esa tarjeta no están en «filas», así que no hay que descontarlos de lo reservado.
  const plasticos = tarjetas.cards.map((card) => {
    const { total, payment } = cardMonthSummary(tarjetas.items, tarjetas.statements, card.id, month, tarjetas.payments);
    const ya = yaSumadoDelResumen(movements, tarjetas.cards, card.id, month, total);
    const deMas = suma(fijosDelResumen(movements, card.id, month).filter((item) => !filas.some((row) => row.item.id === item.fijoDe?.fixedId)));
    return { total, pagada: Boolean(payment), ya, reservar: total - Math.max(0, ya - deMas) };
  });
  const reservado = filas.reduce((total, row) => total + row.amount, 0) + plasticos.reduce((total, entry) => total + entry.reservar, 0);
  const faltaPagar = filas.filter((row) => !row.paid).reduce((total, row) => total + row.amount, 0) + plasticos.filter((entry) => !entry.pagada).reduce((total, entry) => total + entry.total, 0);
  // Con los saldos de verdad, las compras con tarjeta todavía no salieron de la cuenta: hay que pagar el resumen entero.
  const yaDescontado = plata?.real ? 0 : plasticos.filter((entry) => !entry.pagada).reduce((total, entry) => total + entry.ya, 0);
  // Con los saldos cargados, lo que sobró ya está en las cuentas.
  const sobrante = plata?.real ? 0 : sobranteDe(month, movements, cobro, today);
  const disponible = loQueQueda(plata, available + sobrante);
  const apartado = plata && !plata.real ? plata.apartadoEsteMes : 0;
  // Con un plan aceptado, se reserva lo que pide el plan. Si no, el 10 % de la guía.
  const estados = goals.map((goal) => estadoDeMeta(goal, month));
  const conPlan = estados.some((item) => !item.completa && item.goal.plan && item.goal.plan.from <= month);
  const planDelMes = reservaDelMes(estados);
  const ahorroSugerido = conPlan ? ahorrado + planDelMes : Math.max(ahorrado, ingresoBase * AHORRO);

  // A quien empieza a mitad de mes y sin plan no se le pide el ahorro de un mes entero.
  const faltaAhorrar = conPlan || arranque === null ? Math.max(0, ahorroSugerido - ahorrado) : 0;

  // Cuánto conviene gastar en el día a día: lo que entra, menos lo reservado, menos el ahorro. Sin ingresos cargados, tu promedio.
  const porIngresos = ingresoBase > 0 ? Math.max(0, Math.floor(((ingresoBase + sobrante - reservado - ahorroSugerido - apartado) * diasUsados) / diasTotal / 1000) * 1000) : null;
  const limiteSugerido = porIngresos ?? (promedio !== null ? redondo(promedio) : null);
  const propio = limites.find((entry) => entry.category === DIA_A_DIA)?.amount ?? null;
  // Con los saldos cargados, nunca más de lo que hay: lo de las cuentas menos lo que falta pagar (y lo del plan de ahorro, si alcanza).
  const hay = plata?.real && !plata.sinCotizar ? plata.libre - faltaPagar : null;
  const tope = hay === null ? null : gastado + agendado + (hay > 0 && conPlan ? Math.max(0, hay - faltaAhorrar) : hay);
  const porSaldo = tope !== null && tope < (propio ?? limiteSugerido ?? Infinity);
  const limite = porSaldo ? Math.max(0, tope!) : propio ?? limiteSugerido;
  const limiteOrigen = porSaldo ? "saldo" : propio !== null ? "tuyo" : porIngresos !== null ? "ingresos" : limiteSugerido !== null ? "historial" : null;

  const queda = limite === null ? null : limite - gastado - agendado;
  const esperado = limite === null ? null : (limite * diaUsado) / diasUsados;
  // Los primeros días dicen poco: recién desde el quinto se proyecta a fin de mes.
  const proyeccion = diaUsado >= 5 ? gastado + agendado + (gastado / diaUsado) * (diasTotal - dia) : null;
  const estado = estadoDe(gastado, limite, diaUsado, diasUsados, agendado);

  // Límite automático de cada categoría: tu promedio, achicado si todos juntos no entran en lo que podés gastar este mes.
  const escala = limite !== null && promedio ? Math.min(1, Math.max(0.5, limite / promedio)) : 1;
  const ids = [...new Set([...diaADia.map((item) => item.category), ...limites.map((entry) => entry.category), ...anteriores.flatMap((past) => past.variables.map((item) => item.category))])].filter((id) => id !== DIA_A_DIA && id !== "ahorro");
  const categorias = ids.map((id): CategoriaAnalisis => {
    const total = suma(hastaHoy.filter((item) => item.category === id));
    const propioCategoria = limites.find((entry) => entry.category === id)?.amount ?? null;
    const media = promedioDe(anteriores.map((past) => suma(past.variables.filter((item) => item.category === id))));
    const mediaHoy = promedioDe(anteriores.map((past) => suma(past.alMismoDia.filter((item) => item.category === id))));
    const sugerido = media ? redondo(media * escala) : null;
    const tope = propioCategoria ?? sugerido;
    return {
      category: findCategory(categories, "gasto", id), gastado: total, limite: tope, limiteOrigen: propioCategoria !== null ? "tuyo" : sugerido !== null ? "auto" : null,
      promedio: media, habitualHoy: mediaHoy, sugerido, estado: estadoDe(total, tope, diaUsado, diasUsados, 0),
    };
  }).filter((entry) => entry.gastado > 0 || entry.limite !== null || (entry.promedio ?? 0) > 0).sort((a, b) => b.gastado - a.gastado || (b.promedio ?? 0) - (a.promedio ?? 0));

  // La guía de presupuesto con lo que pasó de verdad: lo gastado y lo que todavía falta pagar de fijos y tarjetas.
  const pendiente = [...filas.filter((row) => !row.paid).map((row) => ({ key: renglonDe(FIXED_EXPENSE_CATEGORY[row.item.category]), amount: row.amount })), ...plasticos.filter((entry) => !entry.pagada).map((entry) => ({ key: "deudas" as BudgetKey, amount: entry.total - entry.ya }))];
  const guia = guiaConPlan(conPlan && ingresoBase > 0 ? (ahorroSugerido / ingresoBase) * 100 : null).map((item): GuiaFila => {
    const gastadoAca = item.key === "ahorro" ? ahorrado : suma(gastos.filter((entry) => renglonDe(entry.category) === item.key));
    const porPagar = pendiente.filter((entry) => entry.key === item.key).reduce((total, entry) => total + entry.amount, 0);
    return { ...item, gastado: gastadoAca, porPagar, ideal: ingresoBase > 0 ? (ingresoBase * item.percentage) / 100 : null, parte: ingresoBase > 0 ? ((gastadoAca + porPagar) / ingresoBase) * 100 : null };
  });

  const base = {
    month, from, to, dia, diasTotal, diasQuedan, mesesComparados: anteriores.length, ingreso, ingresoBase, ingresoEstimado, ingresoHabitual, ingresoDeclarado, ingresoExtra, gastoTotal, ahorrado, ahorroSugerido, metas: estados, planDelMes, conPlan, faltaAhorrar, sobrante, saldo: plata?.real ? { total: plata.total - plata.sinCuenta, apartado: plata.apartado, sinCotizar: plata.sinCotizar } : null, disponible, faltaPagar, yaDescontado, reservado,
    gastado, agendado, limite, limiteOrigen, limiteSugerido, queda, esperado, proyeccion, promedio, habitualHoy, arranque, ajustado: anteriores.length > 0 && factorInflacion(inflacion, shiftMonth(month, -1), month) !== 1, estado, categorias, guia, consejos: consejosDe(guia, diaUsado, estados),
  } satisfies Omit<Analisis, "titulo" | "detalle" | "alertas">;
  return { ...base, ...titular(base), alertas: alertasDe(base, movements, hastaHoy, fijos, cobro, today, ingresosDelMes(delMes, ingresoHabitual), diaUsado) };
}

// El ingreso con el que se pasó de lo habitual: identifica «te entró un extra» para avisar una vez por cada uno.
function ingresosDelMes(delMes: Movement[], habitual: number) {
  let total = 0;
  return habitual > 0 ? delMes.filter((item) => item.type === "ingreso" && !esAhorro(item)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).filter((item) => { total += item.amount; return total > habitual * MARGEN_INGRESO; }).at(-1) ?? null : null;
}

// Hasta tres sugerencias, de la que más plata mueve a la que menos.
function consejosDe(guia: GuiaFila[], dia: number, metas: EstadoMeta[]) {
  const meta = metas.find((item) => item.falta > 0)?.goal.name;
  return guia.flatMap((fila) => {
    if (fila.ideal === null || fila.parte === null) return [];
    const diferencia = fila.gastado + fila.porPagar - fila.ideal;
    if (fila.key === "ahorro") return diferencia < 0 && dia >= 5 ? [{ peso: -diferencia, texto: meta ? "Para tu plan de «" + meta + "» te falta separar " + money(-diferencia) + " este mes." : "Para llegar al " + fila.percentage + " % de ahorro te falta separar " + money(-diferencia) + " este mes." }] : [];
    return diferencia > fila.ideal * 0.1 ? [{ peso: diferencia, texto: fila.label + " se lleva el " + Math.round(fila.parte) + " % de lo que entra y la guía dice " + fila.percentage + " %. Son " + money(diferencia) + " de más." }] : [];
  }).sort((a, b) => b.peso - a.peso).slice(0, 3).map((item) => item.texto);
}

// Para el foco al lado de la meta: cómo llegar, en pocos pasos y con los números de la persona.
// Solo nombra gastos que se pueden manejar: a nadie le sirve «reducí impuestos».
const MANEJABLES: BudgetKey[] = ["personal", "comida", "transporte", "deudas"];
export type Paso = { titulo: string; detalle: string };
export function pasosParaLlegar(data: Analisis, { goal, falta, nuevo }: EstadoMeta): Paso[] {
  const faltan = "Te faltan " + money(Math.max(0, goal.target - goal.saved));
  const fin = cortoDia(data.to);
  const pasos: Paso[] = [];
  const add = (titulo: string, detalle: string) => pasos.push({ titulo, detalle });

  if (!goal.plan) add("Ponele una fecha a tu meta", faltan + ". Con una fecha calculo cuánto separar por mes.");
  else if (nuevo) add("Ajustá el plan", faltan + ". Para llegar, separá " + textoDelPlan(nuevo) + ".");
  else if (data.month < goal.plan.from) add("Empezás en " + mesEnTexto(goal.plan.from), faltan + ". El plan es separar " + textoDelPlan(goal.plan) + ".");
  else if (falta > 0) add("Separá " + money(falta) + " este mes", faltan + " para llegar en " + mesEnTexto(goal.plan.due) + ".");
  else add("Este mes ya cumpliste", faltan + ". Seguí con " + money(goal.plan.monthly) + " por mes hasta " + mesEnTexto(goal.plan.due) + ".");

  const exceso = data.guia.flatMap((fila) => {
    const deMas = fila.ideal === null ? 0 : fila.gastado + fila.porPagar - fila.ideal;
    return MANEJABLES.includes(fila.key) && fila.ideal !== null && deMas > fila.ideal * 0.1 ? [{ fila, deMas }] : [];
  }).sort((a, b) => b.deMas - a.deMas)[0];
  if (data.ingresoBase === 0) add("Indicá tu ingreso mensual", "Con ese dato te muestro de dónde puede salir el dinero.");
  else if (exceso) add("Reducí gastos en " + exceso.fila.label.toLowerCase(), "Ahí va el " + Math.round(exceso.fila.parte ?? 0) + " % de tus ingresos y lo recomendado es " + exceso.fila.percentage + " %. Son " + money(exceso.deMas) + " de más.");
  else add("Mantené tus gastos como están", "Vienen dentro de lo recomendado para tus ingresos.");

  if (data.queda !== null && data.queda > 0) add("Podés gastar hasta " + money(data.queda), data.limiteOrigen === "ingresos" ? "Es lo que te queda hasta el " + fin + ", con el ahorro ya descontado." : data.limiteOrigen === "saldo" ? "Es lo que hay en tus cuentas hasta el " + fin + ", sin lo que falta pagar." : "Es lo que te queda de tu límite hasta el " + fin + ".");
  else if (data.queda !== null) add("Evitá gastos nuevos hasta el " + fin, "Ya usaste lo previsto para este mes.");
  return pasos;
}

// Compara lo gastado con lo que tocaría a esta altura del mes.
function estadoDe(gastado: number, limite: number | null, dia: number, diasTotal: number, agendado: number): Estado {
  if (limite === null) return "sin-datos";
  if (gastado + agendado > limite) return "mucho";
  if (limite === 0) return "bien";
  // Los primeros tres días una sola compra grande no dice nada: solo se avisa si ya se fue un cuarto del mes.
  if (dia <= 3) return gastado > limite * 0.25 ? "atencion" : "bien";
  const ritmo = gastado / ((limite * dia) / diasTotal);
  if (ritmo > 1.2) return "mucho";
  if (ritmo > 1.05) return "atencion";
  return ritmo < 0.7 ? "poco" : "bien";
}

function titular(data: Omit<Analisis, "titulo" | "detalle" | "alertas">) {
  const fin = cortoDia(data.to);
  if (data.limite === null) return { titulo: "Todavía me faltan datos", detalle: "Cargá tus ingresos del mes, o poné un límite, y te digo cuánto podés gastar este mes." };
  if (data.limiteOrigen === "saldo" && (data.queda ?? 0) <= 0) return { titulo: "No queda margen este mes", detalle: "Entre lo que hay en tus cuentas y lo que falta pagar, no sobra para gastar hasta el " + fin + "." };
  if (data.queda !== null && data.queda < 0) return { titulo: "Te pasaste del límite", detalle: "Gastaste " + money(-data.queda) + " más de lo que convenía. Lo que puedas dejar para después del " + fin + " te ayuda." };
  if (data.limite === 0) return { titulo: "No queda margen este mes", detalle: "Entre fijos, tarjetas y ahorro ya se va todo lo que entra. Cuidá cada gasto hasta el " + fin + "." };
  const podes = "Podés gastar " + money(data.queda ?? 0) + " hasta el " + fin + ".";
  if (data.arranque !== null && data.gastado === 0) return { titulo: "¡Arrancamos!", detalle: podes + " Cargá tus gastos y te voy avisando." };
  if (data.estado === "mucho") return { titulo: "Estás gastando mucho", detalle: "Vas " + money(data.gastado - (data.esperado ?? 0)) + " arriba de lo que tocaría a esta altura. " + podes };
  if (data.estado === "atencion") return { titulo: "Vas un poco por encima", detalle: podes };
  if (data.estado === "poco") return { titulo: "Estás gastando poco", detalle: "Vas " + money((data.esperado ?? 0) - data.gastado) + " abajo de lo previsto. " + podes };
  return { titulo: "Vas bien", detalle: podes };
}

const ORDEN: Tono[] = ["mal", "ojo", "info", "bien"];

function alertasDe(data: Omit<Analisis, "titulo" | "detalle" | "alertas">, movements: Movement[], hastaHoy: Movement[], fijos: FixedRowView[], cobro: Cobro | null | undefined, today: string, extra: Movement | null, diaUsado: number): Alerta[] {
  const alertas: Alerta[] = [];
  const add = (clave: string, tono: Tono, titulo: string, detalle: string, enlace: string) => alertas.push({ clave, tono, titulo, detalle, enlace });
  const fin = cortoDia(data.to);
  // La meta que se sigue este mes: la que tiene la fecha más cercana.
  const meta = data.metas.filter((item) => item.goal.plan && !item.completa && item.falta > 0).sort((a, b) => a.goal.plan!.due.localeCompare(b.goal.plan!.due))[0] as EstadoMeta | undefined;
  const cuida = meta ? " Así peligra lo de «" + meta.goal.name + "»." : "";

  if (data.saldo === null && data.ingreso > 0 && data.disponible < 0) add("negativo", "mal", data.sobrante > 0 ? "Gastaste más de lo que tenías" : "Gastaste más de lo que entró", "Este mes salieron " + money(-data.disponible) + (data.sobrante > 0 ? " más de los que tenías entre lo que entró y lo que te había sobrado." : " más de los que entraron."), "/movimientos");
  else if ((data.saldo !== null || data.ingreso > 0) && !data.saldo?.sinCotizar && data.faltaPagar > 0 && data.disponible < data.faltaPagar - data.yaDescontado) add("no-alcanza", "mal", "No te alcanza para lo que falta pagar", "Te quedan " + money(data.disponible) + " y faltan pagar " + money(data.faltaPagar - data.yaDescontado) + " de fijos y tarjetas" + (data.yaDescontado > 0 ? ", sin contar las compras que ya se descontaron." : "."), "/gastos-fijos");

  if (data.limiteOrigen !== "saldo" && data.queda !== null && data.queda < 0) add("limite", "mal", "Te pasaste del límite del mes", "Llevás " + money(data.gastado + data.agendado) + " en el día a día y el límite era " + money(data.limite ?? 0) + "." + cuida, "/asistente");
  else if (data.estado === "mucho" && data.proyeccion !== null && data.limite !== null && data.proyeccion > data.limite) add("ritmo", "ojo", "A este ritmo no llegás al " + fin, "Terminarías el mes en " + money(data.proyeccion) + ", " + money(data.proyeccion - data.limite) + " arriba del límite." + cuida, "/asistente");

  for (const entry of data.categorias) {
    const nombre = entry.category.name;
    if (entry.limite !== null && entry.limiteOrigen === "tuyo") {
      const parte = entry.gastado / entry.limite;
      if (parte > 1) add("cat-100:" + entry.category.id, "mal", "Te pasaste en " + nombre, "Gastaste " + money(entry.gastado) + " y tu límite era " + money(entry.limite) + ".", "/asistente");
      else if (parte === 1) add("cat-80:" + entry.category.id, "ojo", "Llegaste al límite en " + nombre, "Ya usaste los " + money(entry.limite) + " del mes.", "/asistente");
      else if (parte >= 0.8 && data.diasQuedan > 3) add("cat-80:" + entry.category.id, "ojo", "Te queda poco en " + nombre, "Usaste el " + Math.round(parte * 100) + " % y faltan " + data.diasQuedan + " días. Te quedan " + money(entry.limite - entry.gastado) + ".", "/asistente");
    } else if (entry.limite !== null && data.promedio && entry.gastado > entry.limite && entry.gastado - entry.limite > data.promedio * 0.05) {
      add("cat-auto:" + entry.category.id, "ojo", nombre + ": ya gastaste lo de todo el mes", "Llevás " + money(entry.gastado) + " y lo que te conviene por mes es " + money(entry.limite) + ".", "/asistente");
    } else if (entry.habitualHoy && data.dia >= 5 && data.promedio && entry.gastado > entry.habitualHoy * 1.4 && entry.gastado - entry.habitualHoy > data.promedio * 0.05) {
      add("cat-mas:" + entry.category.id, "ojo", nombre + ": más que de costumbre", "Llevás " + money(entry.gastado) + ". Otros meses, a esta altura, ibas por " + money(entry.habitualHoy) + (data.ajustado ? " a precios de hoy." : "."), "/asistente");
    }
  }

  if (extra && data.ingresoExtra > 0) {
    const abierta = data.metas.filter((item) => item.goal.plan && !item.completa).sort((a, b) => a.goal.plan!.due.localeCompare(b.goal.plan!.due))[0]?.goal;
    const faltan = abierta ? abierta.target - abierta.saved : 0;
    const desde = abierta?.plan && abierta.plan.from > data.month ? abierta.plan.from : data.month;
    add("extra:" + extra.id, "bien", "Te entró un ingreso extra: " + money(data.ingresoExtra), !abierta?.plan ? "Es más de lo que suele entrar. Buen momento para separar una parte."
      : data.ingresoExtra >= faltan ? "Con " + money(faltan) + " completás «" + abierta.name + "»."
      : "Si lo separás para «" + abierta.name + "», te queda en " + money(planPara(faltan - data.ingresoExtra, desde, abierta.plan.due).monthly) + " por mes.", "/ahorro");
  }
  if (data.ingresoDeclarado !== null && data.ingreso > 0 && data.ingreso < data.ingresoDeclarado * 0.8 && !data.ingresoEstimado) add("ingreso-menos", "info", "Este mes entró menos", "Entraron " + money(data.ingreso) + " y habías dicho unos " + money(data.ingresoDeclarado) + ". Ajusté tu límite a lo que entró.", "/asistente");

  for (const item of data.metas) {
    const { goal } = item;
    if (item.completa) { if (goal.ultimo && goal.ultimo >= data.from) add("meta-lista:" + goal.id, "bien", "¡Llegaste a «" + goal.name + "»!", "Juntaste los " + money(goal.target) + ".", "/ahorro"); continue; }
    if (!goal.plan) continue;
    if (item.nuevo) add("meta-atras:" + goal.id, "ojo", "«" + goal.name + "»: hay que ajustar el plan", item.nuevo.due === goal.plan.due ? "Para llegar en " + mesEnTexto(goal.plan.due) + " ahora son " + money(item.nuevo.monthly) + " por mes." : "Llegó la fecha y faltan " + money(goal.target - goal.saved) + ". Con el mismo ritmo llegás en " + mesEnTexto(item.nuevo.due) + ".", "/ahorro");
    // Se recuerda cuando ya entró la plata, o si pasó un tercio del mes.
    else if (item.falta > 0 && (data.dia >= data.diasTotal / 3 || (data.ingreso > 0 && !data.ingresoEstimado))) add("meta-mes:" + goal.id, "info", "Separá " + money(item.falta) + " para «" + goal.name + "»", "Es lo de este mes para llegar en " + mesEnTexto(goal.plan.due) + ".", "/ahorro");
  }

  // Un gasto suelto que pesa mucho en el mes (de los últimos tres días).
  const grande = data.limite ? hastaHoy.filter((item) => dias(item.date, today) <= 2 && item.amount >= data.limite! * 0.2).sort((a, b) => b.amount - a.amount)[0] : undefined;
  if (grande && data.limite) add("grande:" + grande.id, "ojo", "Un gasto grande: " + money(grande.amount), grande.description + " se llevó el " + Math.round((grande.amount / data.limite) * 100) + " % de lo que tenías para el mes.", "/movimientos");

  for (const row of fijos.filter((entry) => !entry.paid && entry.amount > 0)) {
    const due = dueDateIn(data.month, row.item.dueDay, cobro);
    const faltan = dias(today, due);
    if (faltan >= 0 && faltan <= 2) add("vence:" + row.item.id, "ojo", row.item.name + " vence " + (faltan === 0 ? "hoy" : faltan === 1 ? "mañana" : "en 2 días"), "Son " + money(row.amount) + ". Si ya lo pagaste, marcalo.", "/gastos-fijos");
    else if (faltan < 0 && faltan >= -10) add("vencio:" + row.item.id, "mal", row.item.name + " venció el " + cortoDia(due), "Figura sin pagar (" + money(row.amount) + "). Si ya lo pagaste, marcalo.", "/gastos-fijos");
  }

  const revisar = movements.filter(needsReview);
  if (revisar.length > 0) add("revisar", "info", revisar.length === 1 ? "Hay un movimiento sin confirmar" : "Hay " + revisar.length + " movimientos sin confirmar", "Suman " + money(suma(revisar)) + " y no están en estas cuentas hasta que los confirmes.", "/movimientos");
  if (data.estado === "poco" && diaUsado >= 10 && data.esperado !== null) add("poco", "bien", "Tenés margen para ahorrar", "Si seguís así, podés separar unos " + money(Math.floor((data.esperado - data.gastado) / 1000) * 1000) + " este mes.", "/ahorro");
  return alertas.sort((a, b) => ORDEN.indexOf(a.tono) - ORDEN.indexOf(b.tono));
}

// Qué alerta mandar al celular: la más importante de las que todavía no se mandaron este mes. Primero lo que está mal,
// después las buenas noticias que se enfrían (un ingreso extra, una meta cumplida), lo que conviene cuidar y el recordatorio de la meta.
// Los vencimientos quedan afuera (ya tienen su propio aviso) y lo que no es urgente se ve al abrir la app.
export function alertaParaAvisar(data: Analisis, enviadas: ReadonlySet<string>) {
  const turno = ({ tono, clave }: Alerta) => (/^(vence|vencio):/.test(clave) ? -1 : tono === "mal" ? 0 : /^(extra|meta-lista):/.test(clave) ? 1 : tono === "ojo" ? 2 : clave.startsWith("meta-mes:") ? 3 : -1);
  return data.alertas.filter((alerta) => turno(alerta) >= 0 && !enviadas.has(data.month + "|" + alerta.clave)).sort((a, b) => turno(a) - turno(b))[0] ?? null;
}

// Lo que ve la IA: totales y nombres de categorías. Nunca con quién fue una transferencia, ni CBU, notas, fotos o lugares.
export function resumenParaIA(data: Analisis, { fijos, movements: todos, tarjetas, cobro, today }: Pick<Entrada, "fijos" | "movements" | "tarjetas" | "cobro" | "today">) {
  const movements = ordenarPagos(todos, tarjetas.cards, tarjetas.statements, cobro);
  const n = (value: number | null) => (value === null ? null : Math.round(value));
  const mayores = movements.filter((item) => counts(item) && item.type === "gasto" && !esAhorro(item) && item.date <= today && inCycle(item.date, data.month, cobro)).sort((a, b) => b.amount - a.amount).slice(0, 10);
  const nombre = (item: Movement) => (item.source === "fijo" ? "Gasto fijo" : item.source === "tarjeta" ? "Tarjeta" : data.categorias.find((entry) => entry.category.id === item.category)?.category.name ?? "Otros");
  return {
    hoy: today, mes: monthLabel(data.month), desde: data.from, hasta: data.to, dia_del_mes: data.dia, dias_que_quedan_contando_hoy: data.diasQuedan,
    resumen: data.titulo + ". " + data.detalle,
    ingresos: { este_mes: n(data.ingreso), base_para_el_limite: n(data.ingresoBase), es_estimado: data.ingresoEstimado, habitual_por_mes: n(data.ingresoHabitual), habitual_segun: data.ingresoDeclarado !== null ? "lo que dijo la persona" : "promedio de meses anteriores", extra_este_mes: n(data.ingresoExtra) },
    empezo_a_usar_la_app_este_mes_el: data.arranque,
    gasto_total_del_mes: n(data.gastoTotal), disponible_ahora: n(data.disponible), disponible_segun: data.saldo ? "los saldos de sus cuentas, sin lo apartado" + (data.saldo.sinCotizar ? " y sin contar sus dólares, porque no llegó la cotización" : "") : (data.sobrante > 0 ? "lo que le había sobrado del mes anterior más " : "") + "ingresos menos gastos y menos lo que separó para ahorrar este mes",
    ...(data.sobrante > 0 ? { le_sobro_del_mes_anterior: n(data.sobrante) } : {}),
    ...(data.saldo ? { saldo_de_sus_cuentas: n(data.saldo.total), apartado_como_reserva: n(data.saldo.apartado) } : {}), fijos_y_tarjetas_del_mes: n(data.reservado), falta_pagar_de_fijos_y_tarjetas: n(data.faltaPagar), de_eso_ya_descontado_compra_por_compra: n(data.yaDescontado),
    dia_a_dia: {
      aclaracion: "gastos sin contar fijos, tarjetas ni ahorro", gastado: n(data.gastado), ya_cargado_a_futuro: n(data.agendado), limite_del_mes: n(data.limite),
      limite_puesto_por: data.limiteOrigen === "tuyo" ? "la persona" : data.limiteOrigen === "ingresos" ? "sugerido: ingresos menos fijos, tarjetas y ahorro" : data.limiteOrigen === "historial" ? "sugerido: promedio de meses anteriores" : data.limiteOrigen === "saldo" ? "lo que hay en sus cuentas menos lo que falta pagar" : null,
      puede_gastar_hasta_fin_de_mes: n(data.queda), tocaria_llevar_gastado: n(data.esperado), proyeccion_a_fin_de_mes: n(data.proyeccion),
      promedio_meses_anteriores: n(data.promedio), promedio_a_esta_altura: n(data.habitualHoy), meses_comparados: data.mesesComparados, promedios_a_precios_de_hoy: data.ajustado,
    },
    ahorro: { separado_este_mes: n(data.ahorrado), sugerido_este_mes: n(data.ahorroSugerido), falta_separar_este_mes: n(data.faltaAhorrar), metas: data.metas.slice(0, 8).map(({ goal, falta, atraso, nuevo }) => ({
      nombre: goal.name.slice(0, 40), objetivo: n(goal.target), juntado: n(goal.saved), falta_en_total: n(Math.max(0, goal.target - goal.saved)), plan_aceptado: goal.plan ? { para: goal.plan.due, separa_desde: goal.plan.from, por_mes: goal.plan.monthly, falta_separar_este_mes: n(falta), atrasado: n(atraso), para_llegar_igual_por_mes: nuevo?.due === goal.plan.due ? nuevo.monthly : null } : null,
    })) },
    categorias: data.categorias.slice(0, 15).map((entry) => ({ nombre: entry.category.name.slice(0, 40), gastado: n(entry.gastado), limite: n(entry.limite), limite_puesto_por: entry.limiteOrigen === "tuyo" ? "la persona" : entry.limiteOrigen === "auto" ? "el asistente" : null, promedio_mensual: n(entry.promedio), promedio_a_esta_altura: n(entry.habitualHoy) })),
    guia_de_presupuesto: data.guia.map((fila) => ({ renglon: fila.label, porcentaje_guia: fila.percentage, porcentaje_real: n(fila.parte), monto_guia: n(fila.ideal), gastado_y_por_pagar: n(fila.gastado + fila.porPagar) })),
    gastos_fijos: fijos.slice(0, 20).map((row) => ({ nombre: row.item.name.slice(0, 40), monto: n(row.amount), vence: dueDateIn(data.month, row.item.dueDay, cobro), pagado: row.paid })),
    gastos_mas_grandes: mayores.map((item) => ({ que: sinNombres(item), monto: n(item.amount), categoria: nombre(item), fecha: item.date, ...(item.compartido ? { compartido: true, pago_en_total: n(plenoDe(item)) } : {}) })),
    alertas: data.alertas.filter((alerta) => !alerta.clave.startsWith("grande:")).map((alerta) => alerta.titulo + ": " + alerta.detalle),
  };
}

// «Transferencia a Juan Pérez» → «Transferencia»: el nombre de otra persona no sale de la app.
export const sinNombres = (item: Movement) => (item.category === "transferencias" || item.counterpartyName || item.counterpartyRef || /transfer/i.test(item.description) ? "Transferencia" : item.description.slice(0, 60));

export const preguntasPara = (data: Analisis) => ["¿Cómo vengo este mes?", "¿En qué puedo recortar?", data.metas.some((item) => item.goal.plan && !item.completa) ? "¿Cómo llego a mi meta?" : "¿Cuánto me conviene ahorrar?"];
export const MAX_PREGUNTA = 500;

export function errorDelAsistente(code?: string) {
  if (code === "permiso") return "Primero activá las respuestas con IA.";
  if (code === "tope") return "Llegaste al máximo de preguntas por hoy. Mañana seguimos.";
  if (code === "ocupada") return "La IA está con muchos pedidos. Probá en un minuto.";
  if (code === "ia-apagada") return "Las respuestas con IA todavía no están configuradas en el servidor.";
  return "No pude responder. Probá de nuevo en un rato.";
}
