// Notificaciones de los bancos (Android o atajo de iPhone): qué se suma solo, qué queda para revisar y qué se descarta. Todo con datos inventados.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CON_NOTIFICACION, cuentaDelAtajo, enlaceDelAtajo, pasosDelAtajo, versionDelAtajo } from "../shared/atajo";
import { ultimaLectura } from "../shared/conexion";
import { findProvider } from "../shared/providers";
import { ENTIDADES } from "../supabase/functions/_shared/lectores/entidades";
import { leerFrase } from "../supabase/functions/_shared/lectores/push";
import type { Lectura } from "../supabase/functions/_shared/lectores/tipos";

const UALA = { id: "uala", nombre: "Ualá" }, NACION = { id: "nacion", nombre: "Banco Nación" };
const leer = (texto: string, ent = UALA, titulo = ""): Lectura => leerFrase({ canal: "push", clave: "x", remitente: "", titulo, texto, recibido: new Date("2026-12-31T15:00:00Z"), proveedor: ent.id }, ent, "Robin Ejemplo");
const corto = (lectura: Lectura) => (lectura && "tipo" in lectura ? [lectura.tipo, lectura.monto, lectura.descripcion] : lectura);

test("compras, transferencias y plata que entra se leen solas", () => {
  assert.deepEqual(corto(leer("Pagaste $ 31.700,50 en BEBIDAS DEL CENTRO.")), ["gasto", 31700.5, "Bebidas Del Centro"]);
  assert.deepEqual(corto(leer("Tu compra en Kiosco Sol por $1.500 fue aprobada", UALA, "¡Listo!")), ["gasto", 1500, "Kiosco Sol"]);
  assert.deepEqual(corto(leer("Le transferiste $ 22.000 a Kim Demo.")), ["gasto", 22000, "Transferencia a Kim Demo"]);
  assert.deepEqual(corto(leer("Sam Demo te transfirió $ 11.000")), ["ingreso", 11000, "Transferencia de Sam Demo"]);
  assert.deepEqual(corto(leer("Recibiste una transferencia de Alex Prueba por $ 90.000", NACION)), ["ingreso", 90000, "Transferencia de Alex Prueba"]);
});

test("un pase entre cuentas propias se reconoce y no es un gasto ni un ingreso", () => {
  for (const texto of ["Transferiste $ 50.000 a Robin Ejemplo", "Robin Ejemplo te transfirió $ 50.000"]) {
    const lectura = leer(texto);
    assert.ok(lectura && "tipo" in lectura && lectura.propia, texto);
  }
});

test("promos, condiciones, códigos y lo que no pasó no se suman solos", () => {
  for (const texto of ["Si pagaste $ 5.000 en Kiosco Sol participás", "¡Ganá $ 100.000 en premios!", "Tu código es 123456", "Te devolvemos $ 2.000: pagaste $ 10.000 en Kiosco Sol"]) assert.ok(!corto(leer(texto)) , texto);
  for (const texto of ["Rechazamos tu compra de $ 5.000 en Kiosco Sol", "No pudimos procesar tu pago de $ 5.000 a Kim Demo", "Tu compra de $ 5.000 en Kiosco Sol no fue aprobada", "Saldo insuficiente: tu compra de $ 5.000 en Kiosco Sol"]) assert.deepEqual(leer(texto), { descartar: "no llegó a pasar" }, texto);
  // La compra con la tarjeta de crédito de Ualá viene en el resumen: sumarla acá sería contarla dos veces.
  const credito = leer("Pagaste $ 9.000 en Kiosco Sol con tu tarjeta de crédito");
  assert.ok(credito && "descartar" in credito);
});

test("el atajo ofrece las mismas cuentas que sabe leer el servidor, y todas tienen nombre", () => {
  assert.deepEqual([...CON_NOTIFICACION].sort(), ENTIDADES.map((item) => item.id).sort());
  for (const id of CON_NOTIFICACION) { assert.ok(findProvider(id), id); assert.equal(cuentaDelAtajo(versionDelAtajo(id)), id); assert.ok(versionDelAtajo(id).length <= 20, id); }
  assert.deepEqual([cuentaDelAtajo("1.0.0"), cuentaDelAtajo("atajo:otra"), cuentaDelAtajo(null)], [null, null, null]);
  assert.equal(enlaceDelAtajo("https://ejemplo.test/", "abc", "uala"), "https://ejemplo.test/functions/v1/notificaciones/atajo/abc/uala");
  assert.match(pasosDelAtajo("uala").join(" "), /Ualá/);
});

test("la última lectura es la más nueva entre la diaria y el aviso al instante", () => {
  const vieja = "2026-12-31T09:00:00+00:00", nueva = "2026-12-31T18:00:00.123Z";
  assert.deepEqual([ultimaLectura({ last_sync_at: vieja, last_push_at: nueva }), ultimaLectura({ last_sync_at: nueva, last_push_at: vieja }), ultimaLectura({ last_sync_at: vieja }), ultimaLectura({ last_sync_at: null })], [nueva, nueva, vieja, null]);
});
