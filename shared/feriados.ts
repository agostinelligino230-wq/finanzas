// Los feriados nacionales que pueden caer en el último día hábil de un mes: Carnaval (a fin de febrero) y Viernes Santo (a fin de marzo).
// Los dos salen de la fecha de Pascua, así que sirven para cualquier año. Los puentes se anuncian cada año y no se pueden calcular.
const iso = (date: Date) => date.toISOString().slice(0, 10);

// Domingo de Pascua (regla de Meeus, Jones y Butcher).
export function pascua(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1, 12));
}

const DESDE_PASCUA = [-48, -47, -2]; // Lunes y martes de Carnaval, y Viernes Santo.
const deUnAño = (year: number) => DESDE_PASCUA.map((days) => iso(new Date(pascua(year).getTime() + days * 86400000)));

// Ni sábado, ni domingo, ni uno de esos feriados.
export function esHabil(day: string) {
  const weekday = new Date(day + "T12:00:00Z").getUTCDay();
  return weekday !== 0 && weekday !== 6 && !deUnAño(Number(day.slice(0, 4))).includes(day);
}
