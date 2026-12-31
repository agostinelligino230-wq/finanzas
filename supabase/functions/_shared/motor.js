// Archivo generado con «npm run motor» desde shared/. No lo edites a mano.

// shared/feriados.ts
var iso = (date) => date.toISOString().slice(0, 10);
function pascua(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, n % 31 + 1, 12));
}
var DESDE_PASCUA = [-48, -47, -2];
var deUnAño = (year) => DESDE_PASCUA.map((days) => iso(new Date(pascua(year).getTime() + days * 864e5)));
function esHabil(day) {
  const weekday = (/* @__PURE__ */ new Date(day + "T12:00:00Z")).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !deUnAño(Number(day.slice(0, 4))).includes(day);
}

// shared/format.ts
var money = (value) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
var capitalize = (text) => text.replace(/^./, (letter) => letter.toUpperCase());
var todayISO = () => {
  const now = /* @__PURE__ */ new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};
var shiftMonth = (month, offset) => {
  const date = /* @__PURE__ */ new Date(month + "-01T12:00:00");
  date.setMonth(date.getMonth() + offset);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
};
var monthLabel = (month) => capitalize(new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(/* @__PURE__ */ new Date(month + "-01T12:00:00")));
var monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

// shared/cobro.ts
var cobroFromRow = (row) => ({ dia: row.pay_day, ultimoHabil: row.pay_last_business_day, reinicio: row.start_month ? { month: row.start_month, sobrantes: row.leftovers ?? {} } : null });
var tieneDia = (cobro) => Boolean(cobro && (cobro.ultimoHabil || cobro.dia));
var iso2 = (date) => date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
var lastDay = (month) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12).getDate();
var addDays = (day, days) => {
  const date = /* @__PURE__ */ new Date(day + "T12:00:00");
  date.setDate(date.getDate() + days);
  return iso2(date);
};
function diaDeCobro(month, cobro) {
  const day = cobro.ultimoHabil ? lastDay(month) : Math.min(cobro.dia ?? 1, lastDay(month));
  const date = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, day, 12);
  if (cobro.ultimoHabil) {
    while (!esHabil(iso2(date))) date.setDate(date.getDate() - 1);
    return iso2(date);
  }
  const weekday = date.getDay();
  if (weekday === 6) date.setDate(date.getDate() - 1);
  if (weekday === 0) date.setDate(date.getDate() - 2);
  return iso2(date);
}
var adelantado = (cobro) => cobro.ultimoHabil || (cobro.dia ?? 1) >= 20;
function calendarMonthOf(month, day, cobro) {
  if (!tieneDia(cobro)) return month;
  const start = adelantado(cobro) ? shiftMonth(month, -1) : month;
  return day >= (cobro.ultimoHabil ? 31 : cobro.dia ?? 1) ? start : shiftMonth(start, 1);
}
function cycleRange(month, cobro) {
  if (!tieneDia(cobro)) return { from: month + "-01", to: month + "-" + String(lastDay(month)).padStart(2, "0") };
  const start = adelantado(cobro) ? shiftMonth(month, -1) : month;
  return { from: diaDeCobro(start, cobro), to: addDays(diaDeCobro(shiftMonth(start, 1), cobro), -1) };
}
function inCycle(date, month, cobro) {
  if (!tieneDia(cobro)) return date.startsWith(month);
  const { from, to } = cycleRange(month, cobro);
  const day = date.slice(0, 10);
  return day >= from && day <= to;
}
function currentCycle(cobro, today = todayISO()) {
  const month = today.slice(0, 7);
  if (!tieneDia(cobro)) return month;
  return [month, shiftMonth(month, 1), shiftMonth(month, -1)].find((candidate) => inCycle(today, candidate, cobro)) ?? month;
}

// shared/providers.ts
var PROVIDERS = [
  { id: "uala", name: "Ualá", kind: "billetera", color: "#2F80ED", auto: "Transferencias que hacés y el resumen de la tarjeta", falta: "Por mail no entran tus compras ni lo que recibís" },
  { id: "mercadopago", name: "Mercado Pago", kind: "billetera", color: "#169C8C", auto: "Pagos, cobros y transferencias" },
  { id: "wallbit", name: "Wallbit", kind: "billetera", color: "#3D4A63", auto: "Dólares que recibís (como ingreso en US$)" },
  { id: "naranjax", name: "Naranja X", kind: "billetera", color: "#F08C2E", auto: "Compras con tu tarjeta de crédito" },
  { id: "brubank", name: "Brubank", kind: "billetera", color: "#5B6CF0" },
  { id: "lemon", name: "Lemon", kind: "billetera", color: "#3BB273" },
  { id: "belo", name: "Belo", kind: "billetera", color: "#5B6CF0" },
  { id: "personalpay", name: "Personal Pay", kind: "billetera", color: "#2F80ED" },
  { id: "prex", name: "Prex", kind: "billetera", color: "#E0475F" },
  { id: "modo", name: "MODO", kind: "billetera", color: "#3BB273" },
  { id: "cuentadni", name: "Cuenta DNI", kind: "billetera", color: "#169C8C" },
  { id: "reba", name: "Reba", kind: "billetera", color: "#3D4A63" },
  { id: "cocos", name: "Cocos", kind: "billetera", color: "#2F80ED" },
  { id: "nacion", name: "Banco Nación", kind: "banco", color: "#2F80ED", auto: "Transferencias que hacés", falta: "Por mail no entran tus compras ni lo que recibís" },
  { id: "macro", name: "Banco Macro", kind: "banco", color: "#3D4A63", auto: "Transferencias que hacés", falta: "Por mail no entran tus compras ni lo que recibís" },
  { id: "santander", name: "Santander", kind: "banco", color: "#E0475F" },
  { id: "galicia", name: "Galicia", kind: "banco", color: "#F08C2E", auto: "Movimientos por mail (quedan para revisar)" },
  { id: "bbva", name: "BBVA", kind: "banco", color: "#2F80ED" },
  { id: "provincia", name: "Banco Provincia", kind: "banco", color: "#3BB273" },
  { id: "ciudad", name: "Banco Ciudad", kind: "banco", color: "#169C8C" },
  { id: "icbc", name: "ICBC", kind: "banco", color: "#E0475F" },
  { id: "supervielle", name: "Supervielle", kind: "banco", color: "#E0475F" },
  { id: "patagonia", name: "Banco Patagonia", kind: "banco", color: "#3D4A63" },
  { id: "credicoop", name: "Credicoop", kind: "banco", color: "#3BB273" },
  { id: "comafi", name: "Comafi", kind: "banco", color: "#5B6CF0" },
  { id: "hipotecario", name: "Hipotecario", kind: "banco", color: "#F08C2E" },
  { id: "openbank", name: "Openbank", kind: "banco", color: "#E0475F" },
  { id: "columbia", name: "Banco Columbia", kind: "banco", color: "#2F80ED" },
  { id: "delsol", name: "Banco del Sol", kind: "banco", color: "#F5B72E" },
  { id: "cordoba", name: "Bancor", kind: "banco", color: "#2F80ED" },
  { id: "santafe", name: "Banco Santa Fe", kind: "banco", color: "#E0475F" },
  { id: "entrerios", name: "Banco Entre Ríos", kind: "banco", color: "#3BB273" },
  { id: "amex", name: "American Express", kind: "tarjeta", color: "#2F80ED" },
  { id: "cencosud", name: "Tarjeta Cencosud", kind: "tarjeta", color: "#169C8C" },
  { id: "cabal", name: "Cabal", kind: "tarjeta", color: "#2F80ED" },
  { id: "edenor", name: "Edenor", kind: "servicio", color: "#F5B72E", fixedKind: "servicio" },
  { id: "metrogas", name: "Metrogas", kind: "servicio", color: "#2F80ED", fixedKind: "servicio" },
  { id: "aysa", name: "AySA", kind: "servicio", color: "#169C8C", fixedKind: "servicio" },
  { id: "personal", name: "Personal", kind: "servicio", color: "#2F80ED", fixedKind: "servicio" },
  { id: "movistar", name: "Movistar", kind: "servicio", color: "#2F80ED", fixedKind: "servicio" },
  { id: "claro", name: "Claro", kind: "servicio", color: "#E0475F", fixedKind: "servicio" },
  { id: "netflix", name: "Netflix", kind: "servicio", color: "#E0475F", fixedKind: "suscripcion" },
  { id: "spotify", name: "Spotify", kind: "servicio", color: "#3BB273", fixedKind: "suscripcion" },
  { id: "disney", name: "Disney+", kind: "servicio", color: "#3D4A63", fixedKind: "suscripcion" },
  { id: "youtube", name: "YouTube", kind: "servicio", color: "#E0475F", fixedKind: "suscripcion" },
  { id: "alquiler", name: "Alquiler", kind: "servicio", color: "#3BB273", icon: "Home", fixedKind: "alquiler" },
  { id: "expensas", name: "Expensas", kind: "servicio", color: "#9C6B4E", icon: "Building2", fixedKind: "alquiler" },
  { id: "prepaga", name: "Prepaga", kind: "servicio", color: "#D94FA6", icon: "HeartPulse", fixedKind: "servicio" },
  { id: "gimnasio", name: "Gimnasio", kind: "servicio", color: "#F08C2E", icon: "Dumbbell", fixedKind: "suscripcion" },
  { id: "seguro", name: "Seguro", kind: "servicio", color: "#607D8B", icon: "ShieldCheck", fixedKind: "servicio" },
  { id: "colegio", name: "Colegio", kind: "servicio", color: "#5B6CF0", icon: "GraduationCap", fixedKind: "servicio" }
];
var SERVICE_PROVIDERS = PROVIDERS.filter((provider) => provider.kind === "servicio");
var AUTO_PROVIDERS = PROVIDERS.filter((provider) => provider.auto);
var findProvider = (id) => PROVIDERS.find((provider) => provider.id === id) ?? null;

// shared/monedas.ts
var MONEDAS = [
  { id: "USD", nombre: "Dólar", plural: "dólares", simbolo: "US$", una: "1 dólar" },
  { id: "EUR", nombre: "Euro", plural: "euros", simbolo: "€", una: "1 euro" },
  { id: "GBP", nombre: "Libra", plural: "libras", simbolo: "£", una: "1 libra" },
  { id: "BRL", nombre: "Real", plural: "reales", simbolo: "R$", una: "1 real" },
  { id: "UYU", nombre: "Peso uruguayo", plural: "pesos uruguayos", simbolo: "$U", una: "1 peso uruguayo" },
  { id: "CLP", nombre: "Peso chileno", plural: "pesos chilenos", simbolo: "CLP$", una: "1 peso chileno" },
  { id: "MXN", nombre: "Peso mexicano", plural: "pesos mexicanos", simbolo: "MX$", una: "1 peso mexicano" },
  { id: "COP", nombre: "Peso colombiano", plural: "pesos colombianos", simbolo: "COP$", una: "1 peso colombiano" },
  { id: "PEN", nombre: "Sol", plural: "soles", simbolo: "S/", una: "1 sol" },
  { id: "BOB", nombre: "Boliviano", plural: "bolivianos", simbolo: "Bs", una: "1 boliviano" },
  { id: "PYG", nombre: "Guaraní", plural: "guaraníes", simbolo: "₲", una: "1 guaraní" }
];
var monedaDe = (id) => MONEDAS.find((moneda) => moneda.id === id) ?? null;
var aMoneda = (value) => monedaDe(value ?? "")?.id ?? "ARS";

// shared/movimientos.ts
var PAGE_SIZE = 1e3;
async function loadAllRows(page) {
  const all = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { data: [], error };
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) return { data: all, error: null };
  }
}
var numberOrNull = (value) => value === null || value === void 0 || value === "" ? null : Number(value);
var TRUSTS = ["manual", "legacy", "verified", "doubtful"];
var pagoDe = (externalId) => {
  const data = (externalId ?? "").match(/^tarjeta:(.+):(\d{4}-\d{2})$/);
  return data ? { cardId: data[1], month: data[2] } : null;
};
var fijoDe = (externalId) => {
  const data = (externalId ?? "").match(/^fijo:(.+):(\d{4}-\d{2})$/);
  return data ? { fixedId: data[1], month: data[2] } : null;
};
var fromRow = (row) => ({
  id: row.id,
  description: row.description,
  amount: Number(row.amount),
  category: row.category,
  date: row.movement_date,
  createdAt: row.created_at,
  type: row.movement_type,
  paid: row.paid,
  currency: aMoneda(row.currency),
  original: numberOrNull(row.original_amount),
  rate: numberOrNull(row.exchange_rate),
  source: row.source ?? null,
  trust: TRUSTS.includes(row.trust) ? row.trust : "manual",
  confirmedAt: row.confirmed_at ?? null,
  channels: [...new Set((row.incoming_notices ?? []).map((notice) => notice.channel))].filter((channel) => channel === "mail" || channel === "push").sort(),
  readByAI: (row.incoming_notices ?? []).some((notice) => notice.parser === "ai") && !(row.incoming_notices ?? []).some((notice) => notice.parser === "rule"),
  fromMail: (row.incoming_notices ?? []).some((notice) => notice.channel === "mail") || (row.external_id ?? "").startsWith("mail:"),
  note: row.note ?? null,
  photoPath: row.photo_path ?? null,
  opRef: row.op_ref ?? null,
  counterpartyName: row.counterparty_name ?? null,
  counterpartyRef: row.counterparty_ref ?? null,
  excluded: Boolean(row.excluded),
  pagoDe: pagoDe(row.external_id),
  yaSumado: 0,
  fijoDe: fijoDe(row.external_id),
  pagoCon: row.paid_via ?? null,
  mismoQue: null,
  unido: null,
  compartido: null,
  devuelve: null,
  propio: Boolean(row.own_transfer),
  revisado: Boolean(row.reviewed_at),
  cuenta: row.account ?? null,
  place: { lat: row.lat ?? null, lng: row.lng ?? null, accuracy: row.accuracy_m ?? null, name: row.place_name ?? null, address: row.place_address ?? null, at: row.located_at ?? null }
});
var esSeguro = (item) => item.trust !== "doubtful" || item.confirmedAt !== null;
var counts = (item) => !item.excluded && !item.mismoQue && !item.devuelve?.todo && esSeguro(item);
var plenoDe = (item) => Math.round((item.amount + (item.yaSumado ?? 0) + (item.compartido?.descontado ?? 0) + (item.devuelve && !item.devuelve.todo ? item.devuelve.monto : 0)) * 100) / 100;
var needsReview = (item) => !item.excluded && !item.mismoQue && !esSeguro(item);
var RESERVA = "reserva";
var esAhorro = (item) => item.category === "ahorro";
var esReserva = (item) => item.source === RESERVA;
var aporteDe = (item) => item.type === "gasto" ? item.amount : -item.amount;
function totalesDe(items) {
  let income = 0, expense = 0, savings = 0;
  for (const item of items) {
    if (esAhorro(item)) savings += aporteDe(item);
    else if (item.type === "ingreso") income += item.amount;
    else expense += item.amount;
  }
  return { income, expense, savings, available: income - expense - savings };
}
function monthTotals(movements, month, cobro) {
  const items = movements.filter((item) => counts(item) && inCycle(item.date, month, cobro));
  const pending = items.filter((item) => item.type === "gasto" && !item.paid).reduce((sum, item) => sum + item.amount, 0);
  return { items, ...totalesDe(items), pending };
}

// shared/ahorro.ts
var goalFromRow = (row) => ({ id: row.id, name: row.name, target: Number(row.target), saved: Number(row.saved), auto: 0, ultimo: null, savedAt: row.saved_at ?? null, createdAt: row.created_at ?? "", period: row.period, icon: ["phone", "laptop", "trip", "piggy"].includes(row.icon) ? row.icon : "piggy", plan: row.due_month && row.plan_from && row.monthly_amount ? { due: row.due_month, from: row.plan_from, monthly: Number(row.monthly_amount) } : null });
var palabras = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9ñ]+/).filter((word) => word.length >= 4 && !/^(ahorr|meta|para)/.test(word));
function metasConMovimientos(goals, movements, cobro) {
  const metas = goals.map((goal) => ({ ...goal, saved: goal.saved - (goal.auto ?? 0), auto: 0, ultimo: null }));
  const orden = [...metas].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let sinMeta = 0;
  for (const aporte of movements.filter((item) => esAhorro(item) && counts(item)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (aporte.type === "ingreso") {
      let quita = aporte.amount - Math.min(sinMeta, aporte.amount);
      sinMeta = Math.max(0, sinMeta - aporte.amount);
      for (const goal of [...orden].reverse()) {
        const parte = Math.min(quita, goal.auto);
        goal.saved -= parte;
        goal.auto -= parte;
        quita -= parte;
      }
      continue;
    }
    const abiertas = orden.filter((goal) => goal.savedAt && Date.parse(aporte.createdAt) > Date.parse(goal.savedAt));
    if (abiertas.length === 0) continue;
    const dice = new Set(palabras(aporte.description + " " + (aporte.note ?? "")));
    let queda = aporte.amount;
    const sumar = (goal, amount) => {
      const parte = Math.min(queda, amount, Math.max(0, goal.target - goal.saved));
      if (!(parte > 0)) return;
      goal.saved += parte;
      goal.auto += parte;
      goal.ultimo = aporte.date;
      queda -= parte;
    };
    abiertas.filter((entry) => palabras(entry.name).some((word) => dice.has(word))).forEach((goal) => sumar(goal, queda));
    const conPlan = abiertas.filter((goal) => goal.plan && goal.plan.from <= currentCycle(cobro, aporte.date) && goal.saved < goal.target);
    const porMes = conPlan.reduce((total2, goal) => total2 + goal.plan.monthly, 0);
    const aRepartir = queda;
    conPlan.forEach((goal) => sumar(goal, aRepartir * goal.plan.monthly / porMes));
    [...conPlan, ...abiertas].forEach((goal) => sumar(goal, queda));
    sinMeta += queda;
  }
  return { metas, sinMeta };
}
var BUDGET_GUIDE = [
  { key: "hogar", label: "Hogar", percentage: 30, color: "#66864f", note: "Alquiler, expensas, servicios y mantenimiento." },
  { key: "comida", label: "Comida", percentage: 15, color: "#b4863f", note: "Compras del hogar y comidas cotidianas." },
  { key: "deudas", label: "Deudas", percentage: 15, color: "#b46b78", note: "Tarjetas: que las cuotas no comprometan todo tu ingreso." },
  { key: "impuestos", label: "Impuestos", percentage: 10, color: "#8b6d55", note: "Separá una parte para obligaciones previsibles." },
  { key: "transporte", label: "Transporte", percentage: 10, color: "#4f7d98", note: "Movilidad, combustible y mantenimiento." },
  { key: "personal", label: "Personal y salidas", percentage: 10, color: "#7a6190", note: "Salud, gustos, salidas, regalos y todo lo que no entra en las otras." },
  { key: "ahorro", label: "Ahorro", percentage: 10, color: "#4d8565", note: "Fondo de emergencia y objetivos." }
];
var RENGLON = { hogar: "hogar", comida: "comida", tarjeta: "deudas", impuestos: "impuestos", transporte: "transporte", ahorro: "ahorro" };
var renglonDe = (category) => RENGLON[category] ?? "personal";

// shared/categorias.ts
var ICON_GROUPS = [
  { label: "Finanzas", icons: ["Wallet", "Banknote", "Coins", "CreditCard", "Landmark", "PiggyBank", "HandCoins", "TrendingUp", "Percent", "Receipt", "Briefcase"] },
  { label: "Casa y servicios", icons: ["Home", "Sofa", "Hammer", "Wrench", "Zap", "Flame", "Droplets", "Wifi", "Smartphone", "Tv", "Building2"] },
  { label: "Comida y compras", icons: ["ShoppingCart", "ShoppingBag", "Store", "Utensils", "Pizza", "Coffee", "Beer", "Package", "Shirt", "Gift"] },
  { label: "Transporte", icons: ["Car", "Bus", "Train", "Bike", "Fuel", "Plane"] },
  { label: "Salud y cuidado", icons: ["HeartPulse", "Stethoscope", "Pill", "Dumbbell", "Scissors", "Sparkles", "Cigarette"] },
  { label: "Ocio y familia", icons: ["Gamepad2", "Film", "Music", "Ticket", "Palette", "BookOpen", "GraduationCap", "Laptop", "Baby", "Dog", "Trees", "Tag", "HelpCircle"] }
];
var ICON_NAMES = ICON_GROUPS.flatMap((group) => group.icons);
var base = (kind, id, name, icon, color) => ({ id, name, kind, icon, color, custom: false });
var DEFAULT_CATEGORIES = [
  base("gasto", "hogar", "Hogar", "Home", "#3BB273"),
  base("gasto", "comida", "Comida", "ShoppingCart", "#F08C2E"),
  base("gasto", "comida-rapida", "Comida rápida", "Pizza", "#E4633A"),
  base("gasto", "salidas", "Salidas", "Beer", "#C9A227"),
  base("gasto", "impuestos", "Impuestos", "Receipt", "#E0475F"),
  base("gasto", "transporte", "Transporte", "Bus", "#2F80ED"),
  base("gasto", "salud", "Salud", "HeartPulse", "#D94FA6"),
  base("gasto", "ocio", "Ocio", "Gamepad2", "#F5B72E"),
  base("gasto", "gustos", "Gustos", "Coffee", "#9C6B4E"),
  base("gasto", "suscripciones", "Suscripciones", "Tv", "#4A7FB5"),
  base("gasto", "ropa", "Ropa", "Shirt", "#B0578D"),
  base("gasto", "cuidado", "Cuidado personal", "Scissors", "#C97B9B"),
  base("gasto", "educacion", "Educación", "GraduationCap", "#5B6CF0"),
  base("gasto", "regalos", "Regalos", "Gift", "#8E5BD9"),
  base("gasto", "viajes", "Viajes", "Plane", "#2A9DB5"),
  base("gasto", "mascotas", "Mascotas", "Dog", "#8A7A3C"),
  base("gasto", "ahorro", "Ahorro", "PiggyBank", "#169C8C"),
  base("gasto", "transferencias", "Transferencias", "Banknote", "#3D4A63"),
  base("gasto", "tarjeta", "Tarjetas", "CreditCard", "#5B6CF0"),
  base("gasto", "otro", "Otros", "Tag", "#607D8B"),
  base("ingreso", "salario", "Salario", "Briefcase", "#2F80ED"),
  base("ingreso", "extra", "Trabajo extra", "HandCoins", "#3BB273"),
  base("ingreso", "regalo", "Regalo", "Gift", "#D94FA6"),
  base("ingreso", "interes", "Intereses", "Landmark", "#169C8C"),
  base("ingreso", "otro", "Otros ingresos", "Coins", "#607D8B")
];
var NUEVAS = /* @__PURE__ */ new Set(["comida-rapida", "salidas", "suscripciones", "ropa", "cuidado", "viajes", "mascotas"]);
var categoryFromRow = (row, validIcon) => ({ id: "c:" + row.id, name: row.name, kind: row.kind, icon: validIcon(row.icon) ? row.icon : "Tag", color: row.color, custom: true });
var igual = (name) => name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
var todasLasCategorias = (propias) => [...DEFAULT_CATEGORIES.filter((item) => !NUEVAS.has(item.id) || !propias.some((propia) => propia.kind === item.kind && igual(propia.name) === igual(item.name))), ...propias];
function findCategory(list, kind, id) {
  return list.find((item) => item.id === id && (item.kind === kind || id === "ahorro")) ?? { id, name: id ? id.charAt(0).toUpperCase() + id.slice(1) : "Otros", kind, icon: "Tag", color: "#607D8B", custom: false };
}

// shared/fijos.ts
var FIXED_KINDS = ["impuesto", "suscripcion", "alquiler", "servicio", "otro"];
var PAYMENT_METHODS = ["debito", "tarjeta", "transferencia", "efectivo"];
var FIXED_EXPENSE_CATEGORY = { impuesto: "impuestos", suscripcion: "suscripciones", alquiler: "hogar", servicio: "hogar", otro: "otro" };
var fixedFromRow = (row) => ({
  id: row.id,
  name: row.name,
  amount: Number(row.amount),
  category: FIXED_KINDS.includes(row.category) ? row.category : "otro",
  dueDay: row.due_day,
  startMonth: row.start_month ?? null,
  endMonth: row.end_month ?? null,
  provider: row.provider ?? null,
  icon: row.icon ?? null,
  color: row.color ?? null,
  currency: row.currency === "USD" ? "USD" : "ARS",
  paymentMethod: PAYMENT_METHODS.includes(row.payment_method) ? row.payment_method : null,
  cardId: row.card_id ?? null,
  reminderDays: row.reminder_days ?? null,
  variable: Boolean(row.variable),
  note: row.note ?? null
});
var amountFromRow = (row) => ({ id: row.id, fixedId: row.fixed_expense_id, month: row.month, amount: Number(row.amount) });
var fixedPaymentFromRow = (row) => ({ fixedId: row.fixed_expense_id, amount: row.amount === null || row.amount === void 0 ? null : Number(row.amount) });
var activeIn = (item, month) => (!item.startMonth || item.startMonth <= month) && (!item.endMonth || month <= item.endMonth);
function scheduled(item, changes, month) {
  const latest = changes.filter((change) => change.fixedId === item.id && change.month <= month).sort((a, b) => b.month.localeCompare(a.month))[0];
  return latest ? latest.amount : item.amount;
}
function fixedRowsFor(items, payments, changes, month, usdRate = null) {
  const previousMonth = shiftMonth(month, -1);
  return items.filter((item) => activeIn(item, month)).map((item) => {
    const payment = payments.find((entry) => entry.fixedId === item.id);
    const planned = scheduled(item, changes, month);
    const usd = item.currency === "USD" ? planned : null;
    const amount = payment?.amount ?? (usd !== null ? Math.round(usd * (usdRate ?? 0) * 100) / 100 : planned);
    const previous = usd === null && activeIn(item, previousMonth) ? scheduled(item, changes, previousMonth) : null;
    return { item, amount, usd, paid: Boolean(payment), previous: previous !== null && previous !== amount ? previous : null };
  }).sort((a, b) => a.item.dueDay - b.item.dueDay);
}
function dueDateIn(month, dueDay, cobro) {
  const calendar = calendarMonthOf(month, dueDay, cobro);
  const [year, number] = calendar.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return calendar + "-" + String(Math.min(dueDay, last)).padStart(2, "0");
}
var insideStatement = (row, statements, month) => row.item.paymentMethod === "tarjeta" && Boolean(row.item.cardId) && statements.some((entry) => entry.cardId === row.item.cardId && entry.month === month);
var countedFixedRows = (rows, statements, month) => rows.filter((row) => !insideStatement(row, statements, month));

// shared/inflacion.ts
async function pedir(url) {
  try {
    const response = await fetch(url, typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(8e3) } : {});
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
var enRango = (value) => Number.isFinite(value) && value > -20 && value < 100;
async function traer() {
  const lista = await pedir("https://api.argentinadatos.com/v1/finanzas/indices/inflacion");
  if (Array.isArray(lista)) {
    const meses2 = lista.slice(-36).filter((item) => /^\d{4}-\d{2}/.test(item?.fecha) && enRango(Number(item.valor)));
    if (meses2.length > 0) return Object.fromEntries(meses2.map((item) => [item.fecha.slice(0, 7), Number(item.valor)]));
  }
  const serie = await pedir("https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=37&sort=desc&format=json");
  const puntos = [...serie?.data ?? []].sort((a, b) => a[0].localeCompare(b[0]));
  const meses = puntos.slice(1).map(([fecha, valor], index) => [fecha.slice(0, 7), Math.round((valor / puntos[index][1] - 1) * 1e3) / 10]).filter(([, valor]) => enRango(valor));
  return meses.length > 0 ? Object.fromEntries(meses) : null;
}
var guardada = null;
function getInflacion() {
  if (guardada && Date.now() - guardada.at < 12 * 3600 * 1e3) return guardada.dato;
  const pedido = traer();
  guardada = { at: Date.now(), dato: pedido };
  pedido.then((dato) => {
    if (!dato && guardada?.dato === pedido) guardada = null;
  });
  return pedido;
}
function factorInflacion(inflacion, desde, hasta) {
  const conocidos = Object.keys(inflacion ?? {}).sort();
  if (!inflacion || conocidos.length === 0) return 1;
  const ultimo = conocidos[conocidos.length - 1];
  let factor = 1;
  for (let month = shiftMonth(desde, 1), vueltas = 0; month <= hasta && vueltas < 60; month = shiftMonth(month, 1), vueltas++) factor *= 1 + (inflacion[month] ?? (month > ultimo ? inflacion[ultimo] : 0)) / 100;
  return factor;
}

// shared/metas.ts
var aMil = (value) => Math.max(1e3, Math.ceil(value / 1e3) * 1e3);
var mesEnTexto = (month) => monthLabel(month).toLowerCase();
var cuotas = (from, due) => Math.max(1, monthsBetween(from, due));
function planPara(faltan, from, due) {
  return { due, from, monthly: aMil(faltan / cuotas(from, due)) };
}
function estadoDeMeta(goal, month) {
  const faltan = Math.max(0, goal.target - goal.saved);
  const base2 = { goal, completa: faltan === 0, falta: 0, atraso: 0, nuevo: null };
  if (faltan === 0 || !goal.plan || month < goal.plan.from) return base2;
  const quedan = Math.max(1, monthsBetween(month, goal.plan.due));
  const falta = Math.min(faltan, Math.max(0, faltan - goal.plan.monthly * (quedan - 1)));
  const atraso = Math.max(0, falta - goal.plan.monthly);
  const atras = atraso > goal.plan.monthly * 0.05 || month >= goal.plan.due;
  const due = month >= goal.plan.due ? shiftMonth(month, Math.max(1, Math.ceil(faltan / goal.plan.monthly))) : goal.plan.due;
  return { ...base2, falta, atraso: atras ? atraso : 0, nuevo: atras ? planPara(faltan, month, due) : null };
}
var reservaDelMes = (estados) => estados.reduce((total2, item) => total2 + Math.min(item.falta, item.goal.plan?.monthly ?? 0), 0);
function guiaConPlan(parteAhorro) {
  if (parteAhorro === null) return BUDGET_GUIDE;
  const ahorro = Math.min(60, Math.max(1, Math.round(parteAhorro)));
  const original = BUDGET_GUIDE.find((item) => item.key === "ahorro").percentage;
  return BUDGET_GUIDE.map((item) => ({ ...item, percentage: item.key === "ahorro" ? ahorro : Math.round(item.percentage * (100 - ahorro) / (100 - original)) }));
}

// shared/compras-tarjeta.ts
var COMPRA_POR_COMPRA = ["naranjax"];
var esCompraConTarjeta = (item) => item.type === "gasto" && COMPRA_POR_COMPRA.includes(item.source ?? "") && item.trust !== "doubtful" && item.category !== "transferencias" && !item.excluded && esSeguro(item);
var esCompra = (item, provider) => item.source === provider && esCompraConTarjeta(item);
var cuotasDe = (item) => Math.max(1, Number(item.description.match(/ en (\d+) cuotas/i)?.[1] ?? 1));
function primerResumen(date, dueDay) {
  const cierre = new Date(Date.parse(date) + 7 * 864e5).toISOString().slice(0, 10);
  return Number(cierre.slice(8, 10)) <= (dueDay ?? 10) ? cierre.slice(0, 7) : shiftMonth(cierre.slice(0, 7), 1);
}
function repartir(compras, dueDay, pagos) {
  const ya = /* @__PURE__ */ new Map();
  let resto = 0;
  for (const month of [...new Set(pagos.map((pago) => pago.month))].sort()) {
    for (const compra of compras) {
      const cuotas2 = cuotasDe(compra);
      const cuota = monthsBetween(primerResumen(compra.date, dueDay), month) + 1;
      if (cuota >= 1 && cuota <= cuotas2) resto += plenoDe(compra) / cuotas2;
    }
    for (const pago of pagos.filter((entry) => entry.month === month)) {
      const parte = Math.min(pago.amount, Math.round(resto * 100) / 100);
      if (parte > 0) ya.set(pago.id, parte);
      resto -= parte;
    }
  }
  return ya;
}
var grupos = (tarjetas) => COMPRA_POR_COMPRA.map((provider) => ({ provider, cards: tarjetas.filter((card) => card.provider === provider) })).filter((grupo) => grupo.cards.length > 0);
var total = plenoDe;
var pagosDe = (movements, cards) => movements.flatMap((item) => item.pagoDe && counts(item) && cards.some((card) => card.id === item.pagoDe.cardId) ? [{ id: item.id, month: item.pagoDe.month, amount: total(item) }] : []);
function descontarCompras(movements, tarjetas) {
  const ya = /* @__PURE__ */ new Map();
  for (const { provider, cards } of grupos(tarjetas)) {
    const pagos = pagosDe(movements, cards);
    if (pagos.length > 0) repartir(movements.filter((item) => esCompra(item, provider)), cards[0].dueDay, pagos).forEach((parte, id) => ya.set(id, parte));
  }
  if (ya.size === 0 && !movements.some((item) => item.yaSumado)) return movements;
  return movements.map((item) => {
    const parte = ya.get(item.id) ?? 0;
    return parte === (item.yaSumado ?? 0) ? item : { ...item, amount: Math.round((total(item) - parte) * 100) / 100, yaSumado: parte };
  });
}
var fijosDelResumen = (movements, cardId, month) => movements.filter((item) => item.unido?.tarjeta?.cardId === cardId && item.unido.tarjeta.month === month && counts(item));
function yaSumadoDelResumen(movements, tarjetas, cardId, month, amount) {
  const fijos = fijosDelResumen(movements, cardId, month).reduce((sum, item) => sum + plenoDe(item), 0);
  return Math.max(0, Math.min(amount, yaCompraPorCompra(movements, tarjetas, cardId, month, amount) + fijos));
}
function yaCompraPorCompra(movements, tarjetas, cardId, month, amount) {
  const grupo = grupos(tarjetas).find((entry) => entry.cards.some((card) => card.id === cardId));
  if (!grupo || amount <= 0) return 0;
  const hecho = movements.find((item) => item.pagoDe?.cardId === cardId && item.pagoDe.month === month && counts(item));
  const pagos = pagosDe(movements, grupo.cards);
  const ya = repartir(movements.filter((item) => esCompra(item, grupo.provider)), grupo.cards[0].dueDay, hecho ? pagos : [...pagos, { id: "este", month, amount }]);
  return ya.get(hecho?.id ?? "este") ?? 0;
}

// shared/saldos.ts
var EFECTIVO = "efectivo";
var AJUSTE = "ajuste";
var cuentaFromRow = (row) => ({ provider: row.provider, currency: row.currency === "USD" ? "USD" : "ARS", saldo: Number(row.balance), saldoAl: row.balance_at, apartado: Number(row.reserved), apartadoAl: row.reserved_at });
var nombreDeCuenta = (id) => id === EFECTIVO ? "Efectivo" : findProvider(id)?.name ?? "Otra cuenta";
var centavos = (value) => Math.round(value * 100) / 100;
var diaDe = (iso3) => new Date(Date.parse(iso3) - 3 * 36e5).toISOString().slice(0, 10);
var enMoneda = (item, currency) => item.currency !== currency ? 0 : currency === "USD" ? item.original ?? 0 : plenoDe(item);
function cuentaDesde(item, saldoAl, today) {
  const day = item.propio ? diaDe(item.createdAt) : item.date;
  return Date.parse(item.createdAt) > Date.parse(saldoAl) && day >= diaDe(saldoAl) && day <= today && (item.type === "ingreso" || item.paid);
}
function efecto(item, cuenta, today) {
  if (item.source === AJUSTE || esReserva(item) || !esSeguro(item) || !cuentaDesde(item, cuenta.saldoAl, today)) return 0;
  const value = enMoneda(item, cuenta.currency);
  if (item.propio) {
    if (item.cuenta === cuenta.provider) return value;
    return item.source === cuenta.provider && item.type === "gasto" ? -value : 0;
  }
  if (item.source === cuenta.provider ? esCompraConTarjeta(item) : item.cuenta !== cuenta.provider) return 0;
  return item.type === "ingreso" ? value : -value;
}
var saldoDe = (cuenta, movements, today) => centavos(movements.reduce((total2, item) => total2 + efecto(item, cuenta, today), cuenta.saldo));
var sinCuenta = (movements, desde, today) => movements.filter((item) => (counts(item) || item.devuelve) && !esReserva(item) && !item.cuenta && !item.unido && !item.propio && item.source !== AJUSTE && !findProvider(item.source) && cuentaDesde(item, desde, today));
var separadoEn = (provider, currency, movements) => centavos(movements.reduce((total2, item) => esReserva(item) && item.cuenta === provider && item.currency === currency ? total2 + aporteDe({ type: item.type, amount: currency === "ARS" ? item.amount : item.original ?? 0 }) : total2, 0));
var ultimaCotizacion = (movements) => movements.reduce((ultimo, item) => item.currency === "USD" && item.rate && (!ultimo || item.date > ultimo.date) ? item : ultimo, null)?.rate ?? null;
function plataDe(cuentas, movements, { today, cobro, dolar }) {
  const month = currentCycle(cobro, today);
  const cambio = dolar ?? ultimaCotizacion(movements);
  const enPesos = (value, currency) => currency === "ARS" ? value : cambio === null ? null : value * cambio;
  const lista = cuentas.map((cuenta) => {
    const saldo = saldoDe(cuenta, movements, today);
    const separado = Math.max(0, cuenta.apartado + separadoEn(cuenta.provider, cuenta.currency, movements));
    return { cuenta, saldo, apartado: separado, libre: centavos(saldo - Math.min(separado, Math.max(0, saldo))), pesos: enPesos(saldo, cuenta.currency) };
  });
  const real = lista.some(({ apartado: apartado2, libre }) => !(apartado2 > 0 && libre <= 0));
  const total2 = lista.reduce((sum, entry) => sum + (entry.pesos ?? 0), 0);
  const desde = cuentas.reduce((min, cuenta) => min === null || Date.parse(cuenta.saldoAl) < Date.parse(min) ? cuenta.saldoAl : min, null);
  const sueltos = desde === null ? [] : sinCuenta(movements, desde, today);
  const aparte = sueltos.reduce((sum, item) => sum + (esAhorro(item) ? 0 : (item.type === "gasto" ? 1 : -1) * plenoDe(item)), 0);
  const apartado = lista.reduce((sum, { cuenta, saldo, libre }) => sum + (enPesos(saldo - libre, cuenta.currency) ?? 0), 0) + sueltos.reduce((sum, item) => sum + (esAhorro(item) ? aporteDe(item) : 0), 0);
  return {
    real,
    cuentas: lista,
    sinCotizar: lista.some(({ saldo, pesos }) => pesos === null && saldo !== 0),
    total: Math.round(total2),
    apartado: Math.round(apartado),
    sinCuenta: Math.round(aparte),
    libre: Math.round(total2 - apartado - aparte),
    apartadoEsteMes: Math.round(cuentas.reduce((sum, cuenta) => sum + (cuenta.apartadoAl && inCycle(diaDe(cuenta.apartadoAl), month, cobro) ? enPesos(cuenta.apartado, cuenta.currency) ?? 0 : 0), 0))
  };
}
var loQueQueda = (plata, segunMovimientos) => !plata ? segunMovimientos : plata.real ? plata.libre : segunMovimientos - plata.apartadoEsteMes;
var DIAS_ANTES = 7;
function diaDelSueldo(date, cobro) {
  if (!cobro || !cobro.dia && !cobro.ultimoHabil) return date;
  const { from } = cycleRange(shiftMonth(currentCycle(cobro, date), 1), cobro);
  return (Date.parse(from) - Date.parse(date)) / 864e5 <= DIAS_ANTES ? from : date;
}
function conDestino(movements) {
  const sabidos = /* @__PURE__ */ new Map();
  for (const item of movements) if (item.propio && item.cuenta && item.counterpartyRef && !sabidos.has(item.counterpartyRef)) sabidos.set(item.counterpartyRef, item.cuenta);
  if (sabidos.size === 0) return movements;
  return movements.map((item) => item.propio && !item.cuenta && item.counterpartyRef && sabidos.has(item.counterpartyRef) ? { ...item, cuenta: sabidos.get(item.counterpartyRef) } : item);
}

// shared/reinicio.ts
function sobranteDe(month, movements, cobro, today = todayISO()) {
  const reinicio = cobro?.reinicio;
  if (!reinicio || month < reinicio.month || month > currentCycle(cobro, today)) return 0;
  let sobra = 0;
  for (let cada = reinicio.month; ; cada = shiftMonth(cada, 1)) {
    sobra = reinicio.sobrantes[cada] ?? sobra;
    if (cada >= month) return Math.round(sobra);
    sobra = Math.max(0, sobra + monthTotals(movements, cada, cobro).available);
  }
}
var quedoAfuera = (month, cobro) => Boolean(cobro?.reinicio && month < cobro.reinicio.month);

// shared/compartidos.ts
var centavos2 = (value) => Math.round(value * 100) / 100;
var nombreDelGasto = (item) => item.description.replace(/^Transferencia a /, "").trim() || "un gasto";
var sinCompartir = (item) => item.compartido || item.devuelve ? { ...item, amount: centavos2(item.amount + (item.compartido?.descontado ?? 0) + (item.devuelve && !item.devuelve.todo ? item.devuelve.monto : 0)), compartido: null, devuelve: null } : item;
function descontarDevoluciones(movements, cobro) {
  const vuelven = movements.filter((item) => item.type === "ingreso" && item.pagoCon?.startsWith("mov:") && !item.excluded && esSeguro(item));
  if (vuelven.length === 0) return movements;
  const porId = new Map(movements.map((item) => [item.id, item]));
  const nuevos = /* @__PURE__ */ new Map();
  for (const ingreso of [...vuelven].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const elegido = porId.get(ingreso.pagoCon.slice(4));
    const base2 = elegido?.mismoQue ? porId.get(elegido.mismoQue.id) : elegido;
    if (!base2 || base2.type !== "gasto" || !counts(base2) || esAhorro(base2)) continue;
    const gasto = nuevos.get(base2.id) ?? base2;
    const mismoMes = currentCycle(cobro, gasto.date) === currentCycle(cobro, ingreso.date);
    const monto = mismoMes ? centavos2(Math.min(ingreso.amount, gasto.amount)) : 0;
    const antes = gasto.compartido ?? { descontado: 0, partes: [] };
    nuevos.set(gasto.id, { ...gasto, amount: centavos2(gasto.amount - monto), compartido: { descontado: centavos2(antes.descontado + monto), partes: [...antes.partes, { id: ingreso.id, nombre: ingreso.counterpartyName ?? "", monto: ingreso.amount, fecha: ingreso.date }] } });
    const todo = mismoMes && ingreso.amount - monto < 0.01;
    nuevos.set(ingreso.id, { ...ingreso, amount: todo ? ingreso.amount : centavos2(ingreso.amount - monto), devuelve: { id: gasto.id, nombre: nombreDelGasto(gasto), monto, todo } });
  }
  return movements.map((item) => nuevos.get(item.id) ?? item);
}
var PARTES = [[1 / 2, 0.06], [1 / 3, 0.02], [2 / 3, 0.02], [1 / 4, 0.02], [3 / 4, 0.02], [1, 0.01]];
var FRACCIONES = [{ label: "La mitad", parte: 1 / 2 }, { label: "Un tercio", parte: 1 / 3 }, { label: "Todo", parte: 1 }];

// shared/un-pago.ts
var NINGUNO = "ninguno";
var CERCA = 7;
var LEJOS = 20;
var PARECIDO = 0.03;
var CON_NOMBRE = 0.1;
var dias = (a, b) => Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 864e5));
var limpio = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
var GENERICAS = /^(pago|cuota|gasto|servicio|transf|mercado|banco|mensual|tarjeta|debito|total)/;
var nombra = (fijo, texto) => limpio(fijo).split(/[^a-z0-9]+/).some((word) => word.length >= 4 && !GENERICAS.test(word) && limpio(texto).includes(word));
var esSuelto = (item) => item.type === "gasto" && Boolean(findProvider(item.source)) && !item.fijoDe && !item.pagoDe && !item.propio && !item.excluded && item.pagoCon !== NINGUNO && item.category !== "ahorro" && esSeguro(item);
var opcionDeMovimiento = (item) => ({ clave: "mov:" + item.id, monto: plenoDe(item), fecha: item.date, texto: item.description, tarjeta: null });
function lineasDe(statements, cards, movements) {
  const conMails = new Set(movements.filter(esCompraConTarjeta).map((item) => item.source));
  return statements.flatMap((entry) => {
    const card = cards.find((item) => item.id === entry.cardId);
    if (!card || COMPRA_POR_COMPRA.includes(card.provider ?? "") && conMails.has(card.provider)) return [];
    const vistas = /* @__PURE__ */ new Map();
    return entry.lines.filter((line) => line.kind === "consumo" && line.currency === "ARS" && line.amount > 0 && (line.cuota?.m ?? 1) <= 1).map((line) => {
      const base2 = "linea:" + entry.id + ":" + (line.date ?? "") + ":" + line.amount;
      const n = vistas.get(base2) ?? 0;
      vistas.set(base2, n + 1);
      return { clave: base2 + ":" + n, monto: line.amount, fecha: line.date, texto: line.description + " (tarjeta " + card.name + ")", tarjeta: { cardId: entry.cardId, month: entry.month } };
    });
  });
}
function parecido(fijo, opcion) {
  const diferencia = Math.abs(opcion.monto - fijo.monto);
  if (diferencia > Math.max(1, fijo.monto * CON_NOMBRE)) return 0;
  const lejos = opcion.tarjeta ? 0 : dias(opcion.fecha ?? fijo.fecha, fijo.fecha);
  if (lejos > LEJOS) return 0;
  if (diferencia <= fijo.monto * CON_NOMBRE && nombra(fijo.nombre, opcion.texto)) return 3;
  if (diferencia < 1) return lejos <= CERCA ? 2 : 1;
  return diferencia <= fijo.monto * PARECIDO && lejos <= CERCA ? 1 : 0;
}
var sinUnir = (item) => item.mismoQue || item.unido ? { ...item, amount: item.unido?.monto ?? item.amount, mismoQue: null, unido: null } : item;
var comoEstaba = (item) => sinUnir(sinCompartir(item));
function resolver(movements, cards, statements) {
  const fijos = movements.filter((item) => item.fijoDe && item.type === "gasto" && !item.excluded && item.amount > 0);
  if (fijos.length === 0) return { enlaces: /* @__PURE__ */ new Map(), dudas: [] };
  const sueltos = movements.filter(esSuelto).map(opcionDeMovimiento);
  const lineas = lineasDe(statements, cards, movements);
  const todas = [...sueltos, ...lineas];
  const enlaces = /* @__PURE__ */ new Map();
  const usadas = /* @__PURE__ */ new Set();
  const unir = (fijo, opcion) => {
    enlaces.set(fijo.id, opcion);
    usadas.add(opcion.clave);
  };
  for (const fijo of fijos) {
    const elegida = fijo.pagoCon ? todas.find((opcion) => opcion.clave === fijo.pagoCon && !usadas.has(opcion.clave)) : void 0;
    if (elegida) unir(fijo, elegida);
  }
  const abiertos = fijos.filter((fijo) => !enlaces.has(fijo.id) && fijo.pagoCon !== NINGUNO).map((fijo) => ({
    fijo,
    opciones: todas.filter((opcion) => !opcion.tarjeta || opcion.tarjeta.month === fijo.fijoDe.month).map((opcion) => ({ opcion, nivel: parecido({ nombre: fijo.description, monto: fijo.amount, fecha: fijo.date }, opcion) })).filter((entry) => entry.nivel > 0)
  }));
  for (const nivel of [3, 2]) {
    for (let cambio = true; cambio; ) {
      cambio = false;
      for (const { fijo, opciones } of abiertos) {
        if (enlaces.has(fijo.id)) continue;
        const libres = opciones.filter((entry) => entry.nivel >= nivel && !usadas.has(entry.opcion.clave));
        if (libres.length !== 1) continue;
        const disputada = abiertos.some((otro) => otro.fijo.id !== fijo.id && !enlaces.has(otro.fijo.id) && otro.opciones.some((entry) => entry.nivel >= nivel && entry.opcion.clave === libres[0].opcion.clave));
        if (disputada) continue;
        unir(fijo, libres[0].opcion);
        cambio = true;
      }
    }
  }
  const dudas = abiertos.flatMap(({ fijo, opciones }) => {
    const libres = enlaces.has(fijo.id) ? [] : opciones.filter((entry) => !usadas.has(entry.opcion.clave));
    libres.sort((a, b) => b.nivel - a.nivel || Math.abs(a.opcion.monto - fijo.amount) - Math.abs(b.opcion.monto - fijo.amount) || dias(a.opcion.fecha ?? fijo.date, fijo.date) - dias(b.opcion.fecha ?? fijo.date, fijo.date));
    return libres.length > 0 ? [{ fijo, opciones: libres.slice(0, 3).map((entry) => entry.opcion) }] : [];
  });
  return { enlaces, dudas };
}
function ordenarPagos(todos, cards, statements, cobro) {
  return descontarDevoluciones(unaSolaVez(todos, cards, statements), cobro);
}
function unaSolaVez(todos, cards, statements) {
  const movements = descontarCompras(todos.map(comoEstaba), cards);
  const { enlaces } = resolver(movements, cards, statements);
  if (enlaces.size === 0) return movements;
  const pagadoPor = /* @__PURE__ */ new Map();
  const enResumen = /* @__PURE__ */ new Map();
  for (const fijo of movements) {
    const opcion = enlaces.get(fijo.id);
    if (!opcion) continue;
    if (opcion.tarjeta) {
      const clave = opcion.tarjeta.cardId + "|" + opcion.tarjeta.month;
      enResumen.set(clave, (enResumen.get(clave) ?? 0) + opcion.monto);
    } else pagadoPor.set(opcion.clave, fijo);
  }
  return movements.map((item) => {
    const opcion = enlaces.get(item.id);
    if (opcion) return { ...item, amount: opcion.monto, unido: { clave: opcion.clave, texto: opcion.texto, monto: item.amount, tarjeta: opcion.tarjeta } };
    const fijo = pagadoPor.get("mov:" + item.id);
    if (fijo) return { ...item, mismoQue: { id: fijo.id, nombre: fijo.description } };
    const ya = item.pagoDe && !item.excluded ? Math.min(item.amount, enResumen.get(item.pagoDe.cardId + "|" + item.pagoDe.month) ?? 0) : 0;
    return ya > 0 ? { ...item, amount: Math.round((item.amount - ya) * 100) / 100, yaSumado: item.yaSumado + ya } : item;
  });
}

// shared/tarjetas.ts
var cardFromRow = (row) => ({ id: row.id, name: row.name, color: row.color, dueDay: row.due_day, provider: row.provider ?? null });
var cardPaymentFromRow = (row) => ({ cardId: row.card_id, month: row.month, amount: Number(row.amount) });
var cardItemFromRow = (row) => ({ id: row.id, cardId: row.card_id, description: row.description, kind: row.kind, amount: Number(row.amount), installments: row.installments, firstMonth: row.first_month, endMonth: row.end_month });
var statementFromRow = (row) => ({ id: row.id, cardId: row.card_id, month: row.month, total: Number(row.total), totalUsd: Number(row.total_usd), dueDate: row.due_date, paid: row.paid, source: row.source, closingDate: row.closing_date ?? null, minPayment: row.min_payment == null ? null : Number(row.min_payment), lines: row.details?.consumos ?? [] });
function installmentNumber(item, month) {
  const n = monthsBetween(item.firstMonth, month) + 1;
  if (n < 1) return null;
  if (item.kind === "cuotas") return n <= (item.installments ?? 1) ? n : null;
  if (item.endMonth && month > item.endMonth) return null;
  return n;
}
var itemsForMonth = (items, cardId, month) => items.filter((item) => item.cardId === cardId && installmentNumber(item, month) !== null);
function cardMonthSummary(items, statements, cardId, month, payments = []) {
  const loaded = itemsForMonth(items, cardId, month).reduce((sum, item) => sum + item.amount, 0);
  const statement = statements.find((entry) => entry.cardId === cardId && entry.month === month) ?? null;
  const payment = payments.find((entry) => entry.cardId === cardId && entry.month === month) ?? null;
  return { loaded, statement, payment, total: payment ? payment.amount : statement ? statement.total : loaded };
}

// shared/asistente.ts
var DIA_A_DIA = "total";
var limiteFromRow = (row) => ({ category: row.category, amount: Number(row.amount) });
var MESES_ATRAS = 3;
var MARGEN_INGRESO = 1.1;
var AHORRO = 0.1;
var suma = (list) => list.reduce((total2, item) => total2 + item.amount, 0);
var promedioDe = (list) => list.length ? list.reduce((total2, value) => total2 + value, 0) / list.length : null;
var dias2 = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
var sumarDias = (day, count) => new Date(Date.parse(day) + count * 864e5).toISOString().slice(0, 10);
var redondo = (value) => Math.max(1e3, Math.ceil(value / 1e3) * 1e3);
var cortoDia = (day) => Number(day.slice(8, 10)) + "/" + Number(day.slice(5, 7));
var esDiaADia = (item) => item.type === "gasto" && item.source !== "fijo" && item.source !== "tarjeta" && item.category !== "ahorro" && item.category !== "tarjeta";
function analizar({ movements: todos, categories, fijos, tarjetas, limites, cobro, inflacion, today, ...extra }) {
  const goals = extra.metas ?? [];
  const ingresoDeclarado = extra.ingresoDeclarado ?? null;
  const movements = ordenarPagos(todos, tarjetas.cards, tarjetas.statements, cobro);
  const plata = extra.plata ?? null;
  const month = currentCycle(cobro, today);
  const { from, to } = cycleRange(month, cobro);
  const diasTotal = dias2(from, to) + 1;
  const dia = Math.min(diasTotal, Math.max(1, dias2(from, today) + 1));
  const diasQuedan = diasTotal - dia + 1;
  const suman = movements.filter(counts);
  const delMes = suman.filter((item) => inCycle(item.date, month, cobro));
  const gastos = delMes.filter((item) => item.type === "gasto" && !esAhorro(item));
  const { income: ingreso, expense: gastoTotal, savings, available } = totalesDe(delMes);
  const ahorrado = Math.max(0, savings);
  const diaADia = gastos.filter(esDiaADia);
  const hastaHoy = diaADia.filter((item) => item.date <= today);
  const gastado = suma(hastaHoy);
  const agendado = suma(diaADia) - gastado;
  const primero = suman.reduce((min, item) => min === null || item.date < min ? item.date : min, null);
  const anteriores = Array.from({ length: MESES_ATRAS }, (_, index) => shiftMonth(month, -index - 1)).flatMap((past) => {
    const range = cycleRange(past, cobro);
    if (primero === null || primero > sumarDias(range.from, 3) || quedoAfuera(past, cobro)) return [];
    const items = suman.filter((item) => inCycle(item.date, past, cobro));
    const factor = factorInflacion(inflacion, past, month);
    const variables = items.filter(esDiaADia).map((item) => ({ ...item, amount: item.amount * factor }));
    if (variables.length === 0) return [];
    const corte = sumarDias(range.from, dia - 1);
    return [{ ingreso: totalesDe(items).income, variables, alMismoDia: variables.filter((item) => item.date <= corte) }];
  });
  const inicio = primero !== null && primero < today ? primero : today;
  const arranque = anteriores.length === 0 && inicio > sumarDias(from, 3) ? inicio : null;
  const previos = arranque === null ? 0 : dias2(from, arranque);
  const diaUsado = dia - previos;
  const diasUsados = diasTotal - previos;
  const promedio = promedioDe(anteriores.map((past) => suma(past.variables)));
  const habitualHoy = promedioDe(anteriores.map((past) => suma(past.alMismoDia)));
  const ingresoPrevio = promedioDe(anteriores.map((past) => past.ingreso)) ?? 0;
  const menorPrevio = anteriores.length >= 2 ? Math.min(...anteriores.map((past) => past.ingreso)) : 0;
  const ingresoHabitual = ingresoDeclarado === null ? ingresoPrevio : menorPrevio > ingresoDeclarado * MARGEN_INGRESO ? menorPrevio : ingresoDeclarado;
  const ingresoEstimado = ingreso < ingresoHabitual * 0.8 && (ingreso === 0 || dia <= (ingresoDeclarado !== null ? 20 : 10));
  const ingresoBase = ingresoEstimado ? ingresoHabitual : ingreso;
  const ingresoExtra = ingresoHabitual > 0 && ingreso > ingresoHabitual * MARGEN_INGRESO ? ingreso - ingresoHabitual : 0;
  const filas = countedFixedRows(fijos, tarjetas.statements, month);
  const plasticos = tarjetas.cards.map((card) => {
    const { total: total2, payment } = cardMonthSummary(tarjetas.items, tarjetas.statements, card.id, month, tarjetas.payments);
    const ya = yaSumadoDelResumen(movements, tarjetas.cards, card.id, month, total2);
    const deMas = suma(fijosDelResumen(movements, card.id, month).filter((item) => !filas.some((row) => row.item.id === item.fijoDe?.fixedId)));
    return { total: total2, pagada: Boolean(payment), ya, reservar: total2 - Math.max(0, ya - deMas) };
  });
  const reservado = filas.reduce((total2, row) => total2 + row.amount, 0) + plasticos.reduce((total2, entry) => total2 + entry.reservar, 0);
  const faltaPagar = filas.filter((row) => !row.paid).reduce((total2, row) => total2 + row.amount, 0) + plasticos.filter((entry) => !entry.pagada).reduce((total2, entry) => total2 + entry.total, 0);
  const yaDescontado = plata?.real ? 0 : plasticos.filter((entry) => !entry.pagada).reduce((total2, entry) => total2 + entry.ya, 0);
  const sobrante = plata?.real ? 0 : sobranteDe(month, movements, cobro, today);
  const disponible = loQueQueda(plata, available + sobrante);
  const apartado = plata && !plata.real ? plata.apartadoEsteMes : 0;
  const estados = goals.map((goal) => estadoDeMeta(goal, month));
  const conPlan = estados.some((item) => !item.completa && item.goal.plan && item.goal.plan.from <= month);
  const planDelMes = reservaDelMes(estados);
  const ahorroSugerido = conPlan ? ahorrado + planDelMes : Math.max(ahorrado, ingresoBase * AHORRO);
  const faltaAhorrar = conPlan || arranque === null ? Math.max(0, ahorroSugerido - ahorrado) : 0;
  const porIngresos = ingresoBase > 0 ? Math.max(0, Math.floor((ingresoBase + sobrante - reservado - ahorroSugerido - apartado) * diasUsados / diasTotal / 1e3) * 1e3) : null;
  const limiteSugerido = porIngresos ?? (promedio !== null ? redondo(promedio) : null);
  const propio = limites.find((entry) => entry.category === DIA_A_DIA)?.amount ?? null;
  const hay = plata?.real && !plata.sinCotizar ? plata.libre - faltaPagar : null;
  const tope = hay === null ? null : gastado + agendado + (hay > 0 && conPlan ? Math.max(0, hay - faltaAhorrar) : hay);
  const porSaldo = tope !== null && tope < (propio ?? limiteSugerido ?? Infinity);
  const limite = porSaldo ? Math.max(0, tope) : propio ?? limiteSugerido;
  const limiteOrigen = porSaldo ? "saldo" : propio !== null ? "tuyo" : porIngresos !== null ? "ingresos" : limiteSugerido !== null ? "historial" : null;
  const queda = limite === null ? null : limite - gastado - agendado;
  const esperado = limite === null ? null : limite * diaUsado / diasUsados;
  const proyeccion = diaUsado >= 5 ? gastado + agendado + gastado / diaUsado * (diasTotal - dia) : null;
  const estado = estadoDe(gastado, limite, diaUsado, diasUsados, agendado);
  const escala = limite !== null && promedio ? Math.min(1, Math.max(0.5, limite / promedio)) : 1;
  const ids = [.../* @__PURE__ */ new Set([...diaADia.map((item) => item.category), ...limites.map((entry) => entry.category), ...anteriores.flatMap((past) => past.variables.map((item) => item.category))])].filter((id) => id !== DIA_A_DIA && id !== "ahorro");
  const categorias = ids.map((id) => {
    const total2 = suma(hastaHoy.filter((item) => item.category === id));
    const propioCategoria = limites.find((entry) => entry.category === id)?.amount ?? null;
    const media = promedioDe(anteriores.map((past) => suma(past.variables.filter((item) => item.category === id))));
    const mediaHoy = promedioDe(anteriores.map((past) => suma(past.alMismoDia.filter((item) => item.category === id))));
    const sugerido = media ? redondo(media * escala) : null;
    const tope2 = propioCategoria ?? sugerido;
    return {
      category: findCategory(categories, "gasto", id),
      gastado: total2,
      limite: tope2,
      limiteOrigen: propioCategoria !== null ? "tuyo" : sugerido !== null ? "auto" : null,
      promedio: media,
      habitualHoy: mediaHoy,
      sugerido,
      estado: estadoDe(total2, tope2, diaUsado, diasUsados, 0)
    };
  }).filter((entry) => entry.gastado > 0 || entry.limite !== null || (entry.promedio ?? 0) > 0).sort((a, b) => b.gastado - a.gastado || (b.promedio ?? 0) - (a.promedio ?? 0));
  const pendiente = [...filas.filter((row) => !row.paid).map((row) => ({ key: renglonDe(FIXED_EXPENSE_CATEGORY[row.item.category]), amount: row.amount })), ...plasticos.filter((entry) => !entry.pagada).map((entry) => ({ key: "deudas", amount: entry.total - entry.ya }))];
  const guia = guiaConPlan(conPlan && ingresoBase > 0 ? ahorroSugerido / ingresoBase * 100 : null).map((item) => {
    const gastadoAca = item.key === "ahorro" ? ahorrado : suma(gastos.filter((entry) => renglonDe(entry.category) === item.key));
    const porPagar = pendiente.filter((entry) => entry.key === item.key).reduce((total2, entry) => total2 + entry.amount, 0);
    return { ...item, gastado: gastadoAca, porPagar, ideal: ingresoBase > 0 ? ingresoBase * item.percentage / 100 : null, parte: ingresoBase > 0 ? (gastadoAca + porPagar) / ingresoBase * 100 : null };
  });
  const base2 = {
    month,
    from,
    to,
    dia,
    diasTotal,
    diasQuedan,
    mesesComparados: anteriores.length,
    ingreso,
    ingresoBase,
    ingresoEstimado,
    ingresoHabitual,
    ingresoDeclarado,
    ingresoExtra,
    gastoTotal,
    ahorrado,
    ahorroSugerido,
    metas: estados,
    planDelMes,
    conPlan,
    faltaAhorrar,
    sobrante,
    saldo: plata?.real ? { total: plata.total - plata.sinCuenta, apartado: plata.apartado, sinCotizar: plata.sinCotizar } : null,
    disponible,
    faltaPagar,
    yaDescontado,
    reservado,
    gastado,
    agendado,
    limite,
    limiteOrigen,
    limiteSugerido,
    queda,
    esperado,
    proyeccion,
    promedio,
    habitualHoy,
    arranque,
    ajustado: anteriores.length > 0 && factorInflacion(inflacion, shiftMonth(month, -1), month) !== 1,
    estado,
    categorias,
    guia,
    consejos: consejosDe(guia, diaUsado, estados)
  };
  return { ...base2, ...titular(base2), alertas: alertasDe(base2, movements, hastaHoy, fijos, cobro, today, ingresosDelMes(delMes, ingresoHabitual), diaUsado) };
}
function ingresosDelMes(delMes, habitual) {
  let total2 = 0;
  return habitual > 0 ? delMes.filter((item) => item.type === "ingreso" && !esAhorro(item)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).filter((item) => {
    total2 += item.amount;
    return total2 > habitual * MARGEN_INGRESO;
  }).at(-1) ?? null : null;
}
function consejosDe(guia, dia, metas) {
  const meta = metas.find((item) => item.falta > 0)?.goal.name;
  return guia.flatMap((fila) => {
    if (fila.ideal === null || fila.parte === null) return [];
    const diferencia = fila.gastado + fila.porPagar - fila.ideal;
    if (fila.key === "ahorro") return diferencia < 0 && dia >= 5 ? [{ peso: -diferencia, texto: meta ? "Para tu plan de «" + meta + "» te falta separar " + money(-diferencia) + " este mes." : "Para llegar al " + fila.percentage + " % de ahorro te falta separar " + money(-diferencia) + " este mes." }] : [];
    return diferencia > fila.ideal * 0.1 ? [{ peso: diferencia, texto: fila.label + " se lleva el " + Math.round(fila.parte) + " % de lo que entra y la guía dice " + fila.percentage + " %. Son " + money(diferencia) + " de más." }] : [];
  }).sort((a, b) => b.peso - a.peso).slice(0, 3).map((item) => item.texto);
}
function estadoDe(gastado, limite, dia, diasTotal, agendado) {
  if (limite === null) return "sin-datos";
  if (gastado + agendado > limite) return "mucho";
  if (limite === 0) return "bien";
  if (dia <= 3) return gastado > limite * 0.25 ? "atencion" : "bien";
  const ritmo = gastado / (limite * dia / diasTotal);
  if (ritmo > 1.2) return "mucho";
  if (ritmo > 1.05) return "atencion";
  return ritmo < 0.7 ? "poco" : "bien";
}
function titular(data) {
  const fin = cortoDia(data.to);
  if (data.limite === null) return { titulo: "Todavía me faltan datos", detalle: "Cargá tus ingresos del mes, o poné un límite, y te digo cuánto podés gastar este mes." };
  if (data.limiteOrigen === "saldo" && (data.queda ?? 0) <= 0) return { titulo: "No queda margen este mes", detalle: "Entre lo que hay en tus cuentas y lo que falta pagar, no sobra para gastar hasta el " + fin + "." };
  if (data.queda !== null && data.queda < 0) return { titulo: "Te pasaste del límite", detalle: "Gastaste " + money(-data.queda) + " más de lo que convenía. Lo que puedas dejar para después del " + fin + " te ayuda." };
  if (data.limite === 0) return { titulo: "No queda margen este mes", detalle: "Entre fijos, tarjetas y ahorro ya se va todo lo que entra. Cuidá cada gasto hasta el " + fin + "." };
  const podes = "Podés gastar " + money(data.queda ?? 0) + " hasta el " + fin + ".";
  if (data.arranque !== null && data.gastado === 0) return { titulo: "¡Arrancamos!", detalle: podes + " Cargá tus gastos y te voy avisando." };
  if (data.estado === "mucho") return { titulo: "Estás gastando mucho", detalle: "Vas " + money(data.gastado - (data.esperado ?? 0)) + " arriba de lo que tocaría a esta altura. " + podes };
  if (data.estado === "atencion") return { titulo: "Vas un poco por encima", detalle: podes };
  if (data.estado === "poco") return { titulo: "Estás gastando poco", detalle: "Vas " + money((data.esperado ?? 0) - data.gastado) + " abajo de lo previsto. " + podes };
  return { titulo: "Vas bien", detalle: podes };
}
var ORDEN = ["mal", "ojo", "info", "bien"];
function alertasDe(data, movements, hastaHoy, fijos, cobro, today, extra, diaUsado) {
  const alertas = [];
  const add = (clave, tono, titulo, detalle, enlace) => alertas.push({ clave, tono, titulo, detalle, enlace });
  const fin = cortoDia(data.to);
  const meta = data.metas.filter((item) => item.goal.plan && !item.completa && item.falta > 0).sort((a, b) => a.goal.plan.due.localeCompare(b.goal.plan.due))[0];
  const cuida = meta ? " Así peligra lo de «" + meta.goal.name + "»." : "";
  if (data.saldo === null && data.ingreso > 0 && data.disponible < 0) add("negativo", "mal", data.sobrante > 0 ? "Gastaste más de lo que tenías" : "Gastaste más de lo que entró", "Este mes salieron " + money(-data.disponible) + (data.sobrante > 0 ? " más de los que tenías entre lo que entró y lo que te había sobrado." : " más de los que entraron."), "/movimientos");
  else if ((data.saldo !== null || data.ingreso > 0) && !data.saldo?.sinCotizar && data.faltaPagar > 0 && data.disponible < data.faltaPagar - data.yaDescontado) add("no-alcanza", "mal", "No te alcanza para lo que falta pagar", "Te quedan " + money(data.disponible) + " y faltan pagar " + money(data.faltaPagar - data.yaDescontado) + " de fijos y tarjetas" + (data.yaDescontado > 0 ? ", sin contar las compras que ya se descontaron." : "."), "/gastos-fijos");
  if (data.limiteOrigen !== "saldo" && data.queda !== null && data.queda < 0) add("limite", "mal", "Te pasaste del límite del mes", "Llevás " + money(data.gastado + data.agendado) + " en el día a día y el límite era " + money(data.limite ?? 0) + "." + cuida, "/asistente");
  else if (data.estado === "mucho" && data.proyeccion !== null && data.limite !== null && data.proyeccion > data.limite) add("ritmo", "ojo", "A este ritmo no llegás al " + fin, "Terminarías el mes en " + money(data.proyeccion) + ", " + money(data.proyeccion - data.limite) + " arriba del límite." + cuida, "/asistente");
  for (const entry of data.categorias) {
    const nombre = entry.category.name;
    if (entry.limite !== null && entry.limiteOrigen === "tuyo") {
      const parte = entry.gastado / entry.limite;
      if (parte > 1) add("cat-100:" + entry.category.id, "mal", "Te pasaste en " + nombre, "Gastaste " + money(entry.gastado) + " y tu límite era " + money(entry.limite) + ".", "/asistente");
      else if (parte === 1) add("cat-80:" + entry.category.id, "ojo", "Llegaste al límite en " + nombre, "Ya usaste los " + money(entry.limite) + " del mes.", "/asistente");
      else if (parte >= 0.8 && data.diasQuedan > 3) add("cat-80:" + entry.category.id, "ojo", "Te queda poco en " + nombre, "Usaste el " + Math.round(parte * 100) + " % y faltan " + data.diasQuedan + " días. Te quedan " + money(entry.limite - entry.gastado) + ".", "/asistente");
    } else if (entry.limite !== null && data.promedio && entry.gastado > entry.limite && entry.gastado - entry.limite > data.promedio * 0.05) {
      add("cat-auto:" + entry.category.id, "ojo", nombre + ": ya gastaste lo de todo el mes", "Llevás " + money(entry.gastado) + " y lo que te conviene por mes es " + money(entry.limite) + ".", "/asistente");
    } else if (entry.habitualHoy && data.dia >= 5 && data.promedio && entry.gastado > entry.habitualHoy * 1.4 && entry.gastado - entry.habitualHoy > data.promedio * 0.05) {
      add("cat-mas:" + entry.category.id, "ojo", nombre + ": más que de costumbre", "Llevás " + money(entry.gastado) + ". Otros meses, a esta altura, ibas por " + money(entry.habitualHoy) + (data.ajustado ? " a precios de hoy." : "."), "/asistente");
    }
  }
  if (extra && data.ingresoExtra > 0) {
    const abierta = data.metas.filter((item) => item.goal.plan && !item.completa).sort((a, b) => a.goal.plan.due.localeCompare(b.goal.plan.due))[0]?.goal;
    const faltan = abierta ? abierta.target - abierta.saved : 0;
    const desde = abierta?.plan && abierta.plan.from > data.month ? abierta.plan.from : data.month;
    add("extra:" + extra.id, "bien", "Te entró un ingreso extra: " + money(data.ingresoExtra), !abierta?.plan ? "Es más de lo que suele entrar. Buen momento para separar una parte." : data.ingresoExtra >= faltan ? "Con " + money(faltan) + " completás «" + abierta.name + "»." : "Si lo separás para «" + abierta.name + "», te queda en " + money(planPara(faltan - data.ingresoExtra, desde, abierta.plan.due).monthly) + " por mes.", "/ahorro");
  }
  if (data.ingresoDeclarado !== null && data.ingreso > 0 && data.ingreso < data.ingresoDeclarado * 0.8 && !data.ingresoEstimado) add("ingreso-menos", "info", "Este mes entró menos", "Entraron " + money(data.ingreso) + " y habías dicho unos " + money(data.ingresoDeclarado) + ". Ajusté tu límite a lo que entró.", "/asistente");
  for (const item of data.metas) {
    const { goal } = item;
    if (item.completa) {
      if (goal.ultimo && goal.ultimo >= data.from) add("meta-lista:" + goal.id, "bien", "¡Llegaste a «" + goal.name + "»!", "Juntaste los " + money(goal.target) + ".", "/ahorro");
      continue;
    }
    if (!goal.plan) continue;
    if (item.nuevo) add("meta-atras:" + goal.id, "ojo", "«" + goal.name + "»: hay que ajustar el plan", item.nuevo.due === goal.plan.due ? "Para llegar en " + mesEnTexto(goal.plan.due) + " ahora son " + money(item.nuevo.monthly) + " por mes." : "Llegó la fecha y faltan " + money(goal.target - goal.saved) + ". Con el mismo ritmo llegás en " + mesEnTexto(item.nuevo.due) + ".", "/ahorro");
    else if (item.falta > 0 && (data.dia >= data.diasTotal / 3 || data.ingreso > 0 && !data.ingresoEstimado)) add("meta-mes:" + goal.id, "info", "Separá " + money(item.falta) + " para «" + goal.name + "»", "Es lo de este mes para llegar en " + mesEnTexto(goal.plan.due) + ".", "/ahorro");
  }
  const grande = data.limite ? hastaHoy.filter((item) => dias2(item.date, today) <= 2 && item.amount >= data.limite * 0.2).sort((a, b) => b.amount - a.amount)[0] : void 0;
  if (grande && data.limite) add("grande:" + grande.id, "ojo", "Un gasto grande: " + money(grande.amount), grande.description + " se llevó el " + Math.round(grande.amount / data.limite * 100) + " % de lo que tenías para el mes.", "/movimientos");
  for (const row of fijos.filter((entry) => !entry.paid && entry.amount > 0)) {
    const due = dueDateIn(data.month, row.item.dueDay, cobro);
    const faltan = dias2(today, due);
    if (faltan >= 0 && faltan <= 2) add("vence:" + row.item.id, "ojo", row.item.name + " vence " + (faltan === 0 ? "hoy" : faltan === 1 ? "mañana" : "en 2 días"), "Son " + money(row.amount) + ". Si ya lo pagaste, marcalo.", "/gastos-fijos");
    else if (faltan < 0 && faltan >= -10) add("vencio:" + row.item.id, "mal", row.item.name + " venció el " + cortoDia(due), "Figura sin pagar (" + money(row.amount) + "). Si ya lo pagaste, marcalo.", "/gastos-fijos");
  }
  const revisar = movements.filter(needsReview);
  if (revisar.length > 0) add("revisar", "info", revisar.length === 1 ? "Hay un movimiento sin confirmar" : "Hay " + revisar.length + " movimientos sin confirmar", "Suman " + money(suma(revisar)) + " y no están en estas cuentas hasta que los confirmes.", "/movimientos");
  if (data.estado === "poco" && diaUsado >= 10 && data.esperado !== null) add("poco", "bien", "Tenés margen para ahorrar", "Si seguís así, podés separar unos " + money(Math.floor((data.esperado - data.gastado) / 1e3) * 1e3) + " este mes.", "/ahorro");
  return alertas.sort((a, b) => ORDEN.indexOf(a.tono) - ORDEN.indexOf(b.tono));
}
function alertaParaAvisar(data, enviadas) {
  const turno = ({ tono, clave }) => /^(vence|vencio):/.test(clave) ? -1 : tono === "mal" ? 0 : /^(extra|meta-lista):/.test(clave) ? 1 : tono === "ojo" ? 2 : clave.startsWith("meta-mes:") ? 3 : -1;
  return data.alertas.filter((alerta) => turno(alerta) >= 0 && !enviadas.has(data.month + "|" + alerta.clave)).sort((a, b) => turno(a) - turno(b))[0] ?? null;
}
function resumenParaIA(data, { fijos, movements: todos, tarjetas, cobro, today }) {
  const movements = ordenarPagos(todos, tarjetas.cards, tarjetas.statements, cobro);
  const n = (value) => value === null ? null : Math.round(value);
  const mayores = movements.filter((item) => counts(item) && item.type === "gasto" && !esAhorro(item) && item.date <= today && inCycle(item.date, data.month, cobro)).sort((a, b) => b.amount - a.amount).slice(0, 10);
  const nombre = (item) => item.source === "fijo" ? "Gasto fijo" : item.source === "tarjeta" ? "Tarjeta" : data.categorias.find((entry) => entry.category.id === item.category)?.category.name ?? "Otros";
  return {
    hoy: today,
    mes: monthLabel(data.month),
    desde: data.from,
    hasta: data.to,
    dia_del_mes: data.dia,
    dias_que_quedan_contando_hoy: data.diasQuedan,
    resumen: data.titulo + ". " + data.detalle,
    ingresos: { este_mes: n(data.ingreso), base_para_el_limite: n(data.ingresoBase), es_estimado: data.ingresoEstimado, habitual_por_mes: n(data.ingresoHabitual), habitual_segun: data.ingresoDeclarado !== null ? "lo que dijo la persona" : "promedio de meses anteriores", extra_este_mes: n(data.ingresoExtra) },
    empezo_a_usar_la_app_este_mes_el: data.arranque,
    gasto_total_del_mes: n(data.gastoTotal),
    disponible_ahora: n(data.disponible),
    disponible_segun: data.saldo ? "los saldos de sus cuentas, sin lo apartado" + (data.saldo.sinCotizar ? " y sin contar sus dólares, porque no llegó la cotización" : "") : (data.sobrante > 0 ? "lo que le había sobrado del mes anterior más " : "") + "ingresos menos gastos y menos lo que separó para ahorrar este mes",
    ...data.sobrante > 0 ? { le_sobro_del_mes_anterior: n(data.sobrante) } : {},
    ...data.saldo ? { saldo_de_sus_cuentas: n(data.saldo.total), apartado_como_reserva: n(data.saldo.apartado) } : {},
    fijos_y_tarjetas_del_mes: n(data.reservado),
    falta_pagar_de_fijos_y_tarjetas: n(data.faltaPagar),
    de_eso_ya_descontado_compra_por_compra: n(data.yaDescontado),
    dia_a_dia: {
      aclaracion: "gastos sin contar fijos, tarjetas ni ahorro",
      gastado: n(data.gastado),
      ya_cargado_a_futuro: n(data.agendado),
      limite_del_mes: n(data.limite),
      limite_puesto_por: data.limiteOrigen === "tuyo" ? "la persona" : data.limiteOrigen === "ingresos" ? "sugerido: ingresos menos fijos, tarjetas y ahorro" : data.limiteOrigen === "historial" ? "sugerido: promedio de meses anteriores" : data.limiteOrigen === "saldo" ? "lo que hay en sus cuentas menos lo que falta pagar" : null,
      puede_gastar_hasta_fin_de_mes: n(data.queda),
      tocaria_llevar_gastado: n(data.esperado),
      proyeccion_a_fin_de_mes: n(data.proyeccion),
      promedio_meses_anteriores: n(data.promedio),
      promedio_a_esta_altura: n(data.habitualHoy),
      meses_comparados: data.mesesComparados,
      promedios_a_precios_de_hoy: data.ajustado
    },
    ahorro: { separado_este_mes: n(data.ahorrado), sugerido_este_mes: n(data.ahorroSugerido), falta_separar_este_mes: n(data.faltaAhorrar), metas: data.metas.slice(0, 8).map(({ goal, falta, atraso, nuevo }) => ({
      nombre: goal.name.slice(0, 40),
      objetivo: n(goal.target),
      juntado: n(goal.saved),
      falta_en_total: n(Math.max(0, goal.target - goal.saved)),
      plan_aceptado: goal.plan ? { para: goal.plan.due, separa_desde: goal.plan.from, por_mes: goal.plan.monthly, falta_separar_este_mes: n(falta), atrasado: n(atraso), para_llegar_igual_por_mes: nuevo?.due === goal.plan.due ? nuevo.monthly : null } : null
    })) },
    categorias: data.categorias.slice(0, 15).map((entry) => ({ nombre: entry.category.name.slice(0, 40), gastado: n(entry.gastado), limite: n(entry.limite), limite_puesto_por: entry.limiteOrigen === "tuyo" ? "la persona" : entry.limiteOrigen === "auto" ? "el asistente" : null, promedio_mensual: n(entry.promedio), promedio_a_esta_altura: n(entry.habitualHoy) })),
    guia_de_presupuesto: data.guia.map((fila) => ({ renglon: fila.label, porcentaje_guia: fila.percentage, porcentaje_real: n(fila.parte), monto_guia: n(fila.ideal), gastado_y_por_pagar: n(fila.gastado + fila.porPagar) })),
    gastos_fijos: fijos.slice(0, 20).map((row) => ({ nombre: row.item.name.slice(0, 40), monto: n(row.amount), vence: dueDateIn(data.month, row.item.dueDay, cobro), pagado: row.paid })),
    gastos_mas_grandes: mayores.map((item) => ({ que: sinNombres(item), monto: n(item.amount), categoria: nombre(item), fecha: item.date, ...item.compartido ? { compartido: true, pago_en_total: n(plenoDe(item)) } : {} })),
    alertas: data.alertas.filter((alerta) => !alerta.clave.startsWith("grande:")).map((alerta) => alerta.titulo + ": " + alerta.detalle)
  };
}
var sinNombres = (item) => item.category === "transferencias" || item.counterpartyName || item.counterpartyRef || /transfer/i.test(item.description) ? "Transferencia" : item.description.slice(0, 60);
var MAX_PREGUNTA = 500;

// shared/dollar.ts
var cached = null;
async function load(kind) {
  try {
    const response = await fetch("https://dolarapi.com/v1/dolares/" + kind);
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.compra || !data.venta) return null;
    return { buy: Number(data.compra), sell: Number(data.venta), source: kind === "cripto" ? "dólar cripto" : "dólar MEP", updatedAt: data.fechaActualizacion ?? "" };
  } catch {
    return null;
  }
}
async function getDollarQuote() {
  if (cached && Date.now() - cached.at < 5 * 60 * 1e3) return cached.quote;
  const quote = await load("cripto") ?? await load("bolsa");
  if (quote) cached = { at: Date.now(), quote };
  return quote;
}

// shared/preguntas.ts
var descripcionDelSueldo = (source) => "Sueldo (" + nombreDeCuenta(source) + ")";

// shared/repaso.ts
var SIN_ORDENAR = ["transferencias", "otro"];
var sinOrdenar = (category) => SIN_ORDENAR.includes(category);
var esDeHoy = (item, today) => item.date === today || diaDe(item.createdAt) === today;
function porOrdenar(movements, today, cobro) {
  const month = currentCycle(cobro, today);
  const lista = movements.filter((item) => sinOrdenar(item.category) && !item.revisado && counts(item) && !item.devuelve && !item.propio && !item.fijoDe && !item.pagoDe && item.amount > 0 && Boolean(findProvider(item.source)) && (inCycle(item.date, month, cobro) || esDeHoy(item, today))).sort((a, b) => Number(esDeHoy(b, today)) - Number(esDeHoy(a, today)) || b.createdAt.localeCompare(a.createdAt));
  return { lista, deHoy: lista.filter((item) => esDeHoy(item, today)).length };
}
var conQuien = (item) => item.counterpartyName ? (item.type === "gasto" ? "a " : "de ") + item.counterpartyName : "";
var tituloDelRepaso = (item) => (item.type === "gasto" ? "¿Para qué fueron estos " : "¿De qué son estos ") + money(item.amount) + "?";
var cuantos = (n) => n + (n === 1 ? " movimiento" : " movimientos");
function avisoDelRepaso({ lista, deHoy }) {
  if (deHoy === 0) return null;
  if (deHoy === 1) return { title: tituloDelRepaso(lista[0]), body: [conQuien(lista[0]) || lista[0].description, "Tocá para elegir la categoría."].join(". ").replace(/^./, (letra) => letra.toUpperCase()) };
  const total2 = lista.slice(0, deHoy).filter((item) => item.type === "gasto").reduce((sum, item) => sum + aporteDe(item), 0);
  return { title: "¿Para qué fueron tus gastos de hoy?", body: "Te quedan " + cuantos(deHoy) + " sin categoría" + (total2 > 0 ? ", " + money(total2) + " en total" : "") + ". Se ordenan con un toque." };
}
export {
  COMPRA_POR_COMPRA,
  MAX_PREGUNTA,
  alertaParaAvisar,
  amountFromRow,
  analizar,
  avisoDelRepaso,
  cardFromRow,
  cardItemFromRow,
  cardPaymentFromRow,
  categoryFromRow,
  cobroFromRow,
  conDestino,
  cuentaFromRow,
  currentCycle,
  cycleRange,
  descripcionDelSueldo,
  diaDelSueldo,
  dueDateIn,
  fixedFromRow,
  fixedPaymentFromRow,
  fixedRowsFor,
  fromRow,
  getDollarQuote,
  getInflacion,
  goalFromRow,
  limiteFromRow,
  loadAllRows,
  metasConMovimientos,
  ordenarPagos,
  plataDe,
  porOrdenar,
  resumenParaIA,
  shiftMonth,
  statementFromRow,
  todasLasCategorias
};
