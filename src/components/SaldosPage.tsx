import { useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import { Card, ErrorBox, Hero, Numero, Sheet, Tabs, sheetField as field, sheetLabel as label } from "./ui";
import SepararSheet, { LogoDeCuenta as Logo } from "./SepararSheet";
import { useCuentas } from "../lib/cuentas";
import { cambioSugerido } from "../../shared/cambio";
import { nombreDeMes } from "../../shared/reinicio";
import { daysAgoISO, money, parseAmount, todayISO } from "../lib/format";
import { useMovements, type Movement } from "../lib/movements";
import { PROVIDERS } from "../lib/providers";
import { cambioDelIngreso, cambioDeSeparado, claveDeCuenta, cuentasQueFaltan, detalleDeSaldos, EFECTIVO, leerSaldo, montoEn, montoParaEditar, nombreDeCuenta, saldoDe, separadoEn, separados, textoDeDiferencia, type Cuenta, type MonedaDeCuenta } from "../../shared/saldos";

type Elegida = { provider: string; currency: MonedaDeCuenta };
const VENTANA = 60; // Se ofrecen primero las cuentas que mandaron algún movimiento en estos días.

// Cuánto hay separado para ahorrar en una cuenta: lo de antes de que quedara anotado como movimiento y lo nuevo.
const separadoDe = (cuenta: Cuenta | null, elegida: Elegida, movements: Movement[]) => Math.max(0, (cuenta?.apartado ?? 0) + separadoEn(elegida.provider, elegida.currency, movements));

// Cuánto hay en cada cuenta. Se pone una vez y se mueve solo con cada aviso; si no coincide, se corrige acá.
export default function SaldosPage() {
  const { user, cobro } = useAuth();
  const { all, loaded, error: loadError, reload, add } = useMovements(user.id);
  const saldos = useCuentas(user.id, all, cobro);
  const [editando, setEditando] = useState<Elegida | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [separando, setSeparando] = useState<"separar" | "volver" | null>(null);
  const { cuentas, plata, dolar, cobraEn } = saldos;
  const faltan = cuentasQueFaltan(cuentas, all, daysAgoISO(VENTANA));
  const listo = loaded && saldos.listas;
  const guardados = separados(all);
  const elegir = (provider: string) => { setEligiendo(false); setEditando({ provider, currency: "ARS" }); };

  return (
    <div className="aparecen mx-auto max-w-3xl space-y-3">
      <ErrorBox message={loadError || saldos.error} />
      <Hero>
        {plata ? (
          <>
            <p className="text-sm opacity-80">{plata.real ? "Te queda para gastar" : "Separado para ahorrar"}</p>
            <p className="mt-1 text-4xl font-bold tracking-tight">{listo ? <Numero value={plata.real ? plata.libre : plata.apartado} /> : "…"}</p>
            {listo && <p className="mt-2 text-sm opacity-80">{detalleDeSaldos(plata)}</p>}
          </>
        ) : (
          <>
            <p className="text-2xl font-bold">¿Cuánto tenés hoy?</p>
            <p className="mt-2 text-sm opacity-80">Poné el saldo de cada cuenta una sola vez. Desde ahí se actualiza solo con cada aviso, y lo que te queda coincide con lo que ves en tu banco.</p>
          </>
        )}
      </Hero>

      {plata && (
        <Card className="!py-1">
          <ul className="divide-y divide-[var(--border)]">
            {plata.cuentas.map(({ cuenta, saldo, apartado, pesos }) => (
              <li key={claveDeCuenta(cuenta)}>
                <button type="button" onClick={() => setEditando(cuenta)} aria-label={"Corregir el saldo de " + nombreDeCuenta(cuenta.provider)} className="flex min-h-[68px] w-full items-center gap-3 py-2 text-left">
                  <Logo id={cuenta.provider} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nombreDeCuenta(cuenta.provider)}</span>{apartado > 0 && <span className="block text-sm text-[var(--muted)]">Separaste {montoEn(apartado, cuenta.currency)}</span>}</span>
                  <span className="shrink-0 text-right"><span className="block font-semibold tabular-nums">{listo ? montoEn(saldo, cuenta.currency) : "…"}</span>{cuenta.currency === "USD" && <span className="block text-sm tabular-nums text-[var(--muted)]">{pesos !== null ? "≈ " + money(pesos) : "sin cotización"}</span>}</span>
                  <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1"><span className="block font-semibold">Ahorrado</span><span className="block text-sm text-[var(--muted)]">{guardados.length > 0 ? "No figura como plata para gastar." : "Lo que separás no figura como plata para gastar."}</span></span>
          <button type="button" onClick={() => setSeparando("separar")} className="toca flex min-h-11 shrink-0 items-center rounded-xl bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]">Separar</button>
        </div>
        {guardados.length > 0 && (
          <ul className="mt-2 divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {guardados.map((entry) => <li key={entry.provider + entry.currency}><button type="button" onClick={() => setSeparando("volver")} aria-label={"Volver a usar lo separado en " + nombreDeCuenta(entry.provider)} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left"><Logo id={entry.provider} size={36} /><span className="min-w-0 flex-1 truncate font-medium">{nombreDeCuenta(entry.provider)}</span><span className="shrink-0 font-semibold tabular-nums">{montoEn(entry.monto, entry.currency)}</span><ChevronRight size={18} className="shrink-0 text-[var(--muted)]" /></button></li>)}
          </ul>
        )}
      </Card>

      {faltan.length > 0 && (
        <Card>
          <p className="font-semibold">{plata ? "También mandan avisos" : "Empezá por estas"}</p>
          <ul className="mt-1 divide-y divide-[var(--border)]">
            {faltan.map((entry) => (
              <li key={claveDeCuenta(entry)}>
                <button type="button" onClick={() => setEditando(entry)} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
                  <Logo id={entry.provider} />
                  <span className="min-w-0 flex-1 truncate font-medium">{nombreDeCuenta(entry.provider)}{entry.currency === "USD" && " (US$)"}</span>
                  <span className="flex h-9 shrink-0 items-center rounded-lg bg-[var(--primary-soft)] px-3 text-sm font-semibold text-[var(--primary-text)]">Poner saldo</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <button type="button" onClick={() => setEligiendo(true)} className="toca flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] font-semibold"><Plus size={18} />{plata || faltan.length > 0 ? "Agregar otra cuenta o efectivo" : "Agregar una cuenta"}</button>

      {cobraEn && (
        <Card className="flex items-center gap-3">
          <Logo id={cobraEn} />
          <span className="min-w-0 flex-1"><span className="block font-semibold">Cobrás en {nombreDeCuenta(cobraEn)}</span><span className="block text-sm text-[var(--muted)]">Lo que pasás desde ahí a otra cuenta tuya cuenta como ingreso.</span></span>
          <button type="button" onClick={() => saldos.cobrarEn(null)} className="toca h-10 shrink-0 rounded-xl border border-[var(--border)] px-3 text-sm font-semibold">Quitar</button>
        </Card>
      )}

      <Card className="flex items-center gap-3">
        <span className="min-w-0 flex-1"><span className="block font-semibold">{cobro.reinicio ? "Contás desde " + nombreDeMes(cobro.reinicio.month) : "Empezar de cero"}</span><span className="block text-sm text-[var(--muted)]">{cobro.reinicio ? "Lo de antes queda para mirar, pero no suma." : "Decís cuánto te sobró y cuánto tenés ahorrado, y los números arrancan de ahí."}</span></span>
        <Link to="/reinicio" className="toca flex h-10 shrink-0 items-center rounded-xl border border-[var(--border)] px-3 text-sm font-semibold">{cobro.reinicio ? "Cambiar" : "Empezar"}</Link>
      </Card>

      {separando && <SepararSheet movements={all} cuentas={cuentas} volver={separando === "volver"} onSave={add} onClose={() => setSeparando(null)} />}
      {eligiendo && <Elegir onElegir={elegir} onClose={() => setEligiendo(false)} />}
      {editando && <Editar key={claveDeCuenta(editando)} elegida={editando} cuentas={cuentas} movements={all} dolar={dolar}
        onGuardar={async (cuenta, saldo, apartado) => {
          const previa = cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta(cuenta)) ?? null;
          const rate = cuenta.currency === "USD" ? cambioDelIngreso(all, "USD", cuenta.provider) ?? cambioDelIngreso(all, "USD") ?? dolar ?? (await cambioSugerido("USD"))?.compra ?? null : null;
          const separado = cambioDeSeparado(cuenta, separadoDe(previa, cuenta, all), apartado, rate, todayISO());
          if (separado && cuenta.currency === "USD" && rate === null) return false;
          const ok = (await saldos.guardar(cuenta, saldo)) && (!separado || (await add(separado)));
          if (ok) reload();
          return ok;
        }} onQuitar={saldos.quitar} onClose={() => setEditando(null)} />}
    </div>
  );
}

function Elegir({ onElegir, onClose }: { onElegir: (provider: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();
  const lista = [{ id: EFECTIVO, name: "Efectivo" }, ...PROVIDERS.filter((provider) => provider.kind === "billetera" || provider.kind === "banco")].filter((entry) => !text || entry.name.toLowerCase().includes(text));
  return (
    <Sheet title="¿Qué cuenta sumás?" onClose={onClose}>
      <label className="flex h-12 items-center gap-2 rounded-2xl bg-[var(--surface-2)] px-4"><Search size={18} className="text-[var(--muted)]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar" aria-label="Buscar una cuenta" className="w-full bg-transparent text-base outline-none" /></label>
      <ul className="mt-2 divide-y divide-[var(--border)]">
        {lista.map((entry) => <li key={entry.id}><button type="button" onClick={() => onElegir(entry.id)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left font-medium"><Logo id={entry.id} size={36} />{entry.name}</button></li>)}
      </ul>
      {lista.length === 0 && <p className="mt-4 text-sm text-[var(--muted)]">No la encontré. Podés sumar lo que tengas ahí como Efectivo.</p>}
    </Sheet>
  );
}

function Editar({ elegida, cuentas, movements, dolar, onGuardar, onQuitar, onClose }: { elegida: Elegida; cuentas: Cuenta[]; movements: Movement[]; dolar: number | null; onGuardar: (cuenta: Elegida, saldo: number, apartado: number) => Promise<boolean>; onQuitar: (cuenta: Cuenta) => Promise<boolean>; onClose: () => void }) {
  const [currency, setCurrency] = useState<MonedaDeCuenta>(elegida.currency);
  const cuenta = cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta({ provider: elegida.provider, currency })) ?? null;
  const eraDeAntes = cuentas.some((entry) => claveDeCuenta(entry) === claveDeCuenta(elegida));
  const today = todayISO();
  const actual = (entry: Cuenta | null) => (entry ? montoParaEditar(saldoDe(entry, movements, today)) || "0" : "");
  const [saldo, setSaldo] = useState(actual(cuenta));
  const [apartado, setApartado] = useState(montoParaEditar(separadoDe(cuenta, { provider: elegida.provider, currency }, movements)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cambiarMoneda = (value: MonedaDeCuenta) => {
    const otra = cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta({ provider: elegida.provider, currency: value })) ?? null;
    setCurrency(value); setSaldo(actual(otra)); setApartado(montoParaEditar(separadoDe(otra, { provider: elegida.provider, currency: value }, movements))); setError("");
  };

  const { hay, aparta, error: falta } = leerSaldo(saldo, apartado, parseAmount);
  const diferencia = textoDeDiferencia(cuenta, hay, movements, today);
  const guardar = async () => {
    if (falta) { setError(falta); return; }
    setBusy(true);
    const ok = await onGuardar({ provider: elegida.provider, currency }, hay, aparta);
    setBusy(false);
    if (ok) onClose(); else setError("No se pudo guardar. Probá de nuevo.");
  };
  const monto = (value: string, onChange: (value: string) => void, titulo: string, autoFocus = false) => (
    <label className="mt-4 block"><span className={label}>{titulo}</span>
      <span className="relative block"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-semibold text-[var(--muted)]">{currency === "USD" ? "US$" : "$"}</span><input autoFocus={autoFocus} value={value} onChange={(event) => { onChange(event.target.value.replace(/[^\d.,]/g, "")); setError(""); }} inputMode="decimal" placeholder="0" className={field + " text-lg font-semibold tabular-nums " + (currency === "USD" ? "!pl-16" : "!pl-9")} /></span>
    </label>
  );

  return (
    <Sheet title={nombreDeCuenta(elegida.provider)} onClose={onClose}>
      {!eraDeAntes && <Tabs suave value={currency} onChange={cambiarMoneda} options={[{ value: "ARS", label: "Pesos" }, { value: "USD", label: "Dólares" }]} />}
      {monto(saldo, setSaldo, "Cuánto hay ahora", !cuenta)}
      {diferencia && <p className="mt-2 text-sm text-[var(--muted)]">{diferencia}</p>}
      {monto(apartado, setApartado, "Cuánto de eso es ahorro (opcional)")}
      <p className="mt-2 text-sm text-[var(--muted)]">Sigue en tu cuenta, pero no figura como plata para gastar.{currency === "USD" && dolar !== null && aparta > 0 && " Son unos " + money(aparta * dolar) + " de hoy."}</p>
      {error && <p role="alert" className="mt-4 text-sm text-[var(--expense)]">{error}</p>}
      <button type="button" disabled={busy} onClick={guardar} className="toca mt-5 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-text)] disabled:opacity-60">{busy ? "Guardando…" : "Guardar"}</button>
      {cuenta && <button type="button" disabled={busy} onClick={async () => { if (window.confirm("¿Quitar el saldo de " + nombreDeCuenta(cuenta.provider) + "? Tus movimientos quedan.")) { setBusy(true); const ok = await onQuitar(cuenta); setBusy(false); if (ok) onClose(); else setError("No se pudo quitar. Probá de nuevo."); } }} className="mt-2 min-h-11 w-full text-sm font-semibold text-[var(--muted)]">Quitar esta cuenta</button>}
    </Sheet>
  );
}
