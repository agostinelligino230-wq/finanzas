// El repaso del día: para qué fue cada movimiento que llegó sin categoría (transferencias y pagos sueltos), de a uno y con un toque.
// Lo usan la web, la app del celular y el servidor, que a las 22 avisa solo si quedó algo de hoy sin ordenar.
import type { Category } from "./categorias";
import { currentCycle, inCycle, type Cobro } from "./cobro";
import { diaCorto, money } from "./format";
import { aporteDe, counts, esAhorro, type Movement } from "./movimientos";
import { payeeKey } from "./destinatarios";
import type { CambioDeMovimiento } from "./preguntas";
import { findProvider } from "./providers";
import { diaDe } from "./saldos";

// Las categorías que pone la app cuando no sabe para qué fue.
const SIN_ORDENAR = ["transferencias", "otro"];
const sinOrdenar = (category: string) => SIN_ORDENAR.includes(category);

// Con qué se reconoce el próximo igual: el CBU, CVU, alias o nombre de la otra parte; si no hay, el comercio. «Transferencia» o «Pago» solos no dicen nada.
// La misma regla está en la base (migración 022, apply_learned_category): si cambia una, cambia la otra.
const GENERICO = /^(transferencia|pago|cobro|compra|movimiento|retiro)( recibida| enviada)?( \(.*\))?$/;
export function claveDeRepaso(item: Pick<Movement, "counterpartyName" | "counterpartyRef" | "description">) {
  const texto = item.description.trim().toLowerCase();
  return payeeKey(item) || (GENERICO.test(texto) ? "" : texto);
}

const esDeHoy = (item: Movement, today: string) => item.date === today || diaDe(item.createdAt) === today;

// Lo que falta ordenar: primero lo de hoy y después lo que quedó del mes, de lo más nuevo a lo más viejo.
// Lo cargado a mano no se pregunta: ahí la categoría la eligió la persona.
export function porOrdenar(movements: Movement[], today: string, cobro?: Cobro | null) {
  const month = currentCycle(cobro, today);
  const lista = movements.filter((item) => sinOrdenar(item.category) && !item.revisado && counts(item) && !item.devuelve && !item.propio && !item.fijoDe && !item.pagoDe && item.amount > 0 && Boolean(findProvider(item.source)) && (inCycle(item.date, month, cobro) || esDeHoy(item, today)))
    .sort((a, b) => Number(esDeHoy(b, today)) - Number(esDeHoy(a, today)) || b.createdAt.localeCompare(a.createdAt));
  return { lista, deHoy: lista.filter((item) => esDeHoy(item, today)).length };
}

// Palabras de comercios y trámites, solo para sugerir. La persona confirma.
const PISTAS: [RegExp, string][] = [
  [/farmaci|m[eé]dic|hospital|cl[ií]nica|odonto|dentista|[oó]ptica|prepaga|laboratorio/i, "salud"],
  [/afip|\barca\b|\barba\b|agip|rentas|municipal|impuesto|monotributo|patente|\babl\b/i, "impuestos"],
  [/super|mercado(?! ?pago)|almac[eé]n|verduler|carnicer|panader|fiambrer|diet[eé]tica|carrefour|coto\b|jumbo|vea\b|chango|\bd[ií]a\b/i, "comida"],
  [/uber|cabify|didi|taxi|\bsube\b|ypf|shell|axion|puma|peaje|estacionamiento|nafta|autopista|remis/i, "transporte"],
  [/edenor|edesur|metrogas|naturgy|aysa|expensas|alquiler|inmobiliaria|ferreter|personal\b|movistar|claro\b|telecentro|fibertel|internet/i, "hogar"],
  [/rappi|pedidos ?ya|pizz|hamburg|burger|mostaza|mc ?donald|\bkfc\b|subway|empanad|lomit|sushi|helader|rotiser/i, "comida-rapida"],
  [/\bbar\b|\bresto|\brestau|parrilla|cervecer|boliche|\bpub\b|\bcines?\b|cinemark|cin[eé]polis|teatro|recital|entrada|ticketek/i, "salidas"],
  [/netflix|spotify|disney|\bhbo\b|youtube|prime video|paramount|crunchyroll|icloud|google one|chatgpt|openai|claude|suscripci/i, "suscripciones"],
  [/peluquer|barber|est[eé]tica|depil|manicur|perfumer/i, "cuidado"],
  [/veterinari|pet ?shop|mascota|puppis/i, "mascotas"],
  [/indumentaria|\bropa\b|zapat|calzado|\bzara\b|nike|adidas|dexter/i, "ropa"],
  [/aerol[ií]n|despegar|booking|airbnb|hotel|hostel|flybondi|jetsmart|\blatam\b/i, "viajes"],
  [/caf[eé]|kiosco/i, "gustos"],
  [/steam|gimnasio|\bgym\b|club/i, "ocio"],
  [/colegio|escuela|universidad|instituto|curso|librer[ií]a/i, "educacion"],
];

// Las categorías para elegir, de la más probable a la menos: la que se eligió la última vez para lo mismo, la que sugiere el nombre y las que más usa.
// sugerida: la primera, cuando hay una razón para proponerla.
export function categoriasPara(item: Movement, movements: Movement[], categories: Category[]): { lista: Category[]; sugerida: string | null } {
  const opciones = categories.filter((entry) => entry.kind === item.type && !sinOrdenar(entry.id) && entry.id !== "tarjeta");
  const existe = (id: string | undefined) => opciones.some((entry) => entry.id === id);
  const clave = claveDeRepaso(item);
  const iguales = clave ? movements.filter((entry) => entry.id !== item.id && entry.type === item.type && !sinOrdenar(entry.category) && claveDeRepaso(entry) === clave).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
  const texto = [item.description, item.counterpartyName, item.place.name].filter(Boolean).join(" ");
  const pista = item.type === "gasto" ? PISTAS.find(([patron]) => patron.test(texto))?.[1] : undefined;
  const sugerida = [iguales[0]?.category, pista].find(existe) ?? null;
  const usos = new Map<string, number>();
  for (const entry of movements) if (entry.type === item.type) usos.set(entry.category, (usos.get(entry.category) ?? 0) + 1);
  return { sugerida, lista: [...opciones].sort((a, b) => Number(b.id === sugerida) - Number(a.id === sugerida) || (usos.get(b.id) ?? 0) - (usos.get(a.id) ?? 0)) };
}

// Lo que se guarda. category null: «dejarlo así», no se vuelve a preguntar.
export const ordenarEn = (item: Pick<Movement, "id">, category: string | null, ahora = new Date()): CambioDeMovimiento => ({ id: item.id, values: { ...(category ? { category } : {}), reviewed_at: ahora.toISOString() } });

// No era un gasto ni un ingreso: la plata fue a otra cuenta de la misma persona. Deja de sumar.
export const esUnPase = (item: Pick<Movement, "id">, ahora = new Date()): CambioDeMovimiento => ({ id: item.id, values: { excluded: true, reviewed_at: ahora.toISOString() } });
// Volver atrás la última respuesta. item: como estaba antes de contestar.
export const desordenar = (item: Pick<Movement, "id" | "category" | "pagoCon">): CambioDeMovimiento => ({ id: item.id, values: { category: item.category, excluded: false, reviewed_at: null, paid_via: item.pagoCon } });

// Lo que hoy se ordenó solo, por lo que ya se había contestado para lo mismo: se muestra para poder corregirlo.
export function ordenadosSolos(movements: Movement[], today: string) {
  const sabidos = new Set(movements.filter((item) => item.revisado).map((item) => item.type + ":" + claveDeRepaso(item) + ":" + item.category));
  return movements.filter((item) => !item.revisado && counts(item) && !sinOrdenar(item.category) && !esAhorro(item) && esDeHoy(item, today) && Boolean(findProvider(item.source)) && claveDeRepaso(item) !== "" && sabidos.has(item.type + ":" + claveDeRepaso(item) + ":" + item.category));
}

// ---------- Con qué palabras se cuenta ----------

// A quién o en qué fue: «a Alex», «en Farmacia del centro».
const conQuien = (item: Movement) => (item.counterpartyName ? (item.type === "gasto" ? "a " : "de ") + item.counterpartyName : "");
export const tituloDelRepaso = (item: Movement) => (item.type === "gasto" ? "¿Para qué fueron estos " : "¿De qué son estos ") + money(item.amount) + "?";
export const detalleDelRepaso = (item: Movement) => [conQuien(item) ? (item.type === "gasto" ? "Se los pasaste " : "Te los mandaron ") + conQuien(item).replace(/^de /, "de parte de ") : item.description, findProvider(item.source)?.name, diaCorto(item.date).toLowerCase()].filter(Boolean).join(" · ");
const cuantos = (n: number) => n + (n === 1 ? " movimiento" : " movimientos");
export const textoEnInicio = (total: number, deHoy: number) => (deHoy > 0 ? cuantos(deHoy) + " de hoy sin categoría" : cuantos(total) + " del mes sin categoría");
// El aviso de las 22. null: no quedó nada de hoy sin ordenar.
export function avisoDelRepaso({ lista, deHoy }: { lista: Movement[]; deHoy: number }): { title: string; body: string } | null {
  if (deHoy === 0) return null;
  if (deHoy === 1) return { title: tituloDelRepaso(lista[0]), body: [conQuien(lista[0]) || lista[0].description, "Tocá para elegir la categoría."].join(". ").replace(/^./, (letra) => letra.toUpperCase()) };
  const total = lista.slice(0, deHoy).filter((item) => item.type === "gasto").reduce((sum, item) => sum + aporteDe(item), 0);
  return { title: "¿Para qué fueron tus gastos de hoy?", body: "Te quedan " + cuantos(deHoy) + " sin categoría" + (total > 0 ? ", " + money(total) + " en total" : "") + ". Se ordenan con un toque." };
}
