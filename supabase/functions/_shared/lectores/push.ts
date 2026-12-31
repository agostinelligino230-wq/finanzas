// Lectores de notificaciones del celular: las que cuentan un movimiento con una frase completa («Pagaste $ 1.500 en Kiosco Sol»,
// «Alex Prueba te transfirió $ 11.000»). Sirven para cualquier entidad y suman solas, porque dicen cuánto, hacia dónde y con quién.
// Lo que no entra en ninguna de estas frases pasa por el lector genérico y queda «para revisar».
import type { Aviso, Lector, Lectura } from "./tipos.ts";
import { ENTIDADES } from "./entidades.ts";
import { NO_ES } from "./generico.ts";
import { pasePropio } from "./mail.ts";
import { amount, isOwn, titleCase } from "./texto.ts";

const PESOS = String.raw`(?<![A-Za-z])\$\s?(?<monto>\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+\.\d{2}(?!\d)|\d+(?:,\d{1,2})?)`;
const FIN = String.raw`(?=\s*(?:[.,;!·\n]|$)|\s+(?:con|desde|usando|por|el d[ií]a|el \d|a las)\b)`;
const QUIEN = String.raw`(?<quien>[^.,;!·\n$]{2,60}?)` + FIN;
const frase = (text: string) => new RegExp(text.replace("PESOS", PESOS).replace("QUIEN", QUIEN), "i");

const COMPRAS = [
  frase(String.raw`\b(?:pagaste|compraste|gastaste)\s+(?:por\s+)?PESOS\s+(?:en|a)\s+QUIEN`),
  frase(String.raw`\b(?:pago|compra|consumo)(?:\s+(?:aprobad|realizad|exitos)[oa])?\s+(?:de|por)\s+PESOS\s+(?:en|a)\s+QUIEN`),
  frase(String.raw`\b(?:pagaste|compraste|pago|compra|consumo)(?:\s+(?:aprobad|realizad|exitos)[oa])?\s+(?:en|a)\s+(?<quien>[^.,;!·\n$]{2,60}?)\s+(?:por|de)\s+PESOS`),
];
const ENVIOS = [
  frase(String.raw`\b(?:transferiste|enviaste|mandaste)\s+PESOS\s+a\s+QUIEN`),
  frase(String.raw`\btransferencia(?:\s+(?:enviada|realizada))?\s+(?:de|por)\s+PESOS\s+a\s+QUIEN`),
];
const COBROS = [
  frase(String.raw`\brecibiste\s+(?:una\s+transferencia\s+(?:de|por)\s+)?PESOS\s+de\s+(?:parte\s+de\s+)?QUIEN`),
  frase(String.raw`\brecibiste\s+una\s+transferencia\s+de\s+(?<quien>[^.,;!·\n$]{2,60}?)\s+(?:por|de)\s+PESOS`),
  frase(String.raw`(?:^|[.,;!·\n]\s*)(?<quien>[^.,;!·\n$]{2,60}?)\s+te\s+(?:transfiri[oó]|envi[oó]|mand[oó]|pas[oó])\s+PESOS`),
];

// Lo que se paga con la tarjeta de crédito viene en el resumen, que llega por mail: sumarlo acá lo contaría dos veces.
const CON_RESUMEN = ["uala"];
const CREDITO = /\bcr[eé]dito\b|\ben \d+ cuotas\b/i;
// Naranja X avisa cada compra con la tarjeta por mail, y así se descuentan del resumen: sus notificaciones quedan para revisar.
const APARTE = ["naranjax"];

// Puede ser una promo, plata que vuelve o algo que no llegó a pasar: no se suma solo, queda para revisar.
const EN_DUDA = /\b(?:gan[aá]|sorteo|particip[aá]|reintegro|cashback|te devolvemos|te devolvimos|devoluci[oó]n|anul\w*|intentaste)\b/i;
// No llegó a pasar: ni se suma ni hace falta revisarlo.
const NO_PASO = /\b(?:rechaz(?:amos|aron|[oó])|no (?:se )?(?:pudo|pudimos|pudiste|fue aprobad[oa])|cancel(?:amos|aste|[oó])|fall[oó]|(?:saldo|fondos) insuficientes?|sin saldo)(?![a-zá-ú])/i;

const nombreProlijo = (text: string) => { const limpio = text.replace(/\s+/g, " ").trim(); return limpio === limpio.toUpperCase() ? titleCase(limpio) : limpio; };

export function leerFrase(aviso: Aviso, entidad: { id: string; nombre: string }, nombre: string | null): Lectura {
  const texto = (aviso.titulo + " · " + aviso.texto).replace(/[^\S\n]+/g, " ");
  if (NO_PASO.test(texto)) return { descartar: "no llegó a pasar" };
  if (NO_ES.test(texto) || EN_DUDA.test(texto)) return null;
  const buscar = (frases: RegExp[]) => frases.map((entry) => texto.match(entry)?.groups).find(Boolean);
  const [compra, envio, cobro] = [buscar(COMPRAS), buscar(ENVIOS), buscar(COBROS)];
  // Si dice dos cosas a la vez, no se adivina.
  const halladas = [compra, envio, cobro].filter(Boolean);
  if (halladas.length !== 1) return null;
  const monto = amount(halladas[0]!.monto);
  const quien = nombreProlijo(halladas[0]!.quien);
  if (!(monto > 0) || quien === "") return null;
  if (compra) {
    if (CREDITO.test(texto)) return CON_RESUMEN.includes(entidad.id) ? { descartar: "compra con tarjeta de crédito: viene en el resumen" } : null;
    return { tipo: "gasto", monto, moneda: "ARS", descripcion: quien, categoria: "otro" };
  }
  if (envio) return isOwn(nombre, quien) ? pasePropio(monto, entidad.nombre) : { tipo: "gasto", monto, moneda: "ARS", descripcion: "Transferencia a " + quien, categoria: "transferencias", contraparte: { nombre: quien } };
  if (isOwn(nombre, quien)) return { tipo: "ingreso", monto, moneda: "ARS", descripcion: "Pase desde otra cuenta tuya", categoria: "otro", propia: true, aCuenta: entidad.id };
  return { tipo: "ingreso", monto, moneda: "ARS", descripcion: "Transferencia de " + quien, categoria: "otro", contraparte: { nombre: quien } };
}

export const LECTORES_PUSH: Lector[] = ENTIDADES.filter((item) => !APARTE.includes(item.id)).map((item) => ({
  proveedor: item.id, canal: "push",
  reconoce: (aviso) => (aviso.proveedor ? aviso.proveedor === item.id : item.paquetes.includes(aviso.remitente)) && leerFrase(aviso, item, null) !== null,
  leer: (aviso, ctx) => leerFrase(aviso, item, ctx.nombre),
}));
