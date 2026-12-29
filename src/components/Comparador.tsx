import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { ProviderIcon } from "./sheets";
import { VerMas } from "./Seccion";
import { money } from "../lib/format";
import { useCambios } from "../lib/cambio";
import { CREDITO_REFERENCIA, explicacion, laMejor, laQueUsa, type OpcionDeCambio } from "../../shared/cambio";
import { cambioEnPesos, monedaDe, MONEDAS, montoEn, type Currency, type Extranjera } from "../../shared/monedas";

const A_LA_VISTA = 5;

// En qué moneda. Es la lista del teléfono: con once monedas es más cómoda que una fila de botones.
export function SelectorDeMoneda<T extends Currency>({ value, onChange, conPesos = false, pesos = "Pesos argentinos", className = "" }: { value: T; onChange: (value: T) => void; conPesos?: boolean; pesos?: string; className?: string }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value as T)} aria-label="Moneda" className={"min-h-11 max-w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-base font-semibold outline-none focus:border-[var(--primary)] " + className}>
      {conPesos && <option value="ARS">{pesos}</option>}
      {MONEDAS.map((moneda) => <option key={moneda.id} value={moneda.id}>{moneda.nombre} ({moneda.simbolo})</option>)}
    </select>
  );
}

export const CreditoReferencia = () => <a href={CREDITO_REFERENCIA.url} target="_blank" rel="noreferrer" className="underline">{CREDITO_REFERENCIA.texto}</a>;

// Qué billetera, banco o plataforma da más pesos por esa moneda, de mayor a menor (shared/cambio.ts).
// monto en 0: se muestra cuánto dan por cada unidad. usa: las que ya usa la persona. onElegir: para tomar ese cambio al cargar un ingreso.
export default function Comparador({ moneda, monto, usa, onElegir }: { moneda: Extranjera; monto: number; usa: string[]; onElegir?: (opcion: OpcionDeCambio) => void }) {
  const { cambios, listo, reintentar } = useCambios(moneda);
  const [todas, setTodas] = useState(false);
  const { plural, una } = monedaDe(moneda)!;
  if (!listo) return <div role="status" aria-label="Buscando las cotizaciones" className="space-y-2.5"><span className="cargando block h-24" /><span className="cargando block h-14" /><span className="cargando block h-14" /></div>;
  if (!cambios) return <div className="py-4 text-center"><p className="text-[var(--muted)]">No pude traer las cotizaciones.</p><button type="button" onClick={reintentar} className="toca mt-1 min-h-11 px-4 font-semibold text-[var(--primary-text)]">Probar de nuevo</button></div>;

  const { opciones, referencia, via } = cambios;
  const mejor = laMejor(opciones);
  const suya = laQueUsa(opciones, usa);
  const recibe = (cambio: number) => (monto > 0 ? money(Math.round(monto * cambio)) : cambioEnPesos(cambio));
  const resto = opciones.filter((item) => item !== mejor);
  const fila = (item: OpcionDeCambio) => {
    const detalle = [item === suya ? "La usás" : "", item.condicion ?? "", item.abierto ? "" : "Ahora cerrado", item.horario ?? ""].filter(Boolean).join(" · ");
    const dentro = (
      <>
        <ProviderIcon name={item.nombre} color="#6B7280" provider={item.provider} size={40} />
        <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-medium"><span className="truncate">{item.nombre}</span>{!onElegir && item.url && <ExternalLink size={13} className="shrink-0 text-[var(--muted)]" />}</span>{detalle && <span className="block text-sm leading-[18px] text-[var(--muted)]">{detalle}</span>}</span>
        <span className="shrink-0 text-right"><span className="block font-semibold tabular-nums">{recibe(item.cambio)}</span>{monto > 0 && <span className="block text-sm tabular-nums text-[var(--muted)]">a {cambioEnPesos(item.cambio)}</span>}</span>
      </>
    );
    const clase = "flex min-h-[64px] w-full items-center gap-3 py-2 text-left";
    if (onElegir) return <button type="button" onClick={() => onElegir(item)} className={"toca " + clase}>{dentro}</button>;
    return item.url ? <a href={item.url} target="_blank" rel="noreferrer" className={"toca " + clase}>{dentro}</a> : <div className={clase}>{dentro}</div>;
  };

  return (
    <div>
      {mejor ? (
        <section aria-label="La que más te conviene" className="rounded-2xl bg-[var(--income-soft)] px-4 pb-1.5 pt-3.5">
          <h3 className="text-sm font-semibold text-[var(--income)]">{mejor === suya ? "La que más te paga es una que ya usás" : via === "directo" ? "La que más te paga ahora" : "La que más te pagaría ahora"}</h3>
          {fila(mejor)}
          {suya && suya !== mejor && monto > 0 && Math.round(monto * (mejor.cambio - suya.cambio)) > 0 && <p className="border-t border-[var(--border)] py-2.5 text-sm">Son <strong className="tabular-nums">{money(Math.round(monto * (mejor.cambio - suya.cambio)))}</strong> más que con {suya.nombre}, que ya usás.</p>}
        </section>
      ) : <p className="text-[var(--muted)]">Ninguna publica a cuánto toma {plural} ahora.{referencia !== null && " De referencia, " + una + " = " + cambioEnPesos(referencia) + "."}</p>}
      {resto.length > 0 && <ul className="mt-2 divide-y divide-[var(--border)]">{(todas ? resto : resto.slice(0, A_LA_VISTA)).map((item) => <li key={item.id}>{fila(item)}</li>)}</ul>}
      {resto.length > A_LA_VISTA && <button type="button" onClick={() => setTodas(!todas)} className={VerMas}>{todas ? "Ver menos" : "Ver todas (" + opciones.length + ")"}</button>}
      <p className="mt-3 text-sm text-[var(--muted)]">{explicacion(cambios, plural)} {onElegir ? "Tocá una para usar ese cambio." : "Antes de cambiar" + (monto > 0 ? " " + montoEn(monto, moneda) : "") + ", mirá el monto final en la plataforma."}{via !== "directo" && <> <CreditoReferencia />.</>}</p>
    </div>
  );
}
