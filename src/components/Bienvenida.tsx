import { useState } from "react";
import Cara from "./Cara";
import CobroForm from "./CobroForm";
import MetaForm from "./MetaForm";
import { MontoInput } from "./ui";
import { crearMeta } from "../lib/metas";
import { useEntradaCorta } from "../lib/entrada";
import { money, parseAmount } from "../lib/format";
import type { Cobro } from "../../shared/cobro";
import { hoyEn, repartoDe } from "../../shared/metas";

// La primera vez que se entra: cuánto entra por mes, qué día y si hay una meta. Con eso el asistente ya puede ayudar.
export default function Bienvenida({ userId, onDone }: { userId: string; onDone: (cobro: Cobro) => void }) {
  useEntradaCorta();
  const [paso, setPaso] = useState<"ingreso" | "cobro" | "meta">("ingreso");
  const [text, setText] = useState("");
  const [cobro, setCobro] = useState<Cobro | null>(null);
  const ingreso = parseAmount(text) || 0;
  const numero = paso === "ingreso" ? 1 : paso === "cobro" ? 2 : 3;

  return (
    <div>
      <div className="mb-4 flex items-center gap-3"><Cara size={54} gesto="contento" className="-ml-1" /><p className="text-sm text-[var(--muted)]"><strong className="block text-base text-[var(--text)]">¡Hola! Soy Pris, tu asistente.</strong>Tres preguntas y arrancamos.</p></div>
      <div className="mb-5 flex gap-1.5" role="img" aria-label={"Paso " + numero + " de 3"}>{[1, 2, 3].map((item) => <span key={item} className={"h-1.5 flex-1 rounded-full " + (item <= numero ? "bg-[var(--accent)]" : "bg-[var(--surface-2)]")} />)}</div>
      {paso === "ingreso" && (
        <form onSubmit={(event) => { event.preventDefault(); if (ingreso > 0) setPaso("cobro"); }} className="space-y-4">
          <div>
            <h1 className="text-lg font-semibold">¿Cuánto te entra por mes, más o menos?</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">Lo fijo: sueldo, alquileres, lo de siempre. Con un aproximado alcanza.</p>
          </div>
          <MontoInput autoFocus value={text} onChange={setText} label="Cuánto te entra por mes" />
          {ingreso >= 10000 && (
            <div className="rounded-2xl bg-[var(--surface-2)] p-4">
              <p className="text-sm font-semibold">Perfecto. Una buena forma de repartirlo:</p>
              <ul className="mt-3 space-y-3">{repartoDe(ingreso).map((item) => <li key={item.key} className="text-sm"><span className="mb-1 flex justify-between gap-3"><span>{item.percentage} % · {item.label}</span><strong className="shrink-0 tabular-nums">{money(item.amount)}</strong></span><span className="block h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><span className="crece-x block h-full rounded-full" style={{ width: item.percentage + "%", backgroundColor: item.color }} /></span></li>)}</ul>
            </div>
          )}
          <button type="submit" disabled={!(ingreso > 0)} className="h-12 w-full rounded-2xl bg-[var(--accent)] font-semibold text-[var(--accent-text)] disabled:opacity-50">Seguir</button>
          <button type="button" onClick={() => { setText(""); setPaso("cobro"); }} className="h-11 w-full text-sm font-semibold text-[var(--muted)]">Prefiero no decirlo</button>
        </form>
      )}
      {paso === "cobro" && <CobroForm userId={userId} current={null} ingreso={ingreso > 0 ? ingreso : null} onSaved={(value) => { setCobro(value); setPaso("meta"); }} />}
      {paso === "meta" && cobro && (
        <div className="space-y-4">
          <div>
            <h1 className="text-lg font-semibold">¿Tenés alguna meta?</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">Decime qué querés y para cuándo. Te digo cuánto separar por mes y te ayudo a cumplirlo.</p>
          </div>
          <MetaForm hoy={hoyEn(cobro)} ingreso={ingreso} boton="Aceptar el plan y empezar" onSave={async (meta) => { const ok = Boolean(await crearMeta(userId, meta)); if (ok) onDone(cobro); return ok; }} />
          <button type="button" onClick={() => onDone(cobro)} className="h-11 w-full text-sm font-semibold text-[var(--muted)]">Ahora no, lo hago después</button>
        </div>
      )}
    </div>
  );
}
