// El anillo de «en qué se fue»: arcos con las puntas redondas y aire entre uno y otro. Lo dibujan la web y la app.
export type Arco = { id: string; largo: number; desde: number; visible: boolean };

// largo y desde: en unidades de la circunferencia. Cada arco reserva lugar para sus dos puntas, así el más chico se ve como un punto.
// Van siempre en el mismo orden: al cambiar de mes, cada categoría se estira o se achica sin cambiar de lugar.
export function arcos(partes: { id: string; value: number }[], circunferencia: number, grosor: number, aire = 5): Arco[] {
  const total = partes.reduce((sum, parte) => sum + Math.max(0, parte.value), 0);
  const visibles = partes.filter((parte) => parte.value > 0).length;
  const libre = Math.max(0, circunferencia - visibles * (grosor + aire));
  let desde = 0;
  return partes.map(({ id, value }) => {
    if (!(value > 0)) return { id, largo: 0, desde, visible: false };
    const largo = visibles === 1 ? circunferencia : Math.max(0.01, (value / total) * libre);
    const arco = { id, largo, desde: desde + (visibles === 1 ? 0 : (grosor + aire) / 2), visible: true };
    desde += largo + grosor + aire;
    return arco;
  });
}

// Con muchas categorías el anillo no se lee: quedan las más grandes y el resto va junto en «Otras».
export const MAX_ARCOS = 7;
