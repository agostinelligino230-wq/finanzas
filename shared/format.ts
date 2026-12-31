export const money = (value: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);

export const usd = (value: number) => "US$ " + value.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const compactMoney = (value: number) => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return "$" + (value / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 }) + "M";
  if (abs >= 1_000) return "$" + Math.round(value / 1_000).toLocaleString("es-AR") + "k";
  return "$" + Math.round(value).toLocaleString("es-AR");
};

const capitalize = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());

export const todayISO = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const daysAgoISO = (days: number) => {
  const date = new Date(todayISO() + "T12:00:00");
  date.setDate(date.getDate() - days);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
};

export const currentMonthISO = () => todayISO().slice(0, 7);

export const shiftMonth = (month: string, offset: number) => {
  const date = new Date(month + "-01T12:00:00");
  date.setMonth(date.getMonth() + offset);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
};

export const monthLabel = (month: string) => capitalize(new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(new Date(month + "-01T12:00:00")));

export const shortMonth = (month: string) => new Intl.DateTimeFormat("es-AR", { month: "short" }).format(new Date(month + "-01T12:00:00")).replace(".", "");

export const dayLabel = (date: string) => capitalize(new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(date + "T12:00:00")));

// "Hoy", "Ayer" o "20 dic": para las listas cortas.
export const diaCorto = (date: string) => (date === todayISO() ? "Hoy" : date === daysAgoISO(1) ? "Ayer" : Number(date.slice(8, 10)) + " " + shortMonth(date.slice(0, 7)));

// Lo mismo dentro de una frase: "hoy", "ayer" o "el 29 dic".
export const elDia = (date: string) => {
  const day = diaCorto(date).toLowerCase();
  return /^\d/.test(day) ? "el " + day : day;
};

export const timeLabel = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
};

// Acepta "1.250.000", "1250000", "1250,50", "$ 1.250" o "US$ 30"
export const parseAmount = (text: string) => {
  let cleaned = text.replace(/[^\d.,]/g, "");
  // "12.50": un solo punto con 1 o 2 decimales y sin coma son centavos (teclados que solo tienen punto). "0.4918" también.
  if (/^(\d+\.\d{1,2}|0\.\d+)$/.test(cleaned)) return Number(cleaned);
  cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : NaN;
};

// Mientras se escribe un monto en pesos: "800000" → "800.000".
export const conPuntos = (text: string) => {
  const digits = text.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11);
  return digits.replace(/\B(?=(\d{3})+$)/g, ".");
};

// "21/10/2026" (como se escribe acá) a partir de "2026-10-21"
export const dayText = (date: string) => date.slice(8, 10) + "/" + date.slice(5, 7) + "/" + date.slice(0, 4);

// Acepta "21/10/2026", "21/10/26", "21/10" (este año), "21-10-2026" o "2026-10-21". Devuelve "AAAA-MM-DD" o null.
export const parseDay = (text: string) => {
  const value = text.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const local = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(value);
  const parts = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3] ? (local[3].length === 2 ? "20" + local[3] : local[3]) : todayISO().slice(0, 4), local[2], local[1]] : null;
  if (!parts) return null;
  const [year, month, day] = parts.map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
};

// Cuántos meses hay entre dos meses "AAAA-MM" (b - a)
export const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
