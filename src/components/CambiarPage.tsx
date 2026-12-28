import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "./AuthGate";
import Comparador, { SelectorDeMoneda } from "./Comparador";
import { sheetField } from "./ui";
import { useCuentas } from "../lib/cuentas";
import { daysAgoISO, parseAmount } from "../lib/format";
import { useMovements } from "../lib/movements";
import { aExtranjera, monedaDe } from "../../shared/monedas";
import { cuentasParaSeparar, montoParaEditar } from "../../shared/saldos";

// Cobraste en otra moneda: dónde te dan más pesos. Se puede llegar con la moneda y el monto puestos (/cambiar?moneda=EUR&monto=200).
export default function CambiarPage() {
  const { user, cobro } = useAuth();
  const { all } = useMovements(user.id);
  const { cuentas } = useCuentas(user.id, all, cobro);
  const [datos, setDatos] = useSearchParams();
  const moneda = aExtranjera(datos.get("moneda"));
  const [monto, setMonto] = useState(() => montoParaEditar(Number(datos.get("monto")) || 0));
  const usa = useMemo(() => cuentasParaSeparar(all, cuentas, daysAgoISO(60)), [all, cuentas]);
  return (
    <div className="mx-auto max-w-[540px] px-1 pb-4 sm:px-0">
      <p className="text-[var(--muted)]">Poné cuánto cobraste y te digo en qué billetera, banco o plataforma te dan más pesos.</p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <span className="relative block"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-[var(--muted)]">{monedaDe(moneda)!.simbolo}</span><input value={monto} onChange={(event) => setMonto(event.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" placeholder="0" aria-label={"Cuánto cobraste, en " + monedaDe(moneda)!.plural} className={sheetField + " !pl-[68px] text-lg font-semibold tabular-nums"} /></span>
        <SelectorDeMoneda value={moneda} onChange={(value) => setDatos({ moneda: value }, { replace: true })} className="h-12 w-full !rounded-2xl" />
      </div>
      <div className="mt-5"><Comparador key={moneda} moneda={moneda} monto={parseAmount(monto) || 0} usa={usa} /></div>
    </div>
  );
}
