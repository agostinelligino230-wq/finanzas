import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { aBase64, cifrar, crearClave, deBase64, firmar, mandarWeb } from "../supabase/functions/_shared/webpush";

// El ejemplo de la RFC 8291, sección 5.
const RFC = {
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  privada: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  publica: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  sal: "DGv6ra1nlYgDCS1FRnbzlw",
  resultado: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

test("el cifrado da lo mismo que el ejemplo de la RFC 8291", async () => {
  const punto = deBase64(RFC.publica);
  const jwk = { kty: "EC", crv: "P-256", x: aBase64(punto.slice(1, 33)), y: aBase64(punto.slice(33)) };
  const algoritmo = { name: "ECDH", namedCurve: "P-256" };
  const par = {
    publicKey: await crypto.subtle.importKey("jwk", jwk, algoritmo, true, []),
    privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: RFC.privada }, algoritmo, false, ["deriveBits"]),
  };
  assert.equal(aBase64(await cifrar("When I grow up, I want to be a watermelon", RFC, { sal: deBase64(RFC.sal), par })), RFC.resultado);
});

test("cada aviso sale con sal y claves nuevas", async () => {
  assert.notEqual(aBase64(await cifrar("hola", RFC)), aBase64(await cifrar("hola", RFC)));
});

test("la firma sirve solo para ese servicio, vence en 12 horas y se comprueba con la clave pública", async () => {
  const clave = await crearClave();
  assert.equal(clave.publica.length, 87);
  const ahora = Date.UTC(2026, 11, 28);
  const header = await firmar("https://web.push.apple.com/abc?x=1", clave, "https://ejemplo.test", ahora);
  const [, jwt, k] = header.match(/^vapid t=(\S+), k=(\S+)$/)!;
  assert.equal(k, clave.publica);
  const [cabeza, cuerpo, firma] = jwt.split(".");
  assert.deepEqual(JSON.parse(new TextDecoder().decode(deBase64(cuerpo))), { aud: "https://web.push.apple.com", exp: ahora / 1000 + 43200, sub: "https://ejemplo.test" });
  const publica = await crypto.subtle.importKey("raw", deBase64(clave.publica), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publica, deBase64(firma), new TextEncoder().encode(cabeza + "." + cuerpo)));
});

test("el servidor solo le escribe a los servicios de avisos conocidos", async () => {
  const clave = await crearClave();
  const original = globalThis.fetch;
  const pedidos: string[] = [];
  globalThis.fetch = (async (url: string) => { pedidos.push(url); return new Response(null, { status: 201 }); }) as typeof fetch;
  try {
    const mandar = (endpoint: string) => mandarWeb({ endpoint, p256dh: RFC.p256dh, auth: RFC.auth }, clave, "https://ejemplo.test", "hola");
    for (const malo of ["http://web.push.apple.com/a", "https://evil.test/a", "https://push.apple.com.evil.test/a", "https://evil.test/push.apple.com/", "https://x@evil.test/a", "https://evilpush.apple.com/a", "https://fcm.googleapis.com:8443/a", "https://127.0.0.1/a"]) assert.equal(await mandar(malo), "vencida", malo);
    assert.deepEqual(pedidos, []);
    for (const bueno of ["https://web.push.apple.com/a", "https://fcm.googleapis.com/fcm/send/a:b", "https://updates.push.services.mozilla.com/wpush/v2/a", "https://wns2-par02p.notify.windows.com/w/?token=a"]) assert.equal(await mandar(bueno), "ok", bueno);
    assert.equal(pedidos.length, 4);
  } finally { globalThis.fetch = original; }
});

// public/avisos-sw.js con un navegador de mentira. abiertas: las ventanas de la app que ya estaban abiertas.
function receptor(abiertas: { focus: () => Promise<void>; navigate: (url: string) => Promise<void> }[] = []) {
  const oyentes: Record<string, (event: object) => void> = {};
  const mostradas: { titulo: string; body: string; data: { url?: string } }[] = [];
  const nuevas: string[] = [];
  const self = {
    addEventListener: (tipo: string, oyente: (event: object) => void) => { oyentes[tipo] = oyente; },
    location: { origin: "https://ejemplo.test" },
    registration: { showNotification: async (titulo: string, opciones: { body: string; data: { url?: string } }) => { mostradas.push({ titulo, ...opciones }); } },
    clients: { matchAll: async () => abiertas, openWindow: async (url: string) => { nuevas.push(url); } },
  };
  runInNewContext(readFileSync("public/avisos-sw.js", "utf8"), { self, URL });
  const disparar = async (tipo: string, event: object) => { let espera: unknown; oyentes[tipo]({ ...event, waitUntil: (promesa: unknown) => { espera = promesa; } }); await espera; };
  return { mostradas, nuevas, recibir: (data: unknown) => disparar("push", { data }), tocar: (url: unknown) => disparar("notificationclick", { notification: { close() {}, data: { url } } }) };
}

test("siempre se muestra algo, aunque el aviso venga vacío o roto", async () => {
  const { mostradas, recibir } = receptor();
  await recibir({ json: () => ({ titulo: "Gastaste $ 1", texto: "Coto", url: "/movimientos" }) });
  await recibir(null);
  await recibir({ json: () => { throw new Error("roto"); } });
  assert.deepEqual(mostradas.map((item) => item.titulo), ["Gastaste $ 1", "Finanzas Personales", "Finanzas Personales"]);
  assert.equal(mostradas[0].data.url, "/movimientos");
});

test("al tocar una alerta se abre su pantalla, siempre dentro de la app", async () => {
  const cerrada = receptor();
  for (const url of ["/gastos-fijos", "/", "https://evil.test/", "//evil.test", "/\\evil.test", undefined]) await cerrada.tocar(url);
  assert.deepEqual(cerrada.nuevas, ["gastos-fijos", "", "", "", "", ""].map((ruta) => "https://ejemplo.test/" + ruta));
  const pasos: string[] = [];
  const abierta = receptor([{ focus: async () => { pasos.push("foco"); }, navigate: async (url) => { pasos.push(url); } }]);
  await abierta.tocar("/asistente");
  assert.deepEqual([pasos, abierta.nuevas], [["foco", "https://ejemplo.test/asistente"], []]);
  const falla = receptor([{ focus: async () => { throw new Error("no se puede"); }, navigate: async () => {} }]);
  await falla.tocar("/asistente");
  assert.deepEqual(falla.nuevas, ["https://ejemplo.test/asistente"]);
});
