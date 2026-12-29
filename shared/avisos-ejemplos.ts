// Qué avisa Prismy, con un ejemplo de cada aviso. Los textos son los que manda el servidor
// (supabase/functions/_shared/avisos.ts, notificaciones y shared/asistente.ts); los datos son inventados.
// Lo que dice Inicio en el celular a quien todavía no las prendió.
export const PRENDER_AVISOS = { titulo: "Prendé las notificaciones", detalle: "Te avisamos cuando entra o sale plata y antes de un vencimiento." };

export const QUE_AVISA = [
  { titulo: "Cuando entra o sale plata", detalle: "Apenas llega el mail de tu banco.", ejemplo: { titulo: "Gastaste $ 12.400", texto: "Farmacia del centro" } },
  { titulo: "A las 22, el repaso del día", detalle: "Para decir en qué fue lo que quedó sin categoría. Si está todo ordenado, no llega.", ejemplo: { titulo: "¿Para qué fueron estos $\u00a012.000?", texto: "A Alex. Tocá para elegir la categoría." } },
  { titulo: "Antes de un vencimiento", detalle: "Con los días que elegiste en cada gasto fijo.", ejemplo: { titulo: "Internet vence mañana", texto: "Tocá para marcarlo como pagado." } },
  { titulo: "Cuando Pris ve algo", detalle: "Si gastás de más, si entra algo extra o para cumplir tu meta. Uno por día como mucho.", ejemplo: { titulo: "Un gasto grande: $ 240.000", texto: "Zapatillas se llevó el 24 % de lo que tenías para el mes." } },
  { titulo: "Cuando hay algo para revisar", detalle: "Si un aviso no se pudo verificar.", ejemplo: { titulo: "Para revisar: $ 22.000 de Naranja X", texto: "Llegó un aviso sin verificar. Tocá para confirmarlo o corregirlo." } },
] as const;
