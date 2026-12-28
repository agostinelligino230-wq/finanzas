// Las líneas de referencia de los gráficos de barras: números redondos y pocas. Lo usan la web y la app.
const PASOS = [1, 2, 2.5, 5, 10];

// Los valores donde va una línea, sin contar el 0. Hasta cuatro.
export function marcas(max: number): number[] {
  if (!(max > 0)) return [];
  const orden = 10 ** (Math.floor(Math.log10(max)) - 1);
  const paso = [...PASOS, ...PASOS.map((valor) => valor * 10)].map((valor) => valor * orden).find((valor) => max / valor < 5) ?? max;
  return Array.from({ length: Math.floor(max / paso) }, (_, index) => (index + 1) * paso);
}

// «1,5 M» o «200 mil». Todas las marcas de un gráfico van en la unidad del número más grande.
export function textoMarca(valor: number, max: number) {
  if (valor === 0) return "0";
  const [divide, unidad] = max >= 1_000_000 ? [1_000_000, "\u00a0M"] : max >= 1_000 ? [1_000, "\u00a0mil"] : [1, ""];
  return (valor / divide).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + unidad;
}
