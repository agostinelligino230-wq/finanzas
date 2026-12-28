// Los números que tienen que dar exactos: un pago suma una sola vez, el saldo de cada cuenta y lo apartado. Todo con datos inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { analizar } from "../shared/asistente";
import { DEFAULT_CATEGORIES } from "../shared/categorias";
import type { Cobro } from "../shared/cobro";
import { fixedRowsFor, type Fixed } from "../shared/fijos";
import { monthTotals, counts, fromRow, isListed, type Movement, type MovementRow } from "../shared/movimientos";
import { conCambio, preguntasDe, type DatosDePreguntas } from "../shared/preguntas";
import { AJUSTE, conDestino, corregirSaldo, cuentasQueFaltan, diaDelSueldo, loQueQueda, notaDeLoQueQueda, plataDe, saldoDe, type Cuenta } from "../shared/saldos";
import type { CardStatement, CreditCard, StatementLine } from "../shared/tarjetas";
import { dudasDePago, NINGUNO, notaDelFijo, ordenarPagos, pendientesConPago } from "../shared/un-pago";
import { notaDelPago } from "../shared/compras-tarjeta";

let n = 0;
const fila = (row: Partial<MovementRow>): Movement => fromRow({ id: "m" + ++n, description: "Gasto", amount: 1000, category: "otro", movement_type: "gasto", movement_date: "2026-12-10", paid: true, created_at: (row.movement_date ?? "2026-12-10") + "T15:00:00Z", trust: "verified", ...row });
const transferencia = (date: string, amount: number, a = "Alex Prueba", extra: Partial<MovementRow> = {}) => fila({ description: "Transferencia a " + a, amount, category: "transferencias", movement_date: date, source: "uala", counterparty_name: a, ...extra });
const pagado = (name: string, date: string, amount: number, extra: Partial<MovementRow> = {}) => fila({ description: name, amount, category: "hogar", movement_date: date, source: "fijo", trust: "manual", external_id: "fijo:" + name + ":2026-12", ...extra });
const tarjeta: CreditCard = { id: "t1", name: "Visa", color: "#000000", dueDay: 10, provider: "santander" };
const resumen = (lines: [string, number][], total: number, month = "2026-12"): CardStatement => ({ id: "r1", cardId: "t1", month, total, totalUsd: 0, dueDate: month + "-10", paid: false, source: "pdf", closingDate: null, minPayment: null, lines: lines.map(([description, amount]): StatementLine => ({ date: "2026-11-15", description, amount, currency: "ARS", kind: "consumo" })) });
const pagoDelResumen = (amount: number) => fila({ description: "Tarjeta Visa", amount, category: "tarjeta", source: "tarjeta", external_id: "tarjeta:t1:2026-12", trust: "manual" });
const gastos = (list: Movement[]) => monthTotals(list, "2026-12").expense;
const HOY = "2026-12-20";
const fijo = (name: string, amount: number): Fixed => ({ id: name, name, amount, category: "alquiler", dueDay: 10, startMonth: null, endMonth: null, provider: null, icon: null, color: null, currency: "ARS", paymentMethod: null, cardId: null, reminderDays: null, variable: false, note: null });

test("la transferencia con la que se pagó un fijo suma una sola vez, y se puede deshacer", () => {
  const f = pagado("Bicicleta", "2026-12-10", 123_000);
  const t = transferencia("2026-12-10", 123_000);
  const lista = ordenarPagos([f, t], [], []);
  assert.equal(gastos(lista), 123_000);
  assert.equal(lista[1].mismoQue?.nombre, "Bicicleta");
  assert.ok(!counts(lista[1]) && isListed(lista[1]));
  assert.match(notaDelFijo(lista[1]), /pago de Bicicleta/);
  assert.equal(gastos(ordenarPagos([{ ...f, pagoCon: NINGUNO }, t], [], [])), 246_000);
  // Pasarla dos veces da lo mismo.
  assert.deepEqual(ordenarPagos(lista, [], []), lista);
});

test("con dos transferencias iguales no adivina: pregunta, y la respuesta manda", () => {
  const f = pagado("Clases", "2026-12-10", 50_000);
  const a = transferencia("2026-12-09", 50_000, "Uno");
  const b = transferencia("2026-12-11", 50_000, "Dos");
  assert.equal(gastos(ordenarPagos([f, a, b], [], [])), 150_000);
  const [duda] = dudasDePago([f, a, b], [], [], HOY);
  assert.equal(duda.opciones.length, 2);
  const lista = ordenarPagos([{ ...f, pagoCon: "mov:" + b.id }, a, b], [], []);
  assert.equal(gastos(lista), 100_000);
  assert.deepEqual([lista[1].mismoQue, lista[2].mismoQue?.nombre], [null, "Clases"]);
});

test("si una dice el nombre del fijo es esa, aunque haya cambiado un poco el precio, y vale lo que se pagó", () => {
  const f = pagado("Expensas", "2026-12-10", 100_000);
  const lista = ordenarPagos([f, transferencia("2026-12-10", 100_000, "Uno"), transferencia("2026-12-12", 104_000, "Expensas Torre 2")], [], []);
  assert.equal(gastos(lista), 204_000);
  assert.equal(lista[0].amount, 104_000);
  assert.equal(ordenarPagos(lista, [], [])[0].amount, 104_000);
});

test("una sola transferencia no paga dos fijos", () => {
  const lista = [pagado("Luz", "2026-12-10", 30_000), pagado("Agua", "2026-12-10", 30_000), transferencia("2026-12-10", 30_000)];
  assert.equal(gastos(ordenarPagos(lista, [], [])), 90_000);
  assert.equal(dudasDePago(lista, [], [], HOY).length, 2);
  // Contestada una, la otra ya no se pregunta.
  const [luz, ...resto] = lista;
  const contestada = [{ ...luz, pagoCon: "mov:" + lista[2].id }, ...resto];
  assert.equal(gastos(ordenarPagos(contestada, [], [])), 60_000);
  assert.equal(dudasDePago(contestada, [], [], HOY).length, 0);
});

test("lejos en el tiempo no se une solo; muy lejos ni se pregunta; lo dudoso y los pases propios no cuentan", () => {
  const f = pagado("Curso", "2026-12-20", 40_000);
  assert.equal(dudasDePago([f, transferencia("2026-12-05", 40_000)], [], [], HOY).length, 1);
  assert.equal(gastos(ordenarPagos([f, transferencia("2026-12-05", 40_000)], [], [])), 80_000);
  assert.equal(dudasDePago([f, transferencia("2026-11-25", 40_000)], [], [], HOY).length, 0);
  assert.equal(dudasDePago([f, transferencia("2026-12-20", 40_000, "X", { trust: "doubtful" }), transferencia("2026-12-20", 40_000, "Yo", { own_transfer: true, excluded: true })], [], [], HOY).length, 0);
});

test("un fijo que vino adentro del resumen: el pago del resumen suma solo la diferencia", () => {
  const r = resumen([["NATACION CENTRO", 42_000], ["OBRAS SANITARIAS 123", 30_900], ["LIBRERIA", 20_000]], 92_900);
  const pileta = pagado("Natación", "2026-12-06", 42_000);
  const agua = pagado("Agua", "2026-12-06", 30_500);
  const lista = ordenarPagos([pileta, agua, pagoDelResumen(92_900)], [tarjeta], [r]);
  assert.equal(lista[2].amount, 50_900); // Agua no es seguro (otro monto): todavía suma aparte.
  assert.match(notaDelPago(lista[2]), /92\.900.*42\.000/);
  const [duda] = dudasDePago([pileta, agua], [tarjeta], [r], HOY);
  assert.deepEqual([duda.fijo.description, duda.opciones[0].monto], ["Agua", 30_900]);
  const contestada = ordenarPagos([pileta, { ...agua, pagoCon: duda.opciones[0].clave }, pagoDelResumen(92_900)], [tarjeta], [r]);
  assert.equal(gastos(contestada), 92_900);
  assert.deepEqual(ordenarPagos(contestada, [tarjeta], [r]), contestada);
  // En el resumen de otro mes no se busca.
  assert.equal(gastos(ordenarPagos([pileta], [tarjeta], [{ ...r, month: "2027-01" }])), 42_000);
});

test("Pris no cuenta dos veces el fijo que está en el resumen, pagado o sin pagar", () => {
  const r = resumen([["NATACION CENTRO", 42_000], ["LIBRERIA", 58_000]], 100_000);
  const rows = fixedRowsFor([fijo("Natación", 42_000)], [{ fixedId: "Natación", amount: 42_000 }], [], "2026-12");
  const sueldo = fila({ amount: 1_000_000, category: "salario", movement_type: "ingreso", movement_date: "2026-12-01", trust: "manual" });
  const correr = (movements: Movement[]) => analizar({ movements, categories: DEFAULT_CATEGORIES, fijos: rows, tarjetas: { cards: [tarjeta], items: [], statements: [r], payments: [] }, limites: [], today: HOY });
  const antes = correr([sueldo, pagado("Natación", "2026-12-06", 42_000)]);
  assert.deepEqual([antes.reservado, antes.gastoTotal, antes.faltaPagar - antes.yaDescontado], [100_000, 42_000, 58_000]);
  const despues = correr([sueldo, pagado("Natación", "2026-12-06", 42_000), pagoDelResumen(100_000)]);
  assert.deepEqual([despues.gastoTotal, despues.gastado], [100_000, 0]);
});

test("un fijo sin marcar que parece pagado se ofrece, con el monto que salió", () => {
  const rows = fixedRowsFor([fijo("Alquiler", 300_000), fijo("Seguro", 45_000)], [], [], "2026-12");
  const lista = ordenarPagos([transferencia("2026-12-08", 300_000), transferencia("2026-12-09", 9_000)], [], []);
  assert.deepEqual(pendientesConPago(lista, rows, "2026-12").map(({ row, opciones }) => [row.item.name, opciones[0].monto]), [["Alquiler", 300_000]]);
  assert.equal(pendientesConPago([{ ...lista[0], pagoCon: NINGUNO }], rows, "2026-12").length, 0);
});

// ---------- Saldos ----------

const cuenta = (provider: string, saldo: number, extra: Partial<Cuenta> = {}): Cuenta => ({ provider, currency: "ARS", saldo, saldoAl: "2026-12-10T12:00:00Z", apartado: 0, apartadoAl: null, ...extra });
const plata = (cuentas: Cuenta[], movements: Movement[], dolar: number | null = 1_500) => plataDe(cuentas, movements, { today: HOY, dolar });

test("el saldo se mueve con lo que avisa cada cuenta desde que se puso", () => {
  const lista = [
    transferencia("2026-12-09", 5_000), // De antes: el saldo ya lo tenía.
    transferencia("2026-12-11", 20_000),
    transferencia("2026-12-12", 7_000, "X", { trust: "doubtful" }), // Sin confirmar.
    transferencia("2026-12-12", 3_000, "X", { excluded: true }), // «No es un gasto», pero salió de la cuenta.
    fila({ source: "uala", movement_type: "ingreso", amount: 50_000, movement_date: "2026-12-13" }),
    fila({ source: "mercadopago", amount: 9_000, movement_date: "2026-12-13" }),
    transferencia("2026-12-28", 1_000), // Todavía no pasó.
  ];
  assert.equal(saldoDe(cuenta("uala", 100_000), lista, HOY), 127_000);
  assert.equal(saldoDe(cuenta("mercadopago", 10_000), lista, HOY), 1_000);
});

test("la transferencia que pagó un fijo sale una sola vez de la cuenta; lo pagado sin saber de dónde se resta del total", () => {
  const lista = ordenarPagos([pagado("Bicicleta", "2026-12-12", 40_000), transferencia("2026-12-12", 40_000), pagado("Luz", "2026-12-13", 15_000)], [], []);
  const p = plata([cuenta("uala", 100_000)], lista);
  assert.deepEqual([p.cuentas[0].saldo, p.sinCuenta, p.libre], [60_000, 15_000, 45_000]);
});

test("las compras con tarjeta de crédito no bajan el saldo; el pago del resumen baja entero", () => {
  const compra = fila({ source: "naranjax", description: "Zapatillas (Naranja X)", amount: 30_000, movement_date: "2026-12-11" });
  const naranja: CreditCard = { ...tarjeta, id: "t1", provider: "naranjax", dueDay: 25 };
  const lista = ordenarPagos([compra, { ...pagoDelResumen(50_000), date: "2026-12-19", createdAt: "2026-12-19T15:00:00Z" }], [naranja], []);
  const p = plata([cuenta("naranjax", 80_000)], lista);
  assert.equal(p.cuentas[0].saldo, 80_000);
  assert.equal(p.libre, 30_000);
});

test("corregir: primero se explica con lo que no se sabía de dónde salió, y el resto queda sin identificar", () => {
  const luz = pagado("Luz", "2026-12-13", 15_000);
  const lista = [transferencia("2026-12-11", 20_000), luz];
  const c = cuenta("uala", 100_000);
  assert.deepEqual(corregirSaldo(c, 80_000, lista, HOY), { sinIdentificar: 0, asignar: [] });
  assert.deepEqual(corregirSaldo(c, 65_000, lista, HOY), { sinIdentificar: 0, asignar: [luz.id] });
  assert.deepEqual(corregirSaldo(c, 60_000, lista, HOY), { sinIdentificar: -5_000, asignar: [luz.id] });
  assert.deepEqual(corregirSaldo(c, 88_000, lista, HOY), { sinIdentificar: 8_000, asignar: [] });
  // Asignada, sale de esa cuenta y no se resta otra vez.
  const p = plata([c], [lista[0], { ...luz, cuenta: "uala" }]);
  assert.deepEqual([p.cuentas[0].saldo, p.sinCuenta], [65_000, 0]);
  // El ajuste es un gasto del mes, pero no vuelve a mover el saldo.
  assert.equal(saldoDe(c, [fila({ source: AJUSTE, amount: 5_000, account: "uala", movement_date: "2026-12-14" })], HOY), 100_000);
});

test("lo apartado no figura para gastar, también en dólares", () => {
  const wallbit = cuenta("wallbit", 200, { currency: "USD", apartado: 200, apartadoAl: "2026-12-12T12:00:00Z" });
  const p = plata([cuenta("uala", 100_000), wallbit], []);
  assert.deepEqual([p.real, p.total, p.apartado, p.libre], [true, 400_000, 300_000, 100_000]);
  assert.equal(loQueQueda(p, 999), 100_000);
  // Solo la reserva cargada: se descuenta de lo que queda según los movimientos, y nada más que en el mes en que se apartó.
  const sola = plata([wallbit], []);
  assert.deepEqual([sola.real, loQueQueda(sola, 1_000_000)], [false, 700_000]);
  assert.equal(loQueQueda(plata([{ ...wallbit, apartadoAl: "2026-11-12T12:00:00Z" }], []), 1_000_000), 1_000_000);
  // Lo que entra en dólares suma en dólares. Sin ninguna cotización no se inventa un valor en pesos.
  const entro = fila({ source: "wallbit", movement_type: "ingreso", currency: "USD", original_amount: 100, exchange_rate: 1_500, amount: 150_000, movement_date: "2026-12-14" });
  assert.equal(saldoDe(wallbit, [entro], HOY), 300);
  assert.equal(plata([wallbit], [entro], null).cuentas[0].pesos, 450_000);
  assert.equal(plata([wallbit], [], null).cuentas[0].pesos, null);
});

test("si no llega la cotización, usa la última que tuvo la persona; si no hay ninguna, avisa que faltan los dólares", () => {
  const cuentas = [{ provider: "wallbit", currency: "USD" as const, saldo: 100, saldoAl: "2026-12-15T12:00:00Z", apartado: 0, apartadoAl: null }, { provider: "uala", currency: "ARS" as const, saldo: 10_000, saldoAl: "2026-12-15T12:00:00Z", apartado: 0, apartadoAl: null }];
  const cobroEnDolares = fila({ description: "Pago recibido", movement_type: "ingreso", amount: 140_000, currency: "USD", original_amount: 100, exchange_rate: 1_400, source: "wallbit", movement_date: "2026-12-09" });
  assert.deepEqual([plata(cuentas, [cobroEnDolares], null).libre, plata(cuentas, [cobroEnDolares], null).sinCotizar], [150_000, false]);
  const nada = plata(cuentas, [], null);
  assert.deepEqual([nada.libre, nada.sinCotizar], [10_000, true]);
  assert.match(notaDeLoQueQueda(nada).texto, /sin contar tus dólares/);
  assert.equal(plata(cuentas, [], 1_500).sinCotizar, false);
});

test("Pris nunca dice que podés gastar más de lo que hay", () => {
  const sueldo = fila({ amount: 2_000_000, category: "salario", movement_type: "ingreso", movement_date: "2026-12-01", trust: "manual" });
  const rows = fixedRowsFor([fijo("Alquiler", 30_000)], [], [], "2026-12");
  const con = (cuentas: Cuenta[]) => analizar({ movements: [sueldo], categories: DEFAULT_CATEGORIES, fijos: rows, tarjetas: { cards: [], items: [], statements: [], payments: [] }, limites: [], today: HOY, plata: plata(cuentas, []) });
  const justo = con([cuenta("uala", 80_000)]);
  assert.deepEqual([justo.disponible, justo.queda, justo.limiteOrigen], [80_000, 50_000, "saldo"]);
  assert.equal(con([cuenta("uala", 20_000)]).queda, 0);
  assert.ok(con([cuenta("uala", 20_000)]).alertas.some((alerta) => alerta.clave === "no-alcanza"));
  assert.equal(con([cuenta("uala", 5_000_000)]).limiteOrigen, "ingresos");
});

// ---------- Sueldo y pases propios ----------

const CINCO: Cobro = { dia: 5, ultimoHabil: false }; // El 5/12/2026 es sábado: se cobra el 4.
const pase = (date: string, amount: number, extra: Partial<MovementRow> = {}) => fila({ description: "Pase a otra cuenta tuya", category: "transferencias", source: "galicia", own_transfer: true, excluded: true, movement_date: date, amount, ...extra });
const preguntas = (extra: Partial<DatosDePreguntas>) => preguntasDe({ movements: [], rows: [], month: "2026-12", cards: [], statements: [], cuentas: [], cobraEn: null, cobro: CINCO, today: HOY, ...extra });

test("el sueldo que se pasa unos días antes del cobro es del mes que empieza", () => {
  assert.equal(diaDelSueldo("2026-11-30", CINCO), "2026-12-04");
  assert.equal(diaDelSueldo("2026-12-04", CINCO), "2026-12-04");
  assert.equal(diaDelSueldo("2026-12-15", CINCO), "2026-12-15");
  assert.equal(diaDelSueldo("2026-11-30", null), "2026-11-30");
});

test("pregunta por el pase del sueldo solo si nunca vio entrar plata en esa cuenta, y el sí lo suma al mes que empieza", () => {
  const item = pase("2026-11-29", 90_000);
  const [pregunta] = preguntas({ movements: [item] });
  const { cambios, cobraEn } = pregunta.opciones[0].respuesta;
  assert.equal(cobraEn, "galicia");
  const sumado = conCambio(item, cambios[0]);
  assert.equal(monthTotals([sumado], "2026-12", CINCO).income, 90_000);
  assert.equal(monthTotals([sumado], "2026-11", CINCO).income, 0);
  assert.equal(preguntas({ movements: [conCambio(item, pregunta.no.respuesta.cambios[0])] }).length, 0);
  const cobrado = fila({ source: "galicia", movement_type: "ingreso", amount: 90_000, movement_date: "2026-11-29" });
  assert.equal(preguntas({ movements: [item, cobrado] }).length, 0);
});

test("un pase baja una cuenta y sube la otra; el destino se pregunta una vez por CBU", () => {
  const cuentas = [cuenta("uala", 100_000), cuenta("mercadopago", 10_000)];
  const entro = fila({ source: "uala", movement_type: "ingreso", amount: 1, movement_date: "2026-12-10", created_at: "2026-12-10T10:00:00Z" });
  const a = pase("2026-12-12", 30_000, { source: "uala", counterparty_ref: "mi.alias" });
  const [pregunta] = preguntas({ movements: [a, entro], cuentas });
  assert.deepEqual(pregunta.opciones.map((opcion) => opcion.id), ["mercadopago"]);
  const contestado = conCambio(a, pregunta.opciones[0].respuesta.cambios[0]);
  const b = pase("2026-12-15", 5_000, { source: "uala", counterparty_ref: "mi.alias" });
  const lista = conDestino([b, contestado, entro]);
  assert.equal(preguntas({ movements: lista, cuentas }).length, 0);
  assert.deepEqual(plata(cuentas, lista).cuentas.map((entry) => entry.saldo), [65_000, 45_000]);
  // El sueldo que se pasa entra en la cuenta de destino y no toca la de origen.
  const sueldo = pase("2026-12-14", 90_000, { movement_type: "ingreso", excluded: false, account: "uala" });
  assert.deepEqual(plata([cuentas[0], cuenta("galicia", 0)], [sueldo]).cuentas.map((entry) => entry.saldo), [190_000, 0]);
});

test("ofrece ponerle saldo a las cuentas que ya mandan movimientos", () => {
  const lista = [transferencia("2026-12-12", 1), fila({ source: "naranjax", movement_date: "2026-12-12" }), pagado("Luz", "2026-12-12", 1), fila({ source: "mercadopago", movement_date: "2026-10-01" })];
  assert.deepEqual(cuentasQueFaltan([], lista, "2026-11-20").map((entry) => entry.provider), ["uala"]);
  assert.equal(cuentasQueFaltan([cuenta("uala", 1)], lista, "2026-11-20").length, 0);
});
