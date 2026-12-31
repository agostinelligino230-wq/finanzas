// Empezar de cero, el último día hábil con feriados y las categorías nuevas. Datos inventados.
import test from "node:test";
import assert from "node:assert/strict";
import { analizar } from "../shared/asistente";
import { DEFAULT_CATEGORIES, todasLasCategorias, type Category } from "../shared/categorias";
import { cobroFromRow, currentCycle, cycleRange, diaDeCobro, type Cobro } from "../shared/cobro";
import { compararConElAnterior } from "../shared/comparar";
import { daysAgoISO, elDia, shiftMonth, todayISO } from "../shared/format";
import { fromRow, loQueSeLee, monthTotals, rereadText, type Movement, type MovementRow, type NewMovement } from "../shared/movimientos";
import { acumuladoDe, ahorroDeHoy, ajustarAhorro, corregirSobrante, empezarEn, ofrecerReinicio, sobranteDe, sueldoAdelantado, textoDeAhorro, textoDelAdelantado, veniaDeAntes } from "../shared/reinicio";
import { categoriasPara } from "../shared/repaso";
import { diaDelSueldo, plataDe, separados, separarPara } from "../shared/saldos";

const ULTIMO: Cobro = { dia: null, ultimoHabil: true };
let numero = 0;
const mov = (movement_date: string, amount: number, extra: Partial<MovementRow> = {}): Movement => fromRow({
  id: "m" + ++numero, description: "Prueba", amount, category: "comida", movement_type: "gasto", movement_date, paid: true, created_at: movement_date + "T15:00:00Z", source: null, trust: "manual", ...extra,
});
const entra = (date: string, amount: number, extra: Partial<MovementRow> = {}) => mov(date, amount, { movement_type: "ingreso", category: "salario", ...extra });
const guardado = (item: NewMovement) => mov(item.date, item.amount, { movement_type: item.type, category: item.category, source: item.source, account: item.account, currency: item.currency, original_amount: item.original, exchange_rate: item.rate, excluded: item.excluded });

test("el último día hábil esquiva fines de semana, Carnaval y Viernes Santo", () => {
  const casos = { "2026-10": "2026-10-30", "2026-12": "2026-12-31", "2027-01": "2027-01-29", "2027-02": "2027-02-26", "2027-05": "2027-05-31", "2028-02": "2028-02-25", "2029-03": "2029-03-29", "2024-03": "2024-03-28" };
  for (const [month, day] of Object.entries(casos)) assert.equal(diaDeCobro(month, ULTIMO), day);
  assert.deepEqual(cycleRange("2027-01", ULTIMO), { from: "2026-12-31", to: "2027-01-28" });
  assert.deepEqual(cycleRange("2028-03", ULTIMO), { from: "2028-02-25", to: "2028-03-30" });
});

test("con el último día hábil, los meses van pegados y cada día cae en uno solo", () => {
  let month = "2026-01";
  for (let i = 0; i < 60; i++, month = shiftMonth(month, 1)) {
    const { from, to } = cycleRange(month, ULTIMO);
    assert.equal(new Date(Date.parse(to) + 86400000).toISOString().slice(0, 10), cycleRange(shiftMonth(month, 1), ULTIMO).from);
    assert.deepEqual([currentCycle(ULTIMO, from), currentCycle(ULTIMO, to)], [month, month]);
  }
});

const HOY = "2027-01-10";
const diciembre = [entra("2026-12-05", 900_000), mov("2026-12-20", 700_000)];
const enero = [entra("2026-12-31", 1_000_000), mov("2027-01-05", 300_000)];
const con = (sobrante: number): Cobro => ({ ...ULTIMO, reinicio: empezarEn("2027-01", sobrante) });

test("lo que sobró suma en el mes en que se empieza y pasa solo al siguiente", () => {
  const todos = [...diciembre, ...enero];
  assert.equal(sobranteDe("2027-01", todos, ULTIMO, HOY), 0);
  assert.equal(sobranteDe("2027-01", todos, con(150_000), HOY), 150_000);
  assert.equal(sobranteDe("2026-12", todos, con(150_000), HOY), 0);
  assert.equal(sobranteDe("2027-02", todos, con(150_000), HOY), 0, "un mes que no llegó no muestra nada");
  assert.equal(sobranteDe("2027-02", todos, con(150_000), "2027-02-03"), 850_000);
  // Si en enero se gastó de más, febrero arranca en cero y no en rojo.
  assert.equal(sobranteDe("2027-02", [...todos, mov("2027-01-20", 2_000_000)], con(150_000), "2027-02-03"), 0);
  // Corregir febrero no toca enero.
  const corregido: Cobro = { ...ULTIMO, reinicio: corregirSobrante(con(150_000).reinicio!, "2027-02", 500_000) };
  assert.deepEqual([sobranteDe("2027-01", todos, corregido, "2027-02-03"), sobranteDe("2027-02", todos, corregido, "2027-02-03")], [150_000, 500_000]);
  assert.equal(acumuladoDe(todos, con(150_000), HOY), 850_000);
  assert.equal(acumuladoDe(todos, ULTIMO, HOY), 900_000);
});

test("Pris cuenta lo que sobró y no compara con los meses de antes", () => {
  const viejos = ["2026-10", "2026-11"].flatMap((month) => [entra(month + "-02", 800_000), mov(month + "-10", 600_000)]);
  const movements = [...viejos, ...diciembre, ...enero];
  const correr = (cobro: Cobro, plata: ReturnType<typeof plataDe> | null = null) => analizar({ movements, categories: DEFAULT_CATEGORIES, fijos: [], tarjetas: { cards: [], items: [], statements: [], payments: [] }, limites: [], cobro, inflacion: null, today: HOY, plata });
  const antes = correr(ULTIMO), despues = correr(con(150_000));
  assert.deepEqual([antes.disponible, antes.sobrante, antes.mesesComparados > 0], [700_000, 0, true]);
  assert.deepEqual([despues.disponible, despues.sobrante, despues.mesesComparados, despues.promedio, despues.arranque], [850_000, 150_000, 0, null, null]);
  assert.equal(despues.limite! - antes.limite!, 150_000);
  assert.equal(compararConElAnterior(movements, "2027-01", ULTIMO, HOY).ingresos !== null, true);
  assert.deepEqual(compararConElAnterior(movements, "2027-01", con(0), HOY), { ingresos: null, gastos: null, contra: compararConElAnterior(movements, "2027-01", ULTIMO, HOY).contra });
  // Con los saldos cargados, lo que sobró ya está en las cuentas: no se suma otra vez.
  const plata = plataDe([{ provider: "uala", currency: "ARS", saldo: 400_000, saldoAl: "2027-01-09T12:00:00Z", apartado: 0, apartadoAl: null }], movements, { today: HOY, cobro: con(150_000), dolar: null });
  assert.deepEqual([correr(con(150_000), plata).disponible, correr(con(150_000), plata).sobrante], [400_000, 0]);
});

test("se ofrece los primeros días del mes, a quien nunca dijo con cuánto arrancó", () => {
  assert.equal(ofrecerReinicio(ULTIMO, "2026-12-31"), "2027-01");
  assert.equal(ofrecerReinicio(ULTIMO, "2027-01-09"), "2027-01");
  assert.equal(ofrecerReinicio(ULTIMO, "2027-01-15"), null);
  assert.equal(ofrecerReinicio(ULTIMO, "2026-12-29"), null);
  assert.equal(ofrecerReinicio(con(0), "2027-01-02"), null);
  // A quien recién empieza no se le habla de lo de antes ni se le vuelve a preguntar qué día cobra.
  assert.deepEqual([veniaDeAntes(diciembre, "2027-01", ULTIMO), veniaDeAntes(enero, "2027-01", ULTIMO), veniaDeAntes([], "2027-01", ULTIMO)], [true, false, false]);
});

test("lo ahorrado de antes queda aparte sin restar de lo que entró en ningún mes", () => {
  const cobroUsd = entra("2026-12-05", 1_700_000, { source: "wallbit", currency: "USD", original_amount: 1_000, exchange_rate: 1_700 });
  const lineas = [{ provider: "wallbit", currency: "USD" as const, monto: 300 }, { provider: "uala", currency: "ARS" as const, monto: 80_000 }];
  const { nuevos, falta } = ajustarAhorro(lineas, [cobroUsd, ...enero], [], "2027-01", con(0), {});
  assert.equal(falta, null);
  assert.deepEqual(nuevos.map((item) => [item.date, item.amount, item.original ?? null]), [["2026-12-31", 510_000, 300], ["2026-12-31", 80_000, null]]);
  const todos = [cobroUsd, ...enero, ...nuevos.map(guardado)];
  assert.equal(monthTotals(todos, "2027-01", con(0)).available, 700_000);
  assert.deepEqual([monthTotals(todos, "2026-12", con(0)).available, monthTotals(todos, "2026-12", con(0)).savings], [1_700_000, 0]);
  assert.deepEqual(separados(todos).map((entry) => entry.monto), [300, 80_000]);
  assert.equal(textoDeAhorro(ahorroDeHoy(todos, [])), "Tenés US$\u00a0300 y $\u00a080.000 aparte.");
  assert.equal(textoDeAhorro([]), "");
  // Con los saldos cargados, lo ahorrado se descuenta de lo que hay en la cuenta.
  const cuenta = { provider: "uala", currency: "ARS" as const, saldo: 400_000, saldoAl: "2027-01-09T12:00:00Z", apartado: 0, apartadoAl: null };
  assert.equal(plataDe([cuenta], todos, { today: HOY, cobro: con(0), dolar: null })?.libre, 320_000);
  // Volver a pasar por la misma pantalla sin cambiar nada no anota nada.
  assert.deepEqual(ajustarAhorro(ahorroDeHoy(todos, []), todos, [], "2027-01", con(0), {}).nuevos, []);
  // Corregir para abajo, y sacar una cuenta entera.
  const menos = ajustarAhorro([{ provider: "wallbit", currency: "USD", monto: 250 }], todos, [], "2027-01", con(0), {}).nuevos;
  assert.deepEqual(menos.map((item) => [item.type, item.amount]), [["ingreso", 85_000], ["ingreso", 80_000]]);
  assert.equal(monthTotals([...todos, ...ajustarAhorro([], todos, [], "2027-01", con(0), {}).nuevos.map(guardado)], "2027-01", con(0)).available, 700_000);
  // Lo que se separó este mes y ya no está vuelve a lo que queda; lo de antes, no.
  const separado = guardado(separarPara({ provider: "uala", currency: "ARS", monto: 50_000, rate: null, date: "2027-01-04" }));
  const conSeparado = [...todos, separado];
  assert.equal(monthTotals(conSeparado, "2027-01", con(0)).available, 650_000);
  const nada = ajustarAhorro([{ provider: "wallbit", currency: "USD", monto: 300 }], conSeparado, [], "2027-01", con(0), {}).nuevos;
  assert.deepEqual(nada.map((item) => [item.type, item.amount, Boolean(item.excluded)]), [["ingreso", 50_000, false], ["ingreso", 80_000, true]]);
  const final = [...conSeparado, ...nada.map(guardado)];
  assert.deepEqual([monthTotals(final, "2027-01", con(0)).available, separados(final).map((entry) => entry.monto)], [700_000, [300]]);
  // Una moneda que nunca entró se toma al cambio de hoy; si no llegó, se avisa.
  const euros = [{ provider: "wallbit", currency: "EUR" as const, monto: 100 }];
  assert.equal(ajustarAhorro(euros, enero, [], "2027-01", con(0), {}).falta, "EUR");
  assert.equal(ajustarAhorro(euros, enero, [], "2027-01", con(0), { EUR: 1_900 }).nuevos[0].amount, 190_000);
});

test("el reinicio se lee de los ajustes; sin la migración, no hay", () => {
  assert.deepEqual(cobroFromRow({ pay_day: null, pay_last_business_day: true, start_month: "2027-01", leftovers: { "2027-01": 5 } }).reinicio, { month: "2027-01", sobrantes: { "2027-01": 5 } });
  assert.equal(cobroFromRow({ pay_day: 5, pay_last_business_day: false }).reinicio, null);
});

test("las categorías nuevas se sugieren solas y no pisan las que creó la persona", () => {
  const sugerida = (description: string) => categoriasPara(mov("2027-01-05", 9_000, { description, category: "otro" }), [], DEFAULT_CATEGORIES).sugerida;
  assert.deepEqual(["PedidosYa", "Hamburguesería del centro", "Cervecería del puerto", "Bar La Esquina", "Netflix", "Veterinaria San Roque", "Peluquería Lola", "Barbería El Corte", "Prestobarba"].map(sugerida), ["comida-rapida", "comida-rapida", "salidas", "salidas", "suscripciones", "mascotas", "cuidado", "cuidado", null]);
  const propia: Category = { id: "c:1", name: "comida rapida", kind: "gasto", icon: "Tag", color: "#000000", custom: true };
  const lista = todasLasCategorias([propia]);
  assert.deepEqual([lista.filter((item) => /comida r/i.test(item.name)).map((item) => item.id), lista.length], [["c:1"], DEFAULT_CATEGORIES.length]);
  assert.equal(new Set(DEFAULT_CATEGORIES.map((item) => item.kind + item.id)).size, DEFAULT_CATEGORIES.length);
});

test("el sueldo que llega unos días antes de que empiece su mes no suma todavía, y se avisa desde cuándo", () => {
  const dia5: Cobro = { dia: 5, ultimoHabil: false };
  const pase = entra(diaDelSueldo("2026-12-30", dia5), 1_200_000, { own_transfer: true, source: "bna", created_at: "2026-12-30T15:00:00Z" });
  const movements = [...diciembre, pase];
  assert.deepEqual(sueldoAdelantado(movements, "2026-12", dia5), { monto: 1_200_000, desde: "2027-01-05" });
  assert.equal(textoDelAdelantado(sueldoAdelantado(movements, "2026-12", dia5)!, "2026-12").replace(/\u00a0/g, " "), "Ya entró tu sueldo de enero: $ 1.200.000. Suma desde el 5/1.");
  assert.equal(sueldoAdelantado(movements, "2027-01", dia5), null);
  assert.equal(sueldoAdelantado([...diciembre, entra("2027-01-05", 50_000)], "2026-12", dia5), null); // Cargado a mano con fecha futura: todavía no entró.
});

test("los textos dicen desde cuándo se lee de verdad, y el día sin «el ayer»", () => {
  assert.equal(loQueSeLee("2026-11-01"), "desde el 31/12");
  assert.equal(loQueSeLee("2026-12-30"), "desde el 31/12");
  assert.equal(loQueSeLee("2026-12-31"), "de los últimos 60 días");
  assert.equal(rereadText({}), "Listo: releímos tus avisos " + loQueSeLee() + " y estaba todo al día.");
  assert.equal(rereadText({ movimientos: 1, corregidos: 2 }), "Listo: releímos tus avisos " + loQueSeLee() + ". 1 movimiento nuevo y 2 corregidos.");
  assert.equal(elDia(todayISO()), "hoy");
  assert.equal(elDia(daysAgoISO(1)), "ayer");
  assert.match(elDia("2020-10-29"), /^el 29 oct/);
});
