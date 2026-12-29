// Categorías de gastos e ingresos (datos puros: el ícono es un nombre de lucide; cada app tiene su mapa de íconos).
import type { MovementType } from "./movimientos";

export const ICON_GROUPS: { label: string; icons: string[] }[] = [
  { label: "Finanzas", icons: ["Wallet", "Banknote", "Coins", "CreditCard", "Landmark", "PiggyBank", "HandCoins", "TrendingUp", "Percent", "Receipt", "Briefcase"] },
  { label: "Casa y servicios", icons: ["Home", "Sofa", "Hammer", "Wrench", "Zap", "Flame", "Droplets", "Wifi", "Smartphone", "Tv", "Building2"] },
  { label: "Comida y compras", icons: ["ShoppingCart", "ShoppingBag", "Store", "Utensils", "Pizza", "Coffee", "Beer", "Package", "Shirt", "Gift"] },
  { label: "Transporte", icons: ["Car", "Bus", "Train", "Bike", "Fuel", "Plane"] },
  { label: "Salud y cuidado", icons: ["HeartPulse", "Stethoscope", "Pill", "Dumbbell", "Scissors", "Sparkles", "Cigarette"] },
  { label: "Ocio y familia", icons: ["Gamepad2", "Film", "Music", "Ticket", "Palette", "BookOpen", "GraduationCap", "Laptop", "Baby", "Dog", "Trees", "Tag", "HelpCircle"] },
];

// Íconos que se pueden usar en una categoría (los de las categorías base también están acá).
export const ICON_NAMES = ICON_GROUPS.flatMap((group) => group.icons);

export const COLORS = ["#E0475F", "#F08C2E", "#F5B72E", "#3BB273", "#169C8C", "#2F80ED", "#5B6CF0", "#8E5BD9", "#D94FA6", "#9C6B4E", "#607D8B", "#3D4A63"];

export type Category = { id: string; name: string; kind: MovementType; icon: string; color: string; custom: boolean };

const base = (kind: MovementType, id: string, name: string, icon: string, color: string): Category => ({ id, name, kind, icon, color, custom: false });

export const DEFAULT_CATEGORIES: Category[] = [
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
  base("ingreso", "otro", "Otros ingresos", "Coins", "#607D8B"),
];

// Se sumaron después (29/12/2026): hay quien ya las había creado a mano.
const NUEVAS = new Set(["comida-rapida", "salidas", "suscripciones", "ropa", "cuidado", "viajes", "mascotas"]);

export type CategoryRow = { id: string; name: string; kind: MovementType; icon: string; color: string };
export const categoryFromRow = (row: CategoryRow, validIcon: (name: string) => boolean): Category => ({ id: "c:" + row.id, name: row.name, kind: row.kind, icon: validIcon(row.icon) ? row.icon : "Tag", color: row.color, custom: true });

// Las de la app y las que creó la persona. Si ya había creado una con el mismo nombre, queda la suya.
const igual = (name: string) => name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const todasLasCategorias = (propias: Category[]): Category[] => [...DEFAULT_CATEGORIES.filter((item) => !NUEVAS.has(item.id) || !propias.some((propia) => propia.kind === item.kind && igual(propia.name) === igual(item.name))), ...propias];

// Para elegir: primero las que más usa y después en el orden de siempre. Las que pone la app sola no cuentan como elegidas.
const SOLAS = ["transferencias", "otro"];
export function porUso(categories: Category[], movements: { type: MovementType; category: string }[]): Category[] {
  const usos = new Map<string, number>();
  for (const item of movements) if (!SOLAS.includes(item.category)) usos.set(item.type + ":" + item.category, (usos.get(item.type + ":" + item.category) ?? 0) + 1);
  return [...categories].sort((a, b) => (usos.get(b.kind + ":" + b.id) ?? 0) - (usos.get(a.kind + ":" + a.id) ?? 0));
}
// Cuántas se muestran sin tocar «Ver todas».
export const A_LA_VISTA = 11;

export function findCategory(list: Category[], kind: MovementType, id: string): Category {
  // El ahorro es uno solo, se separe o se vuelva a usar.
  return list.find((item) => item.id === id && (item.kind === kind || id === "ahorro")) ?? { id, name: id ? id.charAt(0).toUpperCase() + id.slice(1) : "Otros", kind, icon: "Tag", color: "#607D8B", custom: false };
}
