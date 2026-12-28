// Avisos web: cifra el aviso para un navegador (RFC 8291, aes128gcm) y firma el pedido con la clave del servidor (VAPID, RFC 8292).
// El servicio de Apple, Google, Mozilla o Microsoft lo entrega sin poder leerlo. Usa solo WebCrypto: sin dependencias.

export type Suscripcion = { endpoint: string; p256dh: string; auth: string };
export type ClaveWeb = { publica: string; privada: JsonWebKey };

const P256 = { name: "ECDH", namedCurve: "P-256" };
const FIRMA = { name: "ECDSA", namedCurve: "P-256" };
const REGISTRO = 4096;
const SERVICIOS = /^https:\/\/((?:[a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)\/\S+$/;
const utf8 = (text: string) => new TextEncoder().encode(text);

export function aBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export const deBase64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

function unir(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

export async function crearClave(): Promise<ClaveWeb> {
  const pair = await crypto.subtle.generateKey(FIRMA, true, ["sign", "verify"]) as CryptoKeyPair;
  return { publica: aBase64(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))), privada: await crypto.subtle.exportKey("jwk", pair.privateKey) };
}

async function hkdf(salt: Uint8Array, secret: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey("raw", secret as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, length * 8));
}

// fijo: solo para comprobarlo contra el ejemplo de la RFC. En uso real, la sal y el par de claves son nuevos en cada aviso.
export async function cifrar(texto: string, { p256dh, auth }: Pick<Suscripcion, "p256dh" | "auth">, fijo?: { sal: Uint8Array; par: CryptoKeyPair }) {
  const navegador = deBase64(p256dh);
  const par = fijo?.par ?? await crypto.subtle.generateKey(P256, true, ["deriveBits"]) as CryptoKeyPair;
  const sal = fijo?.sal ?? crypto.getRandomValues(new Uint8Array(16));
  const propia = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const otra = await crypto.subtle.importKey("raw", navegador as BufferSource, P256, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: otra }, par.privateKey, 256));
  const base = await hkdf(deBase64(auth), compartido, unir(utf8("WebPush: info\0"), navegador, propia), 32);
  const clave = await crypto.subtle.importKey("raw", await hkdf(sal, base, utf8("Content-Encoding: aes128gcm\0"), 16) as BufferSource, "AES-GCM", false, ["encrypt"]);
  const nonce = await hkdf(sal, base, utf8("Content-Encoding: nonce\0"), 12);
  // El 2 del final marca que es el último (y único) registro.
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, clave, unir(utf8(texto), new Uint8Array([2])) as BufferSource));
  const tamano = new Uint8Array(4);
  new DataView(tamano.buffer).setUint32(0, REGISTRO);
  return unir(sal, tamano, new Uint8Array([propia.length]), propia, cifrado);
}

export async function firmar(endpoint: string, clave: ClaveWeb, contacto: string, ahora = Date.now()) {
  const parte = (value: unknown) => aBase64(utf8(JSON.stringify(value)));
  const cuerpo = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(endpoint).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: contacto });
  const { kty, crv, x, y, d } = clave.privada;
  const key = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, FIRMA, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(cuerpo)));
  return "vapid t=" + cuerpo + "." + aBase64(firma) + ", k=" + clave.publica;
}

// "vencida": el navegador ya no recibe (se borró la app o se sacó el permiso) y hay que olvidarlo.
export async function mandarWeb(suscripcion: Suscripcion, clave: ClaveWeb, contacto: string, texto: string): Promise<"ok" | "vencida" | "error"> {
  if (!SERVICIOS.test(suscripcion.endpoint)) return "vencida";
  const response = await fetch(suscripcion.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "Content-Encoding": "aes128gcm", TTL: "86400", Urgency: "high", Authorization: await firmar(suscripcion.endpoint, clave, contacto) },
    body: await cifrar(texto, suscripcion) as BodyInit,
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  const detalle = response.ok ? "" : (await response.text().catch(() => "")).slice(0, 200);
  if (response.ok) { await response.body?.cancel().catch(() => {}); return "ok"; }
  if (response.status === 404 || response.status === 410) return "vencida";
  console.error("mandarWeb", new URL(suscripcion.endpoint).host, response.status, detalle);
  return "error";
}
