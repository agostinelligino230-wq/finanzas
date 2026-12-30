import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./AuthGate";
import CobroForm from "./CobroForm";
import { SelectorDeMoneda } from "./Comparador";
import { LogoDeCuenta } from "./SepararSheet";
import { ErrorBox, MontoInput, sheetField } from "./ui";
import { useCuentas } from "../lib/cuentas";
import { daysAgoISO, parseAmount } from "../lib/format";
import { useMovements, type Currency, type Movement } from "../lib/movements";
import { PROVIDERS } from "../lib/providers";
import { guardarReinicio } from "../lib/reinicio";
import { cambioSugerido } from "../../shared/cambio";
import { currentCycle, type Cobro, type Reinicio } from "../../shared/cobro";
import { monedaDe } from "../../shared/monedas";
import { ahorroDeHoy, ajustarAhorro, corregirSobrante, detalleDelSobrante, empezarEn, LO_DE_ANTES, nombreDeMes, preguntaDelSobrante, sobranteDe, veniaDeAntes, type LineaDeAhorro } from "../../shared/reinicio";
import { cuentasParaSeparar, EFECTIVO, monedaDeCobro, montoParaEditar, nombreDeCuenta, type Cuenta } from "../../shared/saldos";

const NO_SE_PUDO = "No se pudo guardar. Probá de nuevo.";
const principal = "toca h-12 w-full rounded-2xl bg-[var(--accent)] font-semibold text-[var(--accent-text)] disabled:opacity-60";
const segundo = "toca h-11 w-full text-sm font-semibold text-[var(--muted)]";

// Empezar el mes de cero: qué día se cobra, cuánto había sobrado y cuánto hay ahorrado (shared/reinicio.ts).
// Con ?corregir=1, solo cuánto había sobrado.
export default function ReinicioPage() {
  const { user, cobro, setCobro } = useAuth();
  const { all, movements, loaded, error, add } = useMovements(user.id);
  const { cuentas, plata, listas } = useCuentas(user.id, all, cobro);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [elegido, setPaso] = useState<"dia" | "sobro" | "ahorro" | null>(null);
  const [sobro, setSobro] = useState<number | null>(null);
  if (!loaded || !listas) return <div className="mx-auto max-w-md"><ErrorBox message={error} />{!error && <p className="text-[var(--muted)]">Cargando…</p>}</div>;

  const month = currentCycle(cobro);
  const conSaldos = Boolean(plata?.real); // Lo que sobró ya está en los saldos: no se pregunta.
  const guardar = async (reinicio: Reinicio | null) => {
    if (!(await guardarReinicio(user.id, reinicio))) return false;
    setCobro({ ...cobro, reinicio });
    navigate("/", { replace: true });
    return true;
  };
  const previsto = sobranteDe(month, all, cobro);

  if (params.get("corregir") && cobro.reinicio) {
    const { reinicio } = cobro;
    return <div className="aparecen mx-auto max-w-md"><Sobrante month={month} cobro={cobro} inicial={previsto} boton="Guardar" onSeguir={(monto) => guardar(corregirSobrante(reinicio, month, monto))} /></div>;
  }

  // Quien recién empieza acaba de decir qué día cobra.
  const venia = veniaDeAntes(movements, month, cobro);
  const pasos = (["dia", "sobro", "ahorro"] as const).filter((cada) => (cada === "dia" ? venia : cada === "sobro" ? !conSaldos : true));
  const paso = elegido ?? pasos[0];
  const volver = () => { const antes = pasos[pasos.findIndex((cada) => cada === paso) - 1]; if (antes) setPaso(antes); else navigate("/"); };
  const numero = pasos.findIndex((cada) => cada === paso) + 1;
  return (
    <div className="aparecen mx-auto max-w-md">
      <div className="mb-5 flex gap-1.5" role="img" aria-label={"Paso " + numero + " de " + pasos.length}>{pasos.map((cada, index) => <span key={cada} className={"h-1.5 flex-1 rounded-full " + (index < numero ? "bg-[var(--accent)]" : "bg-[var(--surface-2)]")} />)}</div>
      {paso === "dia" && (
        <>
          <CobroForm userId={user.id} current={cobro} boton="Seguir" onSaved={(value) => { setCobro(value); setPaso(conSaldos ? "ahorro" : "sobro"); }} />
          <p className="mt-4 text-sm text-[var(--muted)]">{LO_DE_ANTES}</p>
          {cobro.reinicio && <VolverAContar desde={cobro.reinicio.month} onVolver={() => guardar(null)} />}
        </>
      )}
      {paso === "sobro" && <Sobrante month={month} cobro={cobro} inicial={sobro ?? previsto} boton="Seguir" onSeguir={async (monto) => { setSobro(monto); setPaso("ahorro"); return true; }} onVolver={volver} />}
      {paso === "ahorro" && <Ahorrado movements={all} cuentas={cuentas} month={month} onVolver={volver} onGuardar={async (lineas) => {
        const cambio: Partial<Record<Currency, number>> = {};
        for (const { currency } of lineas) if (currency !== "ARS" && cambio[currency] === undefined) { const hoy = await cambioSugerido(currency); if (hoy) cambio[currency] = hoy.compra; }
        const { nuevos, falta } = ajustarAhorro(lineas, all, cuentas, month, cobro, cambio);
        if (falta) return "No pude traer la cotización. Probá en un rato.";
        for (const nuevo of nuevos) if (!(await add(nuevo))) return NO_SE_PUDO;
        return (await guardar(empezarEn(month, conSaldos ? 0 : sobro ?? 0))) ? "" : NO_SE_PUDO;
      }} />}
    </div>
  );
}

function Sobrante({ month, cobro, inicial, boton, onSeguir, onVolver }: { month: string; cobro: Cobro; inicial: number; boton: string; onSeguir: (monto: number) => Promise<boolean>; onVolver?: () => void }) {
  const [text, setText] = useState(inicial > 0 ? Math.round(inicial).toLocaleString("es-AR") : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const monto = parseAmount(text) || 0;
  const seguir = async (value: number) => {
    setBusy(true);
    const ok = await onSeguir(value);
    setBusy(false);
    setError(ok ? "" : NO_SE_PUDO);
  };
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (monto > 0) seguir(monto); }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{preguntaDelSobrante(month)}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{detalleDelSobrante(month, cobro)}</p>
      </div>
      <MontoInput autoFocus value={text} onChange={setText} label="Cuánto te había sobrado" />
      {error && <p role="alert" className="text-sm text-[var(--expense)]">{error}</p>}
      <button type="submit" disabled={busy || !(monto > 0)} className={principal}>{busy ? "Guardando…" : boton}</button>
      <button type="button" disabled={busy} onClick={() => { setText(""); seguir(0); }} className={segundo}>No me sobró nada</button>
      {onVolver && <button type="button" onClick={onVolver} className={segundo + " !mt-0"}>Volver</button>}
    </form>
  );
}

type Linea = Omit<LineaDeAhorro, "monto"> & { id: number; texto: string };

// Una línea por cuenta y moneda. Las que la app ya conoce vienen escritas.
function Ahorrado({ movements, cuentas, month, onGuardar, onVolver }: { movements: Movement[]; cuentas: Cuenta[]; month: string; onGuardar: (lineas: LineaDeAhorro[]) => Promise<string>; onVolver: () => void }) {
  const conocidas = cuentasParaSeparar(movements, cuentas, daysAgoISO(60));
  const proxima = useRef(0);
  // Cada renglón nuevo propone una cuenta que todavía no esté, con su moneda.
  const vacia = (puestas: Linea[] = []): Linea => {
    const provider = conocidas.find((id) => !puestas.some((linea) => linea.provider === id)) ?? EFECTIVO;
    return { id: proxima.current++, provider, currency: monedaDeCobro(movements, provider), texto: "" };
  };
  // Mientras no haya escrito el monto, la moneda acompaña a la cuenta.
  const enOtraCuenta = (linea: Linea, provider: string) => cambiar(linea.id, linea.texto ? { provider } : { provider, currency: monedaDeCobro(movements, provider) });
  const [lineas, setLineas] = useState<Linea[]>(() => {
    const hay = ahorroDeHoy(movements, cuentas).map(({ provider, currency, monto }): Linea => ({ id: proxima.current++, provider, currency, texto: montoParaEditar(monto) }));
    return hay.length > 0 ? hay : [vacia()];
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (id: number, cambio: Partial<Linea>) => { setLineas((current) => current.map((linea) => (linea.id === id ? { ...linea, ...cambio } : linea))); setError(""); };
  const otras = PROVIDERS.filter((entry) => (entry.kind === "billetera" || entry.kind === "banco") && !conocidas.includes(entry.id)).map((entry) => entry.id);

  const guardar = async () => {
    const leidas = lineas.map(({ provider, currency, texto }) => ({ provider, currency, monto: texto.trim() === "" ? 0 : parseAmount(texto) }));
    if (leidas.some(({ monto }) => !Number.isFinite(monto))) { setError("Revisá los montos."); return; }
    setBusy(true);
    const problema = await onGuardar(leidas);
    setBusy(false);
    setError(problema);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">¿Cuánto tenés ahorrado?</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Va aparte: no figura en lo que te queda para gastar. Si no tenés, dejalo vacío.</p>
      </div>
      <ul className="space-y-3">
        {lineas.map((linea) => (
          <li key={linea.id} className="space-y-2.5 rounded-2xl border border-[var(--border)] p-3">
            <div className="grid grid-cols-2 gap-2.5">
              <span className="relative block"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-[var(--muted)]">{linea.currency === "ARS" ? "$" : monedaDe(linea.currency)?.simbolo}</span><input value={linea.texto} onChange={(event) => cambiar(linea.id, { texto: event.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" placeholder="0" aria-label="Cuánto tenés ahorrado" className={sheetField + " text-lg font-semibold tabular-nums " + (linea.currency === "ARS" ? "pl-9" : "pl-14")} /></span>
              <SelectorDeMoneda conPesos pesos="Pesos ($)" value={linea.currency} onChange={(currency: Currency) => cambiar(linea.id, { currency })} className="h-12 w-full !rounded-2xl" />
            </div>
            <div className="flex items-center gap-2.5">
              <LogoDeCuenta id={linea.provider} size={40} />
              <select value={linea.provider} onChange={(event) => enOtraCuenta(linea, event.target.value)} aria-label="Dónde está" className={sheetField + " min-w-0 flex-1 font-semibold"}>
                {[...new Set([linea.provider, ...conocidas, ...otras, EFECTIVO])].map((id) => <option key={id} value={id}>{nombreDeCuenta(id)}</option>)}
              </select>
              {lineas.length > 1 && <button type="button" onClick={() => setLineas((current) => current.filter((cada) => cada.id !== linea.id))} aria-label={"Quitar el ahorro de " + nombreDeCuenta(linea.provider)} className="toca -mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)]"><X size={18} /></button>}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setLineas((current) => [...current, vacia(current)])} className="toca flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--primary-text)]"><Plus size={18} />Agregar otro</button>
      {error && <p role="alert" className="text-sm text-[var(--expense)]">{error}</p>}
      <button type="button" disabled={busy} onClick={guardar} className={principal}>{busy ? "Guardando…" : "Empezar " + nombreDeMes(month) + " de cero"}</button>
      <button type="button" disabled={busy} onClick={onVolver} className={segundo + " !mt-1"}>Volver</button>
    </div>
  );
}

function VolverAContar({ desde, onVolver }: { desde: string; onVolver: () => Promise<boolean> }) {
  const [fallo, setFallo] = useState(false);
  return (
    <>
      <button type="button" onClick={async () => { if (window.confirm("¿Volver a contar los meses de antes de " + nombreDeMes(desde) + "?")) setFallo(!(await onVolver())); }} className={segundo + " mt-3"}>Volver a contar los meses de antes</button>
      {fallo && <p role="alert" className="text-sm text-[var(--expense)]">{NO_SE_PUDO}</p>}
    </>
  );
}
