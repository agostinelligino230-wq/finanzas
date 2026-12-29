import type { Href } from "expo-router";

// Las alertas y los avisos del celular traen el camino de la web: acá van a la pantalla que hace lo mismo.
const DESTINOS: Record<string, Href> = {
  "/": "/", "/movimientos": "/movimientos", "/asistente": "/asistente", "/gastos-fijos": "/fijos", "/fijos": "/fijos", "/tarjetas": "/tarjetas",
  "/ahorro": "/ahorro", "/saldos": "/saldos", "/repaso": "/repaso", "/reinicio": "/reinicio", "/cambiar": "/cambiar", "/sugerencias": "/sugerencias", "/conectar": "/cuentas", "/graficos": "/graficos",
};
export const destinoDe = (enlace: unknown): Href | null => (typeof enlace === "string" ? DESTINOS[enlace] ?? null : null);
