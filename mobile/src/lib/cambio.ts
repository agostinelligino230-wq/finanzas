import { useEffect, useState } from "react";
import { cambioSugerido, traerCambios, type Cambios, type CambioSugerido } from "../../../shared/cambio";
import type { Currency, Extranjera } from "../../../shared/monedas";

// Lo mismo que en la web (src/lib/cambio.ts).
// A cuánto está hoy una moneda, para proponerla al cargar algo. cambio null con listo: no se pudo traer.
export function useCambioSugerido(moneda: Currency): { cambio: CambioSugerido | null; listo: boolean } {
  const [dato, setDato] = useState<{ moneda: Currency; cambio: CambioSugerido | null } | null>(null);
  useEffect(() => {
    if (moneda === "ARS") return;
    let active = true;
    cambioSugerido(moneda).then((cambio) => { if (active) setDato({ moneda, cambio }); });
    return () => { active = false; };
  }, [moneda]);
  return dato?.moneda === moneda ? { cambio: dato.cambio, listo: true } : { cambio: null, listo: false };
}

// Dónde conviene cambiarla.
export function useCambios(moneda: Extranjera) {
  const [dato, setDato] = useState<{ moneda: Extranjera; cambios: Cambios | null } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let active = true;
    traerCambios(moneda).then((cambios) => { if (active) setDato({ moneda, cambios }); });
    return () => { active = false; };
  }, [moneda, vuelta]);
  const listo = dato?.moneda === moneda;
  return { cambios: listo ? dato.cambios : null, listo, reintentar: () => { setDato(null); setVuelta(vuelta + 1); } };
}
