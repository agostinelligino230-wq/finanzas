// Bancos, billeteras y tarjetas que se pueden agregar.
// "auto" dice qué se trae solo leyendo los mails de esa cuenta (si no tiene, se carga a mano o por notificación: shared/atajo.ts). "falta": lo que por mail no entra.

export type ProviderKind = "billetera" | "banco" | "tarjeta" | "servicio";
// El logo es shared/logos/<id>.webp (160 × 160, a sangre: se recorta en círculo). Si una marca no tiene, se ven sus iniciales.
// "icon": los servicios sin marca (alquiler, expensas…) usan un ícono de la grilla. "fixedKind": el tipo de gasto fijo que les toca.
export type Provider = { id: string; name: string; kind: ProviderKind; color: string; auto?: string; falta?: string; icon?: string; fixedKind?: "impuesto" | "suscripcion" | "alquiler" | "servicio" | "otro" };

export const PROVIDERS: Provider[] = [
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
  { id: "colegio", name: "Colegio", kind: "servicio", color: "#5B6CF0", icon: "GraduationCap", fixedKind: "servicio" },
];

export const KIND_LABELS: Record<ProviderKind, string> = { billetera: "Billeteras", banco: "Bancos", tarjeta: "Tarjetas", servicio: "Servicios" };
export const SERVICE_PROVIDERS = PROVIDERS.filter((provider) => provider.kind === "servicio");

export const AUTO_PROVIDERS = PROVIDERS.filter((provider) => provider.auto);

export const findProvider = (id: string | null | undefined) => PROVIDERS.find((provider) => provider.id === id) ?? null;

// Busca por id y, si la tarjeta no tiene, por el nombre (por ejemplo una tarjeta llamada "Ualá").
export const resolveProvider = (id: string | null | undefined, name?: string) => findProvider(id) ?? (name ? PROVIDERS.find((provider) => provider.name.toLowerCase() === name.trim().toLowerCase()) ?? null : null);

export const initials = (name: string) => name.replace(/^Banco\s+/i, "").split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase();
