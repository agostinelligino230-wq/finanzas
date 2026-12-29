// Las monedas en las que se puede cobrar o gastar. Todo suma en pesos: el movimiento guarda también el monto original y a cuánto se tomó.
import { money } from "./format";

export type Extranjera = "USD" | "EUR" | "GBP" | "BRL" | "UYU" | "CLP" | "MXN" | "COP" | "PEN" | "BOB" | "PYG";
export type Currency = "ARS" | Extranjera;
type Moneda = { id: Extranjera; nombre: string; plural: string; simbolo: string; una: string };

export const MONEDAS: Moneda[] = [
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
  { id: "PYG", nombre: "Guaraní", plural: "guaraníes", simbolo: "₲", una: "1 guaraní" },
];
export const monedaDe = (id: string) => MONEDAS.find((moneda) => moneda.id === id) ?? null;
// Lo que viene de la base o de una dirección: si no la conocemos, son pesos.
export const aMoneda = (value: string | null | undefined): Currency => monedaDe(value ?? "")?.id ?? "ARS";
export const aExtranjera = (value: string | null | undefined): Extranjera => monedaDe(value ?? "")?.id ?? "USD";

// «US$ 1.035,87», «€ 200», «$ 12.400».
export const montoEn = (value: number, currency: Currency) => (currency === "ARS" ? money(value) : monedaDe(currency)!.simbolo + " " + value.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
// A cuánto está una unidad, en pesos. Las que valen poco se muestran con más decimales: «$ 1.735,79», «$ 0,4918».
export const cambioEnPesos = (rate: number) => "$ " + rate.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: rate < 10 ? 4 : 2 });
// Lo mismo, para escribirlo en un campo y poder corregirlo: «1735,79».
export const cambioParaEditar = (rate: number) => String(Number(rate.toFixed(rate < 10 ? 4 : 2))).replace(".", ",");
export const aCuanto = (currency: Extranjera, rate: number) => monedaDe(currency)!.una + " = " + cambioEnPesos(rate);
