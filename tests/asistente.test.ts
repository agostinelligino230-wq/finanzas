import assert from "node:assert/strict";
import { test } from "node:test";
import { DIA_A_DIA, alertaParaAvisar, analizar, pasosParaLlegar, resumenParaIA, type Entrada } from "../shared/asistente";
import { goalFromRow, metasConMovimientos, type Goal } from "../shared/ahorro";
import { arcos } from "../shared/anillo";
import { estadoDeMeta, etiquetaDeMeta, mesQueSigue, opcionesDePlan, planPara, repartoDe, textoDelPlan } from "../shared/metas";
import { DEFAULT_CATEGORIES } from "../shared/categorias";
import { currentCycle, cycleRange } from "../shared/cobro";
import { compararConElAnterior, sinMesesVacios } from "../shared/comparar";
import { descontarCompras, notaDelPago, yaSumadoDelResumen } from "../shared/compras-tarjeta";
import { dueDateIn, fixedRowsFor, upcomingReminders, type Fixed } from "../shared/fijos";
import { factorInflacion } from "../shared/inflacion";
import { fromRow, loadAllRows, type Movement, type MovementRow } from "../shared/movimientos";
import { inicial, primerNombre } from "../shared/perfil";
import { cuadros, esSueldo, plataNueva, sorbos, suenos, type Sorbo } from "../shared/pris";

let id = 0;
const mov = (date: string, amount: number, category = "comida", extra: Partial<Movement> = {}): Movement => ({
  id: String(++id), description: category, amount, category, date, createdAt: date + "T12:00:00Z", type: "gasto", paid: true, currency: "ARS", original: null, rate: null, source: null,
  trust: "manual", confirmedAt: null, channels: [], readByAI: false, fromMail: false, note: null, photoPath: null, place: { lat: null, lng: null, accuracy: null, name: null, address: null, at: null },
  opRef: null, counterpartyName: null, counterpartyRef: null, excluded: false, pagoDe: null, yaSumado: 0, fijoDe: null, pagoCon: null, mismoQue: null, unido: null, propio: false, cuenta: null, ...extra,
});
const sueldo = (date: string, amount: number) => mov(date, amount, "salario", { type: "ingreso" });
const fijo = (name: string, amount: number, dueDay: number, reminderDays: number | null = 3): Fixed => ({ id: name, name, amount, category: "alquiler", dueDay, startMonth: null, endMonth: null, provider: null, icon: null, color: null, currency: "ARS", paymentMethod: null, cardId: null, reminderDays, variable: false, note: null });
const sinTarjetas = { cards: [], items: [], statements: [], payments: [] };
const correr = (today: string, movements: Movement[], extra: Partial<Entrada> = {}) => analizar({ movements, categories: DEFAULT_CATEGORIES, fijos: [], tarjetas: sinTarjetas, limites: [], cobro: null, today, ...extra });
const claves = (data: { alertas: { clave: string }[] }) => data.alertas.map((alerta) => alerta.clave);

test("sin datos no inventa un límite", () => {
  const data = correr("2026-12-15", []);
  assert.equal(data.estado, "sin-datos");
  assert.equal(data.limite, null);
  assert.deepEqual([data.queda, data.faltaAhorrar], [null, 0]);
});

test("límite = ingresos - fijos - 10 % de ahorro, y dice los totales: cuánto se puede gastar y cuánto falta ahorrar", () => {
  // 1.000.000 - 300.000 - 100.000 = 600.000. Gastó 200.000: quedan 400.000 hasta fin de mes.
  const data = correr("2026-12-16", [sueldo("2026-12-01", 1_000_000), mov("2026-12-05", 200_000)], { fijos: fixedRowsFor([fijo("Alquiler", 300_000, 28)], [], [], "2026-12") });
  assert.equal(data.limite, 600_000);
  assert.equal(data.limiteOrigen, "ingresos");
  assert.equal(data.diasQuedan, 16);
  assert.deepEqual([data.queda, data.faltaAhorrar], [400_000, 100_000]);
  assert.match(data.detalle.replace(/\s/g, " "), /Podés gastar \$ 400\.000 hasta el 31\/12\.$/);
  assert.equal(data.estado, "poco");
});

test("mucho, un poco por encima, bien y poco según el ritmo", () => {
  const conGasto = (amount: number) => correr("2026-12-15", [mov("2026-12-02", amount)], { limites: [{ category: DIA_A_DIA, amount: 310_000 }] }).estado; // tocaría 150.000
  assert.equal(conGasto(200_000), "mucho");
  assert.equal(conGasto(165_000), "atencion");
  assert.equal(conGasto(150_000), "bien");
  assert.equal(conGasto(60_000), "poco");
  assert.equal(conGasto(320_000), "mucho");
});

test("pagar un fijo o una tarjeta no cuenta como gasto del día a día ni se descuenta dos veces", () => {
  const rows = fixedRowsFor([fijo("Alquiler", 300_000, 5)], [{ fixedId: "Alquiler", amount: 300_000 }], [], "2026-12");
  const data = correr("2026-12-16", [sueldo("2026-12-01", 1_000_000), mov("2026-12-05", 300_000, "hogar", { source: "fijo" }), mov("2026-12-06", 100_000)], { fijos: rows });
  assert.equal(data.gastado, 100_000);
  assert.equal(data.limite, 600_000);
  assert.equal(data.faltaPagar, 0);
  assert.equal(data.gastoTotal, 400_000);
});

test("lo dudoso y lo marcado «no es un gasto» no suman, y avisa que hay algo para confirmar", () => {
  const data = correr("2026-12-15", [mov("2026-12-02", 50_000), mov("2026-12-03", 90_000, "comida", { trust: "doubtful" }), mov("2026-12-03", 70_000, "comida", { excluded: true })], { limites: [{ category: DIA_A_DIA, amount: 300_000 }] });
  assert.equal(data.gastado, 50_000);
  assert.ok(claves(data).includes("revisar"));
});

test("compara con meses anteriores completos y al mismo día", () => {
  const historia = ["2026-09", "2026-10", "2026-11"].flatMap((month) => [mov(month + "-01", 100_000), mov(month + "-20", 100_000)]);
  const data = correr("2026-12-10", [...historia, mov("2026-12-03", 180_000)]);
  assert.equal(data.mesesComparados, 3);
  assert.equal(data.promedio, 200_000);
  assert.equal(data.habitualHoy, 100_000);
  assert.equal(data.limiteOrigen, "historial");
  assert.ok(claves(data).includes("cat-mas:comida"));
});

test("un mes empezado a la mitad no entra en el promedio", () => {
  const data = correr("2026-12-10", [mov("2026-10-20", 10_000), mov("2026-11-05", 200_000), mov("2026-12-03", 50_000)]);
  assert.equal(data.mesesComparados, 1);
  assert.equal(data.promedio, 200_000);
});

test("si el sueldo de este mes todavía no entró, usa el de los anteriores y lo dice", () => {
  const historia = ["2026-10", "2026-11"].flatMap((month) => [sueldo(month + "-01", 1_000_000), mov(month + "-02", 100_000)]);
  const data = correr("2026-12-03", [...historia, mov("2026-12-02", 10_000)]);
  assert.equal(data.ingresoEstimado, true);
  assert.equal(data.limite, 900_000);
  // Si el ingreso bajó de verdad (ya pasaron los días), no sigue contando con el viejo.
  const tarde = correr("2026-12-20", [...historia, sueldo("2026-12-01", 400_000), mov("2026-12-02", 10_000)]);
  assert.equal(tarde.ingresoEstimado, false);
  assert.equal(tarde.limite, 360_000);
});

test("límites por categoría: avisa al 80 % y al pasarse", () => {
  const limites = [{ category: "comida", amount: 100_000 }, { category: "ocio", amount: 50_000 }];
  const data = correr("2026-12-15", [mov("2026-12-02", 85_000), mov("2026-12-04", 60_000, "ocio")], { limites });
  assert.ok(claves(data).includes("cat-80:comida"));
  assert.ok(claves(data).includes("cat-100:ocio"));
  const justo = correr("2026-12-15", [mov("2026-12-02", 100_000)], { limites });
  assert.equal(justo.alertas.find((alerta) => alerta.clave === "cat-80:comida")?.titulo, "Llegaste al límite en Comida");
});

test("avisa si no alcanza para lo que falta pagar", () => {
  const data = correr("2026-12-15", [sueldo("2026-12-01", 500_000), mov("2026-12-02", 300_000)], { fijos: fixedRowsFor([fijo("Alquiler", 300_000, 28)], [], [], "2026-12") });
  assert.ok(claves(data).includes("no-alcanza"));
});

const naranja = [{ id: "n", name: "Naranja X", color: "#f60", dueDay: 10, provider: "naranjax" }];
const compra = (date: string, amount: number, description = "Coto (Naranja X)") => mov(date, amount, "comida", { source: "naranjax", trust: "verified", description });
const pago = (month: string, amount: number) => mov(month + "-10", amount, "tarjeta", { source: "tarjeta", description: "Resumen Naranja X", pagoDe: { cardId: "n", month } });

test("Naranja X: el pago del resumen suma solo lo que no había entrado compra por compra", () => {
  // La del 5/12 entra en el resumen de enero: en diciembre solo se descuenta la de noviembre.
  const lista = [compra("2026-11-20", 57_600), compra("2026-12-05", 20_000), pago("2026-12", 90_000)];
  const corregida = descontarCompras(lista, naranja);
  assert.deepEqual(corregida.map((item) => item.amount), [57_600, 20_000, 32_400]);
  assert.match(notaDelPago(corregida[2]), /90\.000.*57\.600/);
  assert.deepEqual(descontarCompras(corregida, naranja), corregida); // Pasar dos veces no descuenta dos veces.
  assert.equal(lista[2].amount, 90_000); // No toca los datos originales.
  assert.equal(correr("2026-12-15", lista, { tarjetas: { ...sinTarjetas, cards: naranja } }).gastoTotal, 52_400);
});

test("Naranja X: en cuotas se descuenta una por resumen, y lo que sobra pasa al siguiente", () => {
  const lista = [compra("2026-10-20", 600_000, "Fravega en 6 cuotas (Naranja X)"), pago("2026-11", 100_000), pago("2026-12", 130_000)];
  assert.deepEqual(descontarCompras(lista, naranja).slice(1).map((item) => item.amount), [0, 30_000]);
  const parcial = [compra("2026-10-20", 100_000), pago("2026-11", 60_000), pago("2026-12", 50_000)];
  assert.deepEqual(descontarCompras(parcial, naranja).slice(1).map((item) => item.amount), [0, 10_000]);
});

test("Naranja X: no descuenta de más (otra tarjeta, compra dudosa, borrada como gasto o sin compras)", () => {
  const visa = [{ ...naranja[0], provider: "visa" }];
  assert.equal(descontarCompras([compra("2026-11-20", 50_000), pago("2026-12", 90_000)], visa)[1].amount, 90_000);
  assert.equal(descontarCompras([{ ...compra("2026-11-20", 50_000), trust: "doubtful" }, pago("2026-12", 90_000)], naranja)[1].amount, 90_000);
  assert.equal(descontarCompras([{ ...compra("2026-11-20", 50_000), excluded: true }, pago("2026-12", 90_000)], naranja)[1].amount, 90_000);
  assert.equal(descontarCompras([pago("2026-12", 90_000)], naranja)[0].amount, 90_000);
});

test("Naranja X: el resumen sin pagar tampoco se descuenta dos veces de lo que podés gastar", () => {
  const statements = [{ id: "s", cardId: "n", month: "2026-12", total: 90_000, totalUsd: 0, dueDate: "2026-12-10", paid: false, source: "mail" }] as unknown as Entrada["tarjetas"]["statements"];
  const lista = [sueldo("2026-12-01", 1_000_000), compra("2026-11-20", 60_000)];
  const data = correr("2026-12-05", lista, { tarjetas: { ...sinTarjetas, cards: naranja, statements } });
  assert.equal(yaSumadoDelResumen(lista, naranja, "n", "2026-12", 90_000), 60_000);
  assert.deepEqual([data.faltaPagar, data.yaDescontado, data.reservado], [90_000, 60_000, 30_000]);
  assert.equal(data.limite, 870_000); // 1.000.000 - 30.000 - 100.000 de ahorro
});

test("el pago del resumen se reconoce por su referencia", () => {
  const row = { id: "1", description: "x", amount: 10, category: "tarjeta", movement_type: "gasto", movement_date: "2026-12-10", paid: true, created_at: "2026-12-10T12:00:00Z", external_id: "tarjeta:abc:2026-12" } as unknown as MovementRow;
  assert.deepEqual(fromRow(row).pagoDe, { cardId: "abc", month: "2026-12" });
  assert.equal(fromRow({ ...row, external_id: "gmail:1" } as MovementRow).pagoDe, null);
});

const meta = (name: string, target: number, saved: number, createdAt: string, savedAt: string | null = createdAt): Goal => ({ ...goalFromRow({ id: name, name, target, saved, saved_at: savedAt, created_at: createdAt, period: "anual", icon: "piggy" }) });
const ahorro = (date: string, amount: number, description = "Ahorro") => mov(date, amount, "ahorro", { description });

test("metas: lo ahorrado se suma solo, en orden, y si nombra una va a esa", () => {
  const metas = [meta("Notebook", 100_000, 0, "2026-11-02T00:00:00Z"), meta("Viaje a Córdoba", 100_000, 10_000, "2026-11-01T00:00:00Z")];
  const { metas: [notebook, viaje], sinMeta } = metasConMovimientos(metas, [ahorro("2026-12-01", 95_000), ahorro("2026-12-02", 20_000, "Ahorro notebook")]);
  assert.deepEqual([viaje.saved, viaje.auto, notebook.saved, notebook.auto, sinMeta], [100_000, 90_000, 25_000, 25_000, 0]);
  const otra = metasConMovimientos(metas, [ahorro("2026-12-01", 500_000)]);
  assert.equal(otra.sinMeta, 310_000);
  assert.deepEqual(metasConMovimientos(otra.metas, [ahorro("2026-12-01", 500_000)]), otra); // Repetirlo no suma de nuevo.
});

test("metas: lo escrito a mano es el punto de partida, y sin la migración 017 no se suma nada solo", () => {
  const lista = [ahorro("2026-12-01", 5_000), ahorro("2026-12-10", 7_000), mov("2026-12-11", 9_000, "comida"), { ...ahorro("2026-12-12", 3_000), excluded: true }];
  assert.equal(metasConMovimientos([meta("Viaje", 100_000, 40_000, "2026-11-01T00:00:00Z", "2026-12-05T00:00:00Z")], lista).metas[0].saved, 47_000);
  const vieja = metasConMovimientos([meta("Viaje", 100_000, 40_000, "2026-11-01T00:00:00Z", null)], lista);
  assert.deepEqual([vieja.metas[0].saved, vieja.metas[0].auto, vieja.sinMeta], [40_000, 0, 0]);
});

test("inflación: pasa los meses viejos a precios de hoy, y sin datos deja todo igual", () => {
  assert.equal(factorInflacion(null, "2026-10", "2026-12"), 1);
  assert.ok(Math.abs(factorInflacion({ "2026-11": 10, "2026-12": 20 }, "2026-10", "2026-12") - 1.32) < 1e-9);
  assert.ok(Math.abs(factorInflacion({ "2026-11": 10 }, "2026-10", "2026-12") - 1.21) < 1e-9); // Diciembre todavía no salió: se usa la última.
  const historia = ["2026-10", "2026-11"].flatMap((month) => [sueldo(month + "-01", 1_000_000), mov(month + "-02", 100_000)]);
  const data = correr("2026-12-10", [...historia, mov("2026-12-02", 50_000)], { inflacion: { "2026-11": 10, "2026-12": 10 } });
  assert.equal(data.ajustado, true);
  assert.equal(Math.round(data.promedio!), 115_500); // 121.000 y 110.000
  assert.equal(data.ingreso === 0 || data.ingresoEstimado, true);
  assert.equal(data.ingresoBase, 1_000_000); // El sueldo no se ajusta.
  assert.equal(correr("2026-12-10", [...historia, mov("2026-12-02", 50_000)]).ajustado, false);
});

test("límites automáticos: salen del promedio, y si ponés el tuyo manda ese", () => {
  const historia = ["2026-09", "2026-10", "2026-11"].flatMap((month) => [mov(month + "-01", 200_000), mov(month + "-03", 50_000, "ocio")]);
  const de = (data: ReturnType<typeof correr>, id: string) => data.categorias.find((entry) => entry.category.id === id)!;
  const data = correr("2026-12-10", [...historia, mov("2026-12-03", 20_000), mov("2026-12-04", 90_000, "ocio")], { limites: [{ category: "comida", amount: 150_000 }] });
  assert.deepEqual([de(data, "comida").limite, de(data, "comida").limiteOrigen], [150_000, "tuyo"]);
  assert.equal(de(data, "ocio").limiteOrigen, "auto");
  assert.equal(de(data, "ocio").limite, 50_000);
  assert.ok(claves(data).includes("cat-auto:ocio"));
  assert.ok(!claves(data).includes("cat-100:ocio"));
});

test("guía de presupuesto: usa lo que entró y lo que se gastó de verdad", () => {
  const data = correr("2026-12-16", [sueldo("2026-12-01", 1_000_000), mov("2026-12-05", 400_000), mov("2026-12-06", 30_000, "salud")], { fijos: fixedRowsFor([fijo("Alquiler", 300_000, 28)], [], [], "2026-12") });
  const fila = (key: string) => data.guia.find((entry) => entry.key === key)!;
  assert.equal(data.guia.reduce((total, entry) => total + entry.percentage, 0), 100);
  assert.deepEqual([fila("comida").gastado, fila("comida").parte], [400_000, 40]);
  assert.deepEqual([fila("hogar").gastado, fila("hogar").porPagar], [0, 300_000]);
  assert.equal(fila("personal").gastado, 30_000);
  assert.ok(data.consejos.length >= 1 && data.consejos.length <= 3);
  assert.match(data.consejos.join(" "), /ahorro/);
  assert.deepEqual(correr("2026-12-16", []).consejos, []);
});

test("al celular va una sola vez cada alerta, la más importante, sin vencimientos", () => {
  const data = correr("2026-12-15", [mov("2026-12-02", 120_000), mov("2026-12-04", 45_000, "ocio")], { limites: [{ category: "comida", amount: 100_000 }, { category: "ocio", amount: 50_000 }, { category: DIA_A_DIA, amount: 900_000 }], fijos: fixedRowsFor([fijo("Luz", 1000, 16)], [], [], "2026-12") });
  const primera = alertaParaAvisar(data, new Set());
  assert.equal(primera?.clave, "cat-100:comida");
  assert.equal(alertaParaAvisar(data, new Set(["2026-12|cat-100:comida"]))?.clave, "cat-80:ocio");
  assert.equal(alertaParaAvisar(data, new Set(["2026-12|cat-100:comida", "2026-12|cat-80:ocio"])), null);
});

test("a la IA no le llegan nombres, CBU, notas ni lugares", () => {
  const movements = [
    mov("2026-12-02", 80_000, "transferencias", { description: "Transferencia a Juana Secreta", counterpartyName: "Juana Secreta", counterpartyRef: "0000003100099999999999", note: "nota privada", place: { lat: -34.6, lng: -58.4, accuracy: 5, name: "Casa de Juana", address: "Calle Falsa 123", at: null } }),
    mov("2026-12-03", 70_000, "regalos", { description: "Transferencia a Juana Secreta" }),
    mov("2026-12-04", 60_000, "comida", { description: "Coto" }),
  ];
  const datos = { movements, fijos: [], tarjetas: sinTarjetas, cobro: null, today: "2026-12-15" };
  const texto = JSON.stringify(resumenParaIA(correr("2026-12-15", movements, { limites: [{ category: DIA_A_DIA, amount: 300_000 }] }), datos));
  for (const secreto of ["Juana", "Secreta", "0000003100099999999999", "nota privada", "Calle Falsa", "-34.6"]) assert.ok(!texto.includes(secreto), secreto);
  assert.ok(texto.includes("Coto"));
});

test("vencimientos con día de cobro: ni avisa lo ya pagado ni se saltea el que viene", () => {
  const avisos = (today: string, cobro: { dia: number | null; ultimoHabil: boolean }, pagados: Record<string, string[]>) => {
    const month = currentCycle(cobro, today);
    const rows = fixedRowsFor([fijo("luz-31", 1000, 31), fijo("alquiler-3", 1000, 3)], (pagados[month] ?? []).map((fixedId) => ({ fixedId, amount: 1000 })), [], month);
    return upcomingReminders(rows, month, today, cobro).map((entry) => entry.row.item.id + ":" + entry.days);
  };
  assert.deepEqual(avisos("2027-01-02", { dia: 5, ultimoHabil: false }, {}), ["alquiler-3:1"]);
  assert.deepEqual(avisos("2027-01-02", { dia: 5, ultimoHabil: false }, { "2026-12": ["alquiler-3"] }), []);
  assert.deepEqual(avisos("2026-12-31", { dia: null, ultimoHabil: true }, { "2027-01": ["luz-31"] }), ["alquiler-3:3"]);
});

test("cada mes de la persona tiene un vencimiento distinto, sin saltear ni repetir", () => {
  for (const cobro of [null, ...[1, 5, 15, 20, 28, 31].map((dia) => ({ dia, ultimoHabil: false })), { dia: null, ultimoHabil: true }]) {
    for (let day = 1; day <= 31; day++) {
      const dues = Array.from({ length: 14 }, (_, index) => dueDateIn(new Date(Date.UTC(2026, index, 15)).toISOString().slice(0, 7), day, cobro).slice(0, 7));
      assert.equal(new Set(dues).size, 14);
      assert.deepEqual([...dues].sort(), dues);
    }
  }
});

test("todos los días del año caen en el mes que dice el motor", () => {
  for (const cobro of [null, { dia: 5, ultimoHabil: false }, { dia: 28, ultimoHabil: false }, { dia: null, ultimoHabil: true }]) {
    for (let index = 0; index < 365; index++) {
      const today = new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10);
      const data = correr(today, [mov(today, 1000)], { cobro });
      assert.ok(data.from <= today && today <= data.to, today);
      assert.ok(data.diasQuedan >= 1 && data.dia + data.diasQuedan === data.diasTotal + 1, today);
      assert.equal(data.gastado, 1000);
      assert.deepEqual({ from: data.from, to: data.to }, cycleRange(data.month, cobro));
    }
  }
});

test("trae todas las filas aunque Supabase corte cada pedido en 1000", async () => {
  const rows = Array.from({ length: 2345 }, (_, index) => index);
  const result = await loadAllRows<number, null>(async (from, to) => ({ data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null }));
  assert.equal(result.data.length, 2345);
});

const conPlan = (name: string, target: number, saved: number, plan: { due: string; from: string; monthly: number }) => ({ ...meta(name, target, saved, "2026-10-01T00:00:00Z"), plan });

test("plan: reparte lo que falta entre los meses hasta la fecha y ofrece otros más tranquilos", () => {
  // 800.000 para marzo, a principio de diciembre: diciembre, enero y febrero.
  assert.deepEqual(planPara(800_000, "2026-12", "2027-03"), { due: "2027-03", from: "2026-12", monthly: 267_000 });
  const hoy = { month: "2026-12", dia: 5, diasTotal: 31 };
  const opciones = opcionesDePlan({ faltan: 800_000, hoy, due: "2027-03", ingreso: 1_500_000 });
  assert.deepEqual(opciones.map((item) => [item.titulo, item.due, item.monthly]), [["Para tu fecha", "2027-03", 267_000], ["Más tranquilo", "2027-06", 134_000], ["Sin apuro", "2027-11", 73_000]]);
  assert.equal(Math.round(opciones[0].parte!), 18);
  assert.equal(textoDelPlan(opciones[0]).replace(/\s/g, " "), "$ 267.000 por mes, de diciembre de 2026 a febrero de 2027");
  // Si entra cómodo en lo que gana, no hace falta ofrecer otra.
  assert.equal(opcionesDePlan({ faltan: 300_000, hoy, due: "2027-03", ingreso: 2_800_000 }).length, 1);
  // Sobre el final del mes se arranca con el que viene, salvo que la fecha ya esté encima.
  assert.equal(opcionesDePlan({ faltan: 800_000, hoy: { ...hoy, dia: 23 }, due: "2027-03", ingreso: 0 })[0].from, "2027-01");
  assert.deepEqual(opcionesDePlan({ faltan: 50_000, hoy: { ...hoy, dia: 23 }, due: "2027-01", ingreso: 0 })[0], { titulo: "Para tu fecha", due: "2027-01", from: "2026-12", monthly: 50_000, total: 50_000, parte: null });
  // Sin fecha ni ingresos también propone.
  assert.deepEqual(opcionesDePlan({ faltan: 600_000, hoy, due: null, ingreso: 0 }).map((item) => item.monthly), [200_000, 100_000, 50_000]);
  assert.deepEqual(opcionesDePlan({ faltan: 0, hoy, due: null, ingreso: 0 }), []);
});

test("plan: sabe si vas al día, si vas atrás y si se pasó la fecha", () => {
  const plan = { due: "2027-03", from: "2026-12", monthly: 100_000 };
  const en = (month: string, saved: number) => { const { completa, falta, atraso, nuevo } = estadoDeMeta(conPlan("Viaje", 300_000, saved, plan), month); return [completa, falta, atraso, nuevo && [nuevo.due, nuevo.monthly]]; };
  assert.deepEqual(en("2026-11", 0), [false, 0, 0, null]); // Todavía no arrancó.
  assert.deepEqual(en("2026-12", 0), [false, 100_000, 0, null]);
  assert.deepEqual(en("2026-12", 100_000), [false, 0, 0, null]); // Lo de este mes, listo.
  assert.deepEqual(en("2027-01", 0), [false, 200_000, 100_000, ["2027-03", 150_000]]);
  assert.deepEqual(en("2027-01", 98_000), [false, 102_000, 0, null]); // Una diferencia chica no es ir atrás.
  assert.deepEqual(en("2027-03", 200_000), [false, 100_000, 0, ["2027-04", 100_000]]);
  assert.deepEqual(en("2027-01", 300_000), [true, 0, 0, null]);
  assert.equal(estadoDeMeta(meta("Sin plan", 100, 0, "2026-10-01T00:00:00Z"), "2026-12").nuevo, null);
});

test("plan: el ahorro sin nombre se reparte según lo que pide cada plan", () => {
  const metas = [conPlan("Viaje", 900_000, 0, { due: "2027-06", from: "2026-12", monthly: 100_000 }), conPlan("Notebook", 900_000, 0, { due: "2027-06", from: "2026-12", monthly: 50_000 }), meta("Otra", 900_000, 0, "2026-01-01T00:00:00Z")];
  assert.deepEqual(metasConMovimientos(metas, [ahorro("2026-12-01", 150_000)]).metas.map((goal) => [goal.saved, goal.ultimo]), [[100_000, "2026-12-01"], [50_000, "2026-12-01"], [0, null]]);
  assert.deepEqual(metasConMovimientos(metas, [ahorro("2026-12-01", 30_000, "Ahorro notebook")]).metas.map((goal) => goal.saved), [0, 30_000, 0]);
  assert.equal(metasConMovimientos(metas, [ahorro("2026-12-01", 2_000_000)]).metas[2].saved, 200_000); // Completas las del plan, sigue la otra.
});

test("plan: una meta puede esperar a que termine la otra, y mientras tanto no se lleva nada", () => {
  const hoy = { month: "2026-12", dia: 5, diasTotal: 31 };
  const viaje = conPlan("Viaje", 600_000, 0, { due: "2027-03", from: "2026-12", monthly: 200_000 });
  const opciones = opcionesDePlan({ faltan: 500_000, hoy, due: null, ingreso: 1_000_000, otras: [viaje] });
  const { titulo, from, due, monthly, total, parte } = opciones.at(-1)!;
  assert.deepEqual([titulo, from, due, monthly, total, parte], ["Cuando termines «Viaje»", "2027-03", "2027-06", 167_000, 167_000, 16.7]);
  assert.deepEqual([opciones[0].monthly, opciones[0].total, Math.round(opciones[0].parte!)], [167_000, 367_000, 37]); // Las dos a la vez.
  assert.equal(opcionesDePlan({ faltan: 500_000, hoy, due: "2027-02", ingreso: 1_000_000, otras: [viaje] }).some((item) => item.titulo.startsWith("Cuando")), false); // La quiere antes.
  // Al editar: se puede seguir igual, y si cambia el costo el plan sigue este mes (o el que viene, si lo de este ya está).
  assert.deepEqual(opcionesDePlan({ faltan: 600_000, hoy: { ...hoy, dia: 28 }, due: "2027-03", ingreso: 0, actual: viaje.plan, desde: mesQueSigue(estadoDeMeta(viaje, "2026-12"), "2026-12") })[0], { titulo: "Tu plan", ...viaje.plan, total: 200_000, parte: null });
  assert.equal(opcionesDePlan({ faltan: 900_000, hoy: { ...hoy, dia: 28 }, due: "2027-03", ingreso: 0, desde: mesQueSigue(estadoDeMeta(viaje, "2026-12"), "2026-12") })[0].monthly, 300_000);
  assert.equal(mesQueSigue(estadoDeMeta({ ...viaje, saved: 200_000 }, "2026-12"), "2026-12"), "2027-01");
  const celular = conPlan("Celular", 500_000, 0, { due: "2027-06", from: "2027-03", monthly: 167_000 });
  assert.deepEqual(metasConMovimientos([celular, viaje], [ahorro("2026-12-05", 100_000)]).metas.map((goal) => goal.saved), [0, 100_000]);
  // El total es el del mes más cargado: «Viaje» y «Celular» no coinciden nunca.
  assert.equal(opcionesDePlan({ faltan: 600_000, hoy, due: "2027-06", ingreso: 0, otras: [viaje, celular] })[0].total, 300_000);
  const data = correr("2026-12-06", [sueldo("2026-12-01", 1_000_000)], { metas: [celular, viaje] });
  assert.deepEqual([data.faltaAhorrar, data.queda, data.metas.map((item) => etiquetaDeMeta(item, data.month).texto)], [200_000, 800_000, ["Arranca después", "En camino"]]);
});

test("plan: ajusta el límite del mes, la guía y las sugerencias", () => {
  const lista = [sueldo("2026-12-01", 1_000_000), mov("2026-12-05", 100_000)];
  const metas = [conPlan("Viaje", 600_000, 0, { due: "2027-03", from: "2026-12", monthly: 200_000 })];
  const sin = correr("2026-12-12", lista), con = correr("2026-12-12", lista, { metas });
  assert.deepEqual([sin.limite, con.limite, con.planDelMes], [900_000, 800_000, 200_000]);
  assert.equal(con.guia.find((fila) => fila.key === "ahorro")!.percentage, 20);
  assert.ok(con.guia.find((fila) => fila.key === "personal")!.percentage < 10);
  assert.ok(con.consejos.some((texto) => texto.includes("«Viaje»")));
  assert.ok(claves(con).includes("meta-mes:Viaje"));
  // Al separarlo no cambia lo que puede gastar y deja de recordarlo.
  const separado = [...lista, ahorro("2026-12-02", 200_000)];
  const listo = correr("2026-12-12", separado, { metas: metasConMovimientos(metas, separado).metas });
  assert.deepEqual([listo.limite, listo.planDelMes, claves(listo).some((clave) => clave.startsWith("meta-"))], [800_000, 0, false]);
});

test("ingreso aproximado: se usa hasta que entra el de verdad, y avisa si entró de más o de menos", () => {
  const extra = { ingresoDeclarado: 1_000_000 };
  assert.deepEqual([correr("2026-12-03", [], extra).ingresoBase, correr("2026-12-03", [], extra).limite], [1_000_000, 900_000]);
  assert.equal(correr("2026-12-15", [sueldo("2026-12-05", 500_000)], extra).ingresoBase, 1_000_000); // Cobra en dos partes.
  const menos = correr("2026-12-25", [sueldo("2026-12-05", 500_000)], extra);
  assert.deepEqual([menos.ingresoBase, claves(menos).includes("ingreso-menos")], [500_000, true]);
  assert.equal(claves(correr("2026-12-10", [sueldo("2026-12-05", 1_080_000)], extra)).some((clave) => clave.startsWith("extra:")), false);
  const aguinaldo = sueldo("2026-12-18", 500_000);
  const mas = correr("2026-12-19", [sueldo("2026-12-05", 1_000_000), aguinaldo], { ...extra, metas: [conPlan("Viaje", 900_000, 0, { due: "2027-03", from: "2026-12", monthly: 300_000 })] });
  const alerta = mas.alertas.find((item) => item.clave === "extra:" + aguinaldo.id)!;
  assert.equal(mas.ingresoExtra, 500_000);
  assert.match(alerta.detalle.replace(/\s/g, " "), /«Viaje», te queda en \$ 134\.000 por mes/);
  assert.equal(alertaParaAvisar(mas, new Set())!.clave, alerta.clave); // Una buena noticia va antes que lo que conviene mirar.
  assert.equal(alertaParaAvisar(mas, new Set(["2026-12|" + alerta.clave]))!.clave, "meta-mes:Viaje");
  // Lo que dijo quedó viejo: todos los meses entra bastante más.
  const historia = ["2026-10", "2026-11"].flatMap((month) => [sueldo(month + "-01", 1_400_000), mov(month + "-02", 1_000)]);
  assert.equal(correr("2026-12-05", historia, extra).ingresoHabitual, 1_400_000);
});

test("empezar a mitad de mes: se cuenta desde ese día y no se felicita por no haber cargado nada", () => {
  const nuevo = correr("2026-12-23", [], { ingresoDeclarado: 3_100_000 });
  assert.deepEqual([nuevo.arranque, nuevo.titulo, nuevo.limite], ["2026-12-23", "¡Arrancamos!", 810_000]); // 9 de los 31 días de 2.790.000.
  assert.deepEqual([nuevo.queda, nuevo.faltaAhorrar, claves(nuevo)], [810_000, 0, []]); // Sin plan, no se le pide el ahorro de un mes entero.
  const despues = correr("2026-12-27", [mov("2026-12-23", 400_000)], { ingresoDeclarado: 3_100_000 });
  assert.deepEqual([despues.arranque, despues.esperado, despues.estado], ["2026-12-23", 450_000, "bien"]);
  assert.equal(correr("2026-12-23", [sueldo("2026-12-01", 3_100_000)]).arranque, null); // Con el mes cargado desde el principio, no cambia nada.
});

test("reparto de la bienvenida: suma 100 y respeta lo que pide el plan", () => {
  const reparto = repartoDe(2_800_000);
  assert.equal(reparto.reduce((total, item) => total + item.percentage, 0), 100);
  assert.deepEqual(reparto.map((item) => item.percentage), [65, 15, 10, 10]);
  assert.equal(reparto[3].amount, 280_000);
  const conMeta = repartoDe(2_800_000, 20);
  assert.equal(conMeta[3].percentage, 20);
  assert.equal(conMeta.reduce((total, item) => total + item.percentage, 0), 100);
});

test("comparar con el mes anterior: a la misma altura, no medio mes contra uno entero", () => {
  const datos = [sueldo("2026-11-02", 1000), mov("2026-11-05", 100), mov("2026-11-25", 900), sueldo("2026-12-02", 1200), mov("2026-12-05", 150)];
  assert.deepEqual(compararConElAnterior(datos, "2026-12", null, "2026-12-10"), { ingresos: 20, gastos: 50, contra: "nov" });
  // Un mes ya cerrado se compara entero.
  assert.equal(compararConElAnterior(datos, "2026-12", null, "2027-01-15").gastos, -85);
});

test("comparar: sin nada enfrente, o si quedó igual, no muestra un número", () => {
  assert.deepEqual(compararConElAnterior([mov("2026-12-05", 150)], "2026-12", null, "2026-12-10"), { ingresos: null, gastos: null, contra: "nov" });
  assert.equal(compararConElAnterior([mov("2026-11-05", 150), mov("2026-12-05", 150)], "2026-12", null, "2026-12-10").gastos, null);
  // El 31 contra un mes de 30: entra todo el mes anterior y nada del que sigue.
  assert.equal(compararConElAnterior([mov("2026-11-30", 100), mov("2026-12-01", 200)], "2026-12", null, "2026-12-31").gastos, 100);
  // Del 1 de enero para atrás cambia el año.
  assert.equal(compararConElAnterior([mov("2026-12-01", 100), mov("2027-01-01", 300)], "2027-01", null, "2027-01-01").gastos, 200);
});

test("los gráficos arrancan en el primer mes con datos, y nunca muestran menos de dos", () => {
  const hay = (n: number) => n > 0;
  assert.deepEqual(sinMesesVacios([0, 0, 0, 5, 0, 7], hay), [5, 0, 7]);
  assert.deepEqual(sinMesesVacios([0, 0, 0, 7], hay), [0, 7]);
  assert.deepEqual(sinMesesVacios([0, 0, 0], hay), [0, 0]);
  assert.deepEqual(sinMesesVacios([3], hay), [3]);
});

test("el anillo: los arcos llenan la vuelta sin pisarse, y lo que no tiene plata no aparece", () => {
  const vuelta = 600, grosor = 20, aire = 5;
  const partes = [{ id: "a", value: 700 }, { id: "b", value: 0 }, { id: "c", value: 299 }, { id: "d", value: 1 }];
  const anillo = arcos(partes, vuelta, grosor, aire);
  assert.deepEqual(anillo.map((arco) => arco.visible), [true, false, true, true]);
  const visibles = anillo.filter((arco) => arco.visible);
  assert.ok(Math.abs(visibles.reduce((sum, arco) => sum + arco.largo + grosor + aire, 0) - vuelta) < 0.1);
  visibles.slice(1).forEach((arco, index) => assert.ok(arco.desde >= visibles[index].desde + visibles[index].largo + grosor + aire - 0.01));
  assert.equal(arcos([{ id: "a", value: 5 }], vuelta, grosor)[0].largo, vuelta);
  assert.ok(arcos([], vuelta, grosor).length === 0 && arcos([{ id: "a", value: 0 }], vuelta, grosor)[0].visible === false);
});

test("el saludo usa solo el primer nombre", () => {
  assert.equal(primerNombre("  ana maría pérez "), "Ana");
  assert.equal(primerNombre(""), "");
  assert.equal(inicial(" ñandú"), "Ñ");
  assert.equal(inicial("  "), "?");
});

test("cómo llegar a la meta: pasos con los números de la persona, y solo nombra gastos que se pueden bajar", () => {
  const pasos = (movements: Movement[], goal: Goal, extra: Partial<Entrada> = {}) => {
    const data = correr("2026-12-12", movements, { metas: [goal], ...extra });
    return pasosParaLlegar(data, data.metas[0]).map((paso) => (paso.titulo + ". " + paso.detalle).replace(/\s/g, " "));
  };
  const viaje = conPlan("Viaje", 600_000, 0, { due: "2027-03", from: "2026-12", monthly: 200_000 });
  const conSalidas = pasos([sueldo("2026-12-01", 1_000_000), mov("2026-12-05", 300_000, "ocio"), mov("2026-12-06", 400_000, "impuestos")], viaje);
  assert.equal(conSalidas[0], "Separá $ 200.000 este mes. Te faltan $ 600.000 para llegar en marzo de 2027.");
  assert.match(conSalidas[1], /^Reducí gastos en personal y salidas\. Ahí va el 30 % de tus ingresos/); // Impuestos se lleva más, pero no se puede bajar.
  assert.match(conSalidas[2], /^Podés gastar hasta \$ 100\.000\. Es lo que te queda hasta el 31\/12, con el ahorro ya descontado\.$/);

  assert.match(pasos([sueldo("2026-12-01", 1_000_000)], viaje)[1], /^Mantené tus gastos como están/);
  assert.match(pasos([sueldo("2026-12-01", 1_000_000)], meta("Notebook", 500_000, 0, "2026-01-01T00:00:00Z"))[0], /^Ponele una fecha a tu meta\. Te faltan \$ 500\.000\./);
  const sinIngreso = pasos([], viaje);
  assert.equal(sinIngreso.length, 2);
  assert.match(sinIngreso[1], /^Indicá tu ingreso mensual/);
  assert.match(pasos([sueldo("2026-12-01", 1_000_000)], conPlan("Viaje", 600_000, 200_000, { due: "2027-03", from: "2026-12", monthly: 200_000 }))[0], /^Este mes ya cumpliste/);
});

const HOY = "2026-12-28", DESDE = "2026-12-25";
const entro = (amount: number, extra: Partial<Movement> = {}) => mov(HOY, amount, "otros-ingresos", { type: "ingreso", trust: "auto", ...extra } as Partial<Movement>);

test("Pris festeja solo los ingresos nuevos, y cada uno una vez", () => {
  const viejo = entro(50_000, { date: "2026-12-20" }), estaba = entro(80_000), gasto = mov(HOY, 9_000);
  // La primera vez anota los que ya estaban, sin festejar.
  assert.deepEqual(plataNueva([viejo, estaba, gasto], null, DESDE, HOY), { ids: [estaba.id], nuevos: [] });
  const nuevo = entro(200_000);
  assert.deepEqual(plataNueva([viejo, estaba, gasto, nuevo], [estaba.id], DESDE, HOY).nuevos, [nuevo]);
  assert.deepEqual(plataNueva([viejo, estaba, gasto, nuevo], [estaba.id, nuevo.id], DESDE, HOY).nuevos, []);
});

test("reconoce el sueldo por la categoría, por el texto o por el día y el monto", () => {
  const cobro = { dia: 28, ultimoHabil: false }, conDia = { cobro, ingreso: 1_000_000 };
  assert.equal(esSueldo(sueldo(HOY, 10), { cobro: null, ingreso: null }), true);
  assert.equal(esSueldo(entro(10, { description: "Acreditación de haberes" }), { cobro: null, ingreso: null }), true);
  assert.equal(esSueldo(entro(900_000), conDia), true);
  assert.equal(esSueldo(entro(200_000), conDia), false); // Es poco para ser el sueldo.
  assert.equal(esSueldo(entro(900_000, { date: "2026-12-12" }), conDia), false); // Lejos del día de cobro.
  assert.equal(esSueldo(entro(900_000), { cobro: null, ingreso: 1_000_000 }), false);
});

test("las animaciones de Pris empiezan y terminan con su cara de siempre", () => {
  for (const tipo of ["plata", "cobro"] as const) {
    const lista = cuadros(tipo), quieta = { ojos: [{ abierto: 1, ancho: 1, signo: 0 }, { abierto: 1, ancho: 1, signo: 0 }], verde: 0, signo: 0 };
    for (const c of [lista[0]!, lista.at(-1)!]) {
      assert.deepEqual({ ojos: c.ojos, verde: c.verde, signo: c.signo }, quieta);
      assert.ok(Math.abs(c.salto) < 0.01 && Math.abs(c.alto - 1) < 0.01);
    }
    assert.ok(lista.some((c) => c.verde === 1 && c.ojos.every((ojo) => ojo.signo === 1 && ojo.ancho > 0.95))); // En el medio, los dos $ de frente.
  }
  // La del té se repite: el último cuadro tiene que caer justo en el primero.
  const planos = (s: Sorbo) => [s.taza.x, s.taza.y, s.taza.giro, s.mano.x, s.mano.y, s.ojos.x, s.ojos.y, s.ojos.abierto, ...s.cejas, s.vapor[0].opacidad, s.vapor[1].opacidad, s.inclina];
  planos(sorbos[0]!).forEach((valor, i) => assert.ok(Math.abs(valor - planos(sorbos.at(-1)!)[i]!) < 0.05, "salta en " + i));
  // Las ZZZ también: siempre hay alguna a la vista, y cada una vuelve abajo cuando ya no se ve.
  assert.ok(suenos.every((tres) => tres.some((z) => z.opacidad > 0.9)));
  suenos.slice(1).forEach((tres, n) => tres.forEach((z, i) => { const antes = suenos[n]![i]!; if (z.y > antes.y) assert.ok(z.opacidad < 0.1 && antes.opacidad < 0.1); }));
});
