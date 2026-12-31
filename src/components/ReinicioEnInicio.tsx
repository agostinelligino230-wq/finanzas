import { useState } from "react";
import { Link } from "react-router-dom";
import { decirQueNo, dijoQueNo } from "../lib/reinicio";
import { invitacion } from "../../shared/reinicio";

// Los primeros días del mes, a quien nunca dijo con cuánto arrancó (ofrecerReinicio). «Ahora no» lo guarda hasta el mes que viene.
export default function ReinicioEnInicio({ month, venia, children }: { month: string | null; venia: boolean; children: React.ReactNode }) {
  const [no, setNo] = useState(() => month !== null && dijoQueNo(month));
  if (month === null || no || dijoQueNo(month)) return children;
  const { titulo, detalle, boton } = invitacion(month, venia);
  return (
    <section aria-label={titulo} className="border-y border-[var(--border)] py-[18px]">
      <h2 className="text-lg font-semibold leading-6">{titulo}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{detalle}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Link to="/reinicio" className="toca flex min-h-12 items-center justify-center rounded-xl bg-[var(--primary-soft)] px-3 font-semibold text-[var(--primary-text)]">{boton}</Link>
        <button type="button" onClick={() => { decirQueNo(month); setNo(true); }} className="toca min-h-12 rounded-xl border border-[var(--border)] px-3 font-semibold">Ahora no</button>
      </div>
    </section>
  );
}
