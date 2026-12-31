// Gastos compartidos: lo que devuelven se descuenta del gasto y no figura como ingreso. Todo con datos inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { devolucionAMano, devolver, errorDeMonto, gastosDe, ingresosPara, montoDeParte, noDevuelve, notaDelCompartido, puedeCompartirse, seBorraAlQuitar } from "../shared/compartidos";
import type { Cobro } from "../shared/cobro";
import { apagado, counts, fromRow, isListed, monthTotals, needsReview, notaCorta, plenoDe, type Movement, type MovementRow } from "../shared/movimientos";
import { conCambio, hayCompartidos, preguntasDe, type DatosDePreguntas } from "../shared/preguntas";
import { desordenar, ordenarEn, porOrdenar } from "../shared/repaso";
import { plataDe, saldoDe, type Cuenta } from "../shared/saldos";
import { NINGUNO, ordenarPagos } from "../shared/un-pago";

let n = 0;
const fila = (row: Partial<MovementRow>): Movement => fromRow({ id: "m" + ++n, description: "Gasto", amount: 1000, category: "salidas", movement_type: "gasto", movement_date: "2026-12-10", paid: true, created_at: (row.movement_date ?? "2026-12-10") + "T15:00:" + String(n % 60).padStart(2, "0") + "Z", trust: "verified", source: "uala", ...row });
const gasto = (amount: number, extra: Partial<MovementRow> = {}) => fila({ description: "Bebidas del Centro", amount, ...extra });
const entra = (amount: number, extra: Partial<MovementRow> = {}) => fila({ description: "Transferencia de Sam Demo", counterparty_name: "Sam Demo", amount, movement_type: "ingreso", category: "otro", ...extra });
const de = (item: Movement, otro: Movement): Movement => ({ ...item, pagoCon: "mov:" + otro.id });
const ver = (list: Movement[], cobro?: Cobro | null) => ordenarPagos(list, [], [], cobro);
const mes = (list: Movement[], month = "2026-12", cobro?: Cobro | null) => { const { income, expense, available } = monthTotals(list, month, cobro); return { income, expense, available }; };
const HOY = "2026-12-20";

test("la mitad que devuelven se descuenta del gasto y no es un ingreso", () => {
  const g = gasto(22_000), i = entra(11_000);
  assert.deepEqual(mes(ver([g, i])), { income: 11_000, expense: 22_000, available: -11_000 });
  const [gg, ii] = ver([g, de(i, g)]);
  assert.deepEqual(mes([gg, ii]), { income: 0, expense: 11_000, available: -11_000 });
  assert.deepEqual([gg.amount, plenoDe(gg), notaCorta(gg)], [11_000, 22_000, "Compartido"]);
  assert.deepEqual([counts(ii), isListed(ii), needsReview(ii), apagado(ii), plenoDe(ii), notaCorta(ii)], [false, true, false, true, 11_000, "Devolución de Bebidas del Centro"]);
  assert.equal(notaDelCompartido(gg).replace(/\s/g, " "), "Pagaste $ 22.000 y te devolvieron $ 11.000");
});

test("pasar la lista dos veces da lo mismo", () => {
  const g = gasto(30_000), a = de(entra(10_000), g), b = de(entra(25_000), g);
  const una = ver([g, a, b]);
  assert.deepEqual(ver(una), una);
  assert.deepEqual(ver(ver(una)), una);
});

test("varias devoluciones; si vuelve de más, lo que sobra es un ingreso", () => {
  const g = gasto(30_000), a = de(entra(10_000), g), b = de(entra(10_000), g);
  assert.deepEqual(mes(ver([g, a, b])), { income: 0, expense: 10_000, available: -10_000 });
  const c = de(entra(15_000), g);
  const lista = ver([g, a, b, c]);
  assert.deepEqual(mes(lista), { income: 5_000, expense: 0, available: 5_000 });
  assert.deepEqual([lista[3].amount, plenoDe(lista[3]), lista[3].devuelve?.todo], [5_000, 15_000, false]);
});

test("si llega en otro mes suma en ese mes y queda anotado", () => {
  const g = gasto(20_000, { movement_date: "2026-11-28" }), i = de(entra(10_000, { movement_date: "2026-12-02" }), g);
  const lista = ver([g, i]);
  assert.deepEqual([mes(lista, "2026-11").expense, mes(lista).income], [20_000, 10_000]);
  assert.match(notaDelCompartido(lista[0]), /suman en el mes en que llegaron/);
  assert.match(notaDelCompartido(lista[1]), /de otro mes/);
  assert.deepEqual(ver(lista), lista);
  // Con el mes que arranca el último día hábil, el 31/12 y el 5/1 son el mismo mes.
  const cobro: Cobro = { dia: null, ultimoHabil: true };
  const gg = gasto(20_000, { movement_date: "2026-12-31" }), ii = de(entra(10_000, { movement_date: "2027-01-05" }), gg);
  assert.deepEqual(mes(ver([gg, ii], cobro), "2027-01", cobro), { income: 0, expense: 10_000, available: -10_000 });
});

test("lo dudoso, lo borrado y lo que se contestó que no, no descuentan", () => {
  const g = gasto(20_000);
  assert.equal(mes(ver([g, de(entra(10_000, { trust: "doubtful" }), g)])).expense, 20_000);
  assert.deepEqual(mes(ver([de(entra(10_000), g)])), { income: 10_000, expense: 0, available: 10_000 });
  assert.deepEqual(mes(ver([g, { ...entra(10_000), pagoCon: NINGUNO }])), { income: 10_000, expense: 20_000, available: -10_000 });
});

test("si el gasto era el pago de un fijo, se descuenta del fijo", () => {
  const fijo = fila({ description: "Expensas", amount: 80_000, category: "hogar", source: "fijo", trust: "manual", external_id: "fijo:e:2026-12" });
  const pago = fila({ description: "Transferencia a Kim Demo", amount: 80_000, category: "transferencias", counterparty_name: "Kim Demo" });
  const lista = ver([fijo, pago, de(entra(40_000), pago)]);
  assert.deepEqual(mes(lista), { income: 0, expense: 40_000, available: -40_000 });
  assert.equal(lista[0].compartido?.descontado, 40_000);
  assert.deepEqual(ver(lista), lista);
});

test("el saldo de la cuenta se mueve con lo que salió y entró de verdad", () => {
  const cuenta: Cuenta = { provider: "uala", currency: "ARS", saldo: 100_000, saldoAl: "2026-12-01T12:00:00Z", apartado: 0, apartadoAl: null };
  const g = gasto(22_000), i = de(entra(11_000), g);
  assert.equal(saldoDe(cuenta, ver([g, i]), HOY), 89_000);
  assert.equal(plataDe([cuenta], ver([g, i]), { today: HOY, dolar: null }).libre, 89_000);
  // Devuelto en efectivo: no está en ninguna cuenta, pero lo tiene.
  const a = fromRow({ id: "x", ...(({ type, date, pagoCon, ...resto }) => ({ ...resto, movement_type: type, movement_date: date, paid_via: pagoCon }))(devolucionAMano(g, 11_000, "2026-12-11")), created_at: "2026-12-11T15:00:00Z" } as MovementRow);
  assert.equal(plataDe([cuenta], ver([g, a]), { today: HOY, dolar: null }).libre, 89_000);
  assert.deepEqual([seBorraAlQuitar(a), seBorraAlQuitar(i), seBorraAlQuitar(undefined)], [true, false, false]);
});

const preguntas = (movements: Movement[], extra: Partial<DatosDePreguntas> = {}) => preguntasDe({ movements: ver(movements), rows: [], month: "2026-12", cards: [], statements: [], cuentas: [], cobraEn: null, cobro: null, today: HOY, ...extra }).filter((entry) => entry.clave.startsWith("compartido:"));
const contestar = (list: Movement[], cambios: { id: string; values: object }[]) => list.map((item) => { const cambio = cambios.find(({ id }) => id === item.id); return cambio ? conCambio(item, cambio) : item; });

test("cuando entra casi la mitad de un gasto de estos días, pregunta; la respuesta lo arregla", () => {
  const g = gasto(31_700, { movement_date: "2026-12-18" }), i = entra(15_000, { movement_date: "2026-12-19" });
  const [duda, ...otras] = preguntas([g, i]);
  assert.equal(otras.length, 0);
  assert.deepEqual([hayCompartidos(ver([g, i]), HOY), hayCompartidos(ver([g]), HOY)], [true, false]);
  assert.equal(duda.titulo, "¿Te devolvieron una parte de Bebidas del Centro?");
  assert.deepEqual(duda.opciones.map((opcion) => opcion.label), ["Sí, lo compartimos"]);
  const si = contestar([g, i], duda.opciones[0].respuesta.cambios);
  assert.deepEqual(mes(ver(si)), { income: 0, expense: 16_700, available: -16_700 });
  assert.equal(preguntas(si).length, 0);
  const no = contestar([g, i], duda.no.respuesta.cambios);
  assert.equal(preguntas(no).length, 0);
  assert.equal(mes(ver(no)).income, 15_000);
});

test("no molesta con lo que no parece una parte, lo viejo, lo cargado a mano, el sueldo o lo ya ordenado", () => {
  const g = gasto(30_000, { movement_date: "2026-12-18" });
  const nada = (i: Movement) => assert.equal(preguntas([g, i]).length, 0, i.description);
  nada(entra(12_500, { movement_date: "2026-12-19" }));
  nada(entra(400_000, { movement_date: "2026-12-19" }));
  nada(entra(15_000, { movement_date: "2026-12-10" })); // Entró una semana antes del gasto.
  nada(entra(15_000, { movement_date: "2026-12-19", source: null, trust: "manual" }));
  nada(entra(15_000, { movement_date: "2026-12-19", category: "salario" }));
  nada(entra(15_000, { movement_date: "2026-12-19", own_transfer: true }));
  nada(entra(15_000, { movement_date: "2026-12-19", reviewed_at: "2026-12-19T20:00:00Z" }));
});

test("con más de un gasto posible, se elige; primero el más nuevo", () => {
  const viejo = gasto(20_000, { movement_date: "2026-12-12", description: "Cena" }), nuevo = gasto(20_000, { movement_date: "2026-12-18", description: "Asado" }), i = entra(10_000, { movement_date: "2026-12-19" });
  assert.deepEqual(preguntas([viejo, nuevo, i])[0].opciones.map((opcion) => opcion.label), ["Asado", "Cena"]);
  // Es la mitad de uno y un tercio de otro: se pregunta por la mitad.
  const mitad = gasto(20_000, { movement_date: "2026-12-12", description: "Cena" }), tercio = gasto(30_000, { movement_date: "2026-12-18", description: "Nafta" });
  assert.equal(preguntas([mitad, tercio, i])[0].titulo, "¿Te devolvieron una parte de Cena?");
});

test("para elegir a mano: gastos y devoluciones que encajan", () => {
  const g = gasto(30_000), chico = gasto(5_000), a = entra(10_000, { movement_date: "2026-12-11" }), raro = entra(12_500, { movement_date: "2026-12-11" }), grande = entra(90_000, { movement_date: "2026-12-11" });
  const lista = ver([g, chico, a, raro, grande]);
  assert.deepEqual(gastosDe(a, lista).filter((entry) => entry.justo !== null).map((entry) => entry.gasto.id), [g.id]);
  assert.deepEqual(ingresosPara(g, lista).map((item) => item.id), [a.id, raro.id]);
  assert.deepEqual([montoDeParte(g, 1 / 2), montoDeParte(g, 1 / 3)], [15_000, 10_000]);
  assert.equal(errorDeMonto(g, 15_000), "");
  assert.match(errorDeMonto(g, 40_000), /no puede volver más/);
  const [todo] = ver([g, de(entra(30_000), g)]);
  assert.equal(puedeCompartirse(todo), false);
});

test("quitarla la vuelve ingreso, y el repaso no la pregunta mientras es una devolución", () => {
  const g = gasto(20_000, { movement_date: HOY }), i = entra(10_000, { movement_date: HOY });
  const con = contestar([g, i], devolver(i, g).cambios);
  assert.equal(porOrdenar(ver(con), HOY).lista.length, 0);
  const sin = contestar(con, noDevuelve(i).cambios);
  assert.deepEqual(mes(ver(sin)), { income: 10_000, expense: 20_000, available: -10_000 });
  assert.deepEqual(porOrdenar(ver(sin), HOY).lista.map((item) => item.id), [i.id]);
  // Deshacer el repaso deja lo que ya se había contestado.
  assert.equal(contestar(contestar(sin, [ordenarEn(i, "regalos")]), [desordenar(sin[1])])[1].pagoCon, NINGUNO);
});
