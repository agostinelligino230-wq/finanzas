// Lo que se separa para ahorrar, las otras monedas, dónde conviene cambiarlas y el repaso del día. Todo con datos inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { metasConMovimientos, goalFromRow } from "../shared/ahorro";
import { analizar } from "../shared/asistente";
import { corregirCambio, desdeComparaDolar, desdeCriptoYa, ingresosEnOtraMoneda, laMejor, laQueUsa, textoEnOtraMoneda } from "../shared/cambio";
import { DEFAULT_CATEGORIES } from "../shared/categorias";
import { compararConElAnterior } from "../shared/comparar";
import { aMoneda, aCuanto, montoEn } from "../shared/monedas";
import { fromRow, monthTotals, type Movement, type MovementRow, type NewMovement } from "../shared/movimientos";
import { conCambio } from "../shared/preguntas";
import { avisoDelRepaso, categoriasPara, claveDeRepaso, ordenadosSolos, ordenarEn, porOrdenar } from "../shared/repaso";
import { cambioDelIngreso, cuentasParaSeparar, detalleDeSaldos, loQueQueda, notaDeLoQueQueda, plataDe, separados, separadoEn, separarPara, type Cuenta } from "../shared/saldos";

let n = 0;
const HOY = "2026-12-20";
const fila = (row: Partial<MovementRow>): Movement => fromRow({ id: "m" + ++n, description: "Gasto", amount: 1000, category: "otro", movement_type: "gasto", movement_date: HOY, paid: true, created_at: (row.movement_date ?? HOY) + "T15:00:00Z", trust: "verified", source: "uala", external_id: "uala:" + n, ...row });
// Lo que guarda la app con «Separar» y «Volver a usar».
const guardado = (input: NewMovement, extra: Partial<MovementRow> = {}) => fila({ description: input.description, amount: input.amount, category: input.category, movement_type: input.type, movement_date: input.date, currency: input.currency ?? "ARS", original_amount: input.original ?? null, exchange_rate: input.rate ?? null, source: input.source, account: input.account, external_id: null, trust: "manual", ...extra });
const cobro = fila({ description: "Cobro", amount: 1_600_000, category: "salario", movement_type: "ingreso", movement_date: "2026-12-02", currency: "USD", original_amount: 1000, exchange_rate: 1600, source: "wallbit" });
const super1 = fila({ description: "Compra en Almacén del Sol", amount: 100_000, category: "comida", movement_date: "2026-12-05" });
const separar = (monto: number, extra = {}) => separarPara({ provider: "wallbit", currency: "USD", monto, rate: 1600, date: "2026-12-06", ...extra });

test("lo que se separa no es un gasto ni queda en el total, y volver a usarlo lo devuelve", () => {
  const separado = guardado(separar(250));
  const total = monthTotals([cobro, super1, separado], "2026-12");
  assert.deepEqual([total.income, total.expense, total.savings, total.available], [1_600_000, 100_000, 400_000, 1_100_000]);
  const vuelve = guardado(separar(100, { volver: true, date: "2026-12-10" }));
  const despues = monthTotals([cobro, super1, separado, vuelve], "2026-12");
  assert.deepEqual([despues.income, despues.expense, despues.savings, despues.available], [1_600_000, 100_000, 240_000, 1_260_000]);
  assert.deepEqual(separados([cobro, separado, vuelve]).map(({ provider, currency, monto }) => [provider, currency, monto]), [["wallbit", "USD", 150]]);
  assert.deepEqual(separados([guardado(separar(50)), guardado(separar(50, { volver: true }))]), []);
});

test("sin saldos cargados, lo que queda ya viene sin lo separado", () => {
  const total = monthTotals([cobro, guardado(separar(250))], "2026-12");
  assert.equal(loQueQueda(null, total.available), 1_200_000);
});

test("con el saldo de la cuenta, lo separado sigue ahí pero no figura para gastar", () => {
  const cuenta: Cuenta = { provider: "wallbit", currency: "USD", saldo: 1000, saldoAl: "2026-12-03T12:00:00Z", apartado: 0, apartadoAl: null };
  const plata = plataDe([cuenta], [cobro, guardado(separar(250))], { today: HOY, dolar: 1700 });
  assert.deepEqual([plata.real, plata.total, plata.apartado, plata.libre], [true, 1_700_000, 425_000, 1_275_000]);
  assert.match(notaDeLoQueQueda(plata).texto, /sin los \$\s?425\.000 que separaste/);
  // Separado antes de poner el saldo: también está adentro.
  const antes = guardado({ ...separar(250), date: "2026-12-01" });
  assert.equal(plataDe([cuenta], [antes], { today: HOY, dolar: 1700 }).libre, 1_275_000);
  // Lo separado en otra cuenta que no tiene saldo cargado no se resta de esta.
  const otra = guardado(separar(250, { provider: "uala" }));
  assert.equal(plataDe([cuenta], [otra], { today: HOY, dolar: 1700 }).libre, 1_700_000);
  // Lo que se apartó con la versión anterior se suma a lo nuevo.
  assert.equal(plataDe([{ ...cuenta, apartado: 100 }], [guardado(separar(250))], { today: HOY, dolar: 1700 }).apartado, 595_000);
  assert.equal(separadoEn("wallbit", "USD", [guardado(separar(250))]), 250);
});

test("«Separar» en una meta, sin decir en qué cuenta está, también se descuenta como separado y no como gasto", () => {
  const cuenta: Cuenta = { provider: "uala", currency: "ARS", saldo: 500_000, saldoAl: "2026-12-03T12:00:00Z", apartado: 0, apartadoAl: null };
  const meta = fila({ description: "Ahorro Viaje", amount: 80_000, category: "ahorro", source: null, external_id: null, trust: "manual", movement_date: "2026-12-08" });
  const plata = plataDe([cuenta], [meta], { today: HOY, dolar: null });
  assert.deepEqual([plata.total, plata.apartado, plata.sinCuenta, plata.libre], [500_000, 80_000, 0, 420_000]);
  assert.doesNotMatch(detalleDeSaldos(plata), /marcaste como pagado/);
});

test("lo separado suma a las metas, y lo que se vuelve a usar se descuenta", () => {
  const meta = goalFromRow({ id: "g", name: "Viaje", target: 1_000_000, saved: 0, saved_at: "2026-12-01T00:00:00Z", created_at: "2026-12-01T00:00:00Z", period: "anual", icon: "trip" });
  const separado = guardado(separar(250));
  const vuelve = guardado(separar(100, { volver: true, date: "2026-12-10" }));
  assert.equal(metasConMovimientos([meta], [separado]).metas[0].saved, 400_000);
  assert.equal(metasConMovimientos([meta], [separado, vuelve]).metas[0].saved, 240_000);
  // Nunca queda menos de lo que la persona escribió a mano.
  assert.equal(metasConMovimientos([{ ...meta, saved: 50_000 }], [vuelve]).metas[0].saved, 50_000);
});

test("Pris y la comparación entre meses no toman lo ahorrado como gasto ni como ingreso", () => {
  const vuelve = guardado(separar(100, { volver: true, date: "2026-12-10" }));
  const data = analizar({ movements: [cobro, super1, guardado(separar(250)), vuelve], categories: DEFAULT_CATEGORIES, fijos: [], tarjetas: { cards: [], items: [], statements: [], payments: [] }, limites: [], today: HOY });
  assert.deepEqual([data.ingreso, data.gastoTotal, data.ahorrado, data.disponible], [1_600_000, 100_000, 240_000, 1_260_000]);
  assert.equal(data.guia.find((row) => row.key === "ahorro")!.gastado, 240_000);
  const previo = fila({ amount: 100_000, category: "comida", movement_date: "2026-11-05" });
  assert.equal(compararConElAnterior([previo, super1, guardado(separar(250))], "2026-12", null, HOY).gastos, null);
});

test("a cuánto se toma lo que se separa: igual que el último ingreso en esa moneda", () => {
  const nuevo = fila({ amount: 170_000, movement_type: "ingreso", category: "extra", currency: "USD", original_amount: 100, exchange_rate: 1700, source: "belo", movement_date: "2026-12-12" });
  assert.equal(cambioDelIngreso([cobro, nuevo], "USD"), 1700);
  assert.equal(cambioDelIngreso([cobro, nuevo], "USD", "wallbit"), 1600);
  assert.equal(cambioDelIngreso([cobro], "EUR"), null);
  assert.deepEqual(cuentasParaSeparar([super1, cobro], [], "2026-12-01"), ["wallbit", "uala", "efectivo"]);
});

test("monedas: lo que no se conoce son pesos, y cada una se escribe con su signo", () => {
  assert.deepEqual(["USD", "EUR", "XXX", null].map(aMoneda), ["USD", "EUR", "ARS", "ARS"]);
  assert.equal(montoEn(200, "EUR"), "€ 200");
  assert.equal(montoEn(1035.87, "USD"), "US$ 1.035,87");
  assert.equal(aCuanto("GBP", 2300.5), "1 libra = $ 2.300,5");
  assert.equal(aCuanto("COP", 0.49184), "1 peso colombiano = $ 0,4918");
});

test("el pop-up: los ingresos en otra moneda, y corregir a cuánto te lo cambiaron", () => {
  const euros = fila({ movement_type: "ingreso", category: "extra", amount: 390_000, currency: "EUR", original_amount: 200, exchange_rate: 1950 });
  const grupos = ingresosEnOtraMoneda([super1, euros, cobro, guardado(separar(100, { volver: true }))]);
  assert.deepEqual(grupos.map(({ moneda, original, pesos }) => [moneda, original, pesos]), [["USD", 1000, 1_600_000], ["EUR", 200, 390_000]]);
  assert.match(textoEnOtraMoneda(grupos), /US\$ 1\.000 ≈ \$\s?1\.600\.000 y € 200 ≈ \$\s?390\.000/);
  const corregido = conCambio(cobro, corregirCambio(cobro, 1650.5));
  assert.deepEqual([corregido.amount, corregido.rate, corregido.original], [1_650_500, 1650.5, 1000]);
  assert.ok(corregido.confirmedAt);
});

// Lunes 21/12/2026, 15 h en Argentina.
const TARDE = new Date("2026-12-21T18:00:00Z");
const plataforma = (slug: string, bid: number | null, extra = {}) => ({ slug, prettyName: slug, bid, is24x7: true, hours: null, conditions: null, stale: false, url: "https://" + slug + ".com/?ref=x", ...extra });
test("dónde conviene: ordena de mayor a menor y deja afuera lo viejo, lo vacío y lo disparatado", () => {
  const lista = desdeComparaDolar([plataforma("uno", 1600), plataforma("dos", 1700), plataforma("vieja", 1900, { stale: true }), plataforma("vacia", null), plataforma("rara", 160), plataforma("tres", 1650), plataforma("cuatro", 1640)], TARDE);
  assert.deepEqual(lista.map((item) => item.id), ["dos", "tres", "cuatro", "uno"]);
  assert.equal(lista[0].url, "https://dos.com/");
  assert.deepEqual(desdeComparaDolar({ error: "x" }), []);
});
test("dónde conviene: la mejor es una que se pueda usar ahora y no pida nada especial", () => {
  const banco = { is24x7: false, hours: { open: "10:00", close: "16:00" } };
  const datos = [plataforma("pro", 1720, { conditions: "Solo cuenta Pro" }), plataforma("banco", 1710, banco), plataforma("uala", 1690)];
  const deTarde = desdeComparaDolar(datos, TARDE);
  assert.equal(laMejor(deTarde)!.id, "banco");
  const deNoche = desdeComparaDolar(datos, new Date("2026-12-22T01:00:00Z"));
  assert.equal(laMejor(deNoche)!.id, "uala");
  assert.equal(deNoche.find((item) => item.id === "banco")!.abierto, false);
  assert.equal(laMejor(desdeComparaDolar(datos, new Date("2026-12-20T16:00:00Z")))!.id, "uala"); // Domingo.
  assert.equal(laQueUsa(deTarde, ["uala"])!.id, "uala");
  assert.equal(laQueUsa(deTarde, ["belo"]), null);
});
test("otras monedas: el precio sale de las dos puntas en la misma plataforma, y no se muestran las de compra entre personas", () => {
  const time = TARDE.getTime() / 1000 - 60;
  const reales = { belo: { totalAsk: 5, time }, ripio: { totalAsk: 5.1, time }, binancep2p: { totalAsk: 4.9, time }, lemoncash: { totalAsk: 5, time: time - 9000 } };
  const pesos = { belo: { totalBid: 1500, time }, ripio: { totalBid: 1500, time }, binancep2p: { totalBid: 1600, time }, lemoncash: { totalBid: 1500, time } };
  const lista = desdeCriptoYa(reales, pesos, TARDE);
  assert.deepEqual(lista.map((item) => [item.id, Math.round(item.cambio)]), [["belo", 300], ["ripio", 294]]);
  assert.deepEqual(desdeCriptoYa(null, pesos, TARDE), []);
});

const alex = (extra: Partial<MovementRow> = {}) => fila({ description: "Transferencia a Alex Prueba", amount: 12_000, category: "transferencias", counterparty_name: "Alex Prueba", ...extra });
test("el repaso: solo lo que llegó solo y sin categoría, primero lo de hoy", () => {
  const deHoy = alex();
  const viejo = alex({ movement_date: "2026-12-04", amount: 7_000 });
  const lista = [viejo, deHoy, super1, cobro, alex({ movement_date: "2026-11-20" }), alex({ reviewed_at: "2026-12-20T20:00:00Z" }), alex({ own_transfer: true, excluded: true }), alex({ trust: "doubtful" }),
    fila({ source: null, trust: "manual", external_id: null }), fila({ source: "ajuste", external_id: null }), fila({ external_id: "fijo:x:2026-12", source: "fijo" })];
  const repaso = porOrdenar(lista, HOY);
  assert.deepEqual([repaso.lista.map((item) => item.id), repaso.deHoy], [[deHoy.id, viejo.id], 1]);
  const despues = lista.map((item) => (item.id === deHoy.id ? conCambio(item, ordenarEn(item, "regalos")) : item.id === viejo.id ? conCambio(item, ordenarEn(item, null)) : item));
  assert.deepEqual(porOrdenar(despues, HOY).lista, []);
  assert.equal(despues[1].category, "regalos");
  assert.equal(despues[0].category, "transferencias"); // «Dejarlo así».
});
test("el repaso sugiere lo que se eligió antes para lo mismo, o lo que dice el nombre", () => {
  const antes = alex({ movement_date: "2026-12-10", category: "hogar", reviewed_at: "2026-12-10T22:00:00Z" });
  const { lista, sugerida } = categoriasPara(alex(), [antes, super1], DEFAULT_CATEGORIES);
  assert.deepEqual([sugerida, lista[0].id], ["hogar", "hogar"]);
  assert.ok(!lista.some((entry) => ["otro", "transferencias", "tarjeta"].includes(entry.id)));
  assert.equal(categoriasPara(fila({ description: "Farmacia del centro (Mercado Pago)" }), [], DEFAULT_CATEGORIES).sugerida, "salud");
  assert.equal(categoriasPara(fila({ description: "Pago (Mercado Pago)" }), [super1], DEFAULT_CATEGORIES).sugerida, null);
  assert.ok(categoriasPara(fila({ movement_type: "ingreso" }), [], DEFAULT_CATEGORIES).lista.every((entry) => entry.kind === "ingreso"));
});
test("lo que no dice nada no sirve para aprender, y lo que se ordenó solo se muestra", () => {
  assert.deepEqual(["Transferencia (Mercado Pago)", "Pago", "Transferencia recibida", "Kiosco Pepe"].map((description) => claveDeRepaso({ description, counterpartyName: null, counterpartyRef: null })), ["", "", "", "kiosco pepe"]);
  const antes = alex({ movement_date: "2026-12-10", category: "hogar", reviewed_at: "2026-12-10T22:00:00Z" });
  const solo = alex({ category: "hogar" });
  assert.deepEqual(ordenadosSolos([antes, solo, super1], HOY).map((item) => item.id), [solo.id]);
});
test("el aviso de las 22: solo si quedó algo de hoy", () => {
  assert.equal(avisoDelRepaso(porOrdenar([alex({ movement_date: "2026-12-04" })], HOY)), null);
  const uno = avisoDelRepaso(porOrdenar([alex()], HOY))!;
  assert.match(uno.title, /^¿Para qué fueron estos \$\s?12\.000\?$/);
  assert.equal(uno.body, "A Alex Prueba. Tocá para elegir la categoría.");
  const dos = avisoDelRepaso(porOrdenar([alex(), alex({ amount: 3_000 }), alex({ movement_date: "2026-12-04" })], HOY))!;
  assert.match(dos.body, /^Te quedan 2 movimientos sin categoría, \$\s?15\.000 en total\. /);
});
