import { useCallback, useEffect, useMemo, useState } from "react";
import type { Cobro } from "../../../shared/cobro";
import { getDollarQuote } from "../../../shared/dollar";
import { todayISO } from "../../../shared/format";
import type { Movement } from "../../../shared/movimientos";
import { claveDeCuenta, corregirSaldo, cuentaFromRow, plataDe, type Cuenta, type CuentaRow, type MonedaDeCuenta } from "../../../shared/saldos";
import { toast } from "../components/Toast";
import { createStore } from "./store";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";

// El saldo de cada cuenta, lo apartado y dónde cobra (lo mismo que en la web, src/lib/cuentas.ts). Las cuentas están en shared/saldos.ts.
const store = createStore<{ cuentas: Cuenta[]; cobraEn: string | null; cargadas: boolean }>({ cuentas: [], cobraEn: null, cargadas: false });
const dolares = createStore<number | null>(null);
const ESPERA_MS = 4000; // Si la cotización tarda, se muestra lo que hay en pesos y los dólares se suman cuando llega.

// movements: todos los de la persona, ya ordenados (useMovements).
export function useCuentas(userId: string, movements: Movement[], cobro: Cobro | null) {
  const { cuentas, cobraEn, cargadas } = store.useValue(userId);
  const dolar = dolares.useValue("compra");
  const [sinEsperar, setSinEsperar] = useState(false);

  // Si la base todavía no tiene la migración 021, todo sigue como antes: sin saldos.
  const reload = useCallback(async () => {
    if (!supabase || !userId) return;
    const [saldos, ajustes] = await Promise.all([supabase.from("account_balances").select("*"), supabase.from("user_settings").select("pay_account").maybeSingle()]);
    store.set(userId, (current) => ({
      cuentas: saldos.error ? current.cuentas : ((saldos.data ?? []) as CuentaRow[]).map(cuentaFromRow),
      cobraEn: ajustes.error ? current.cobraEn : (ajustes.data?.pay_account as string | null | undefined) ?? null, cargadas: true,
    }));
  }, [userId]);
  const vuelta = useVuelta();
  useEffect(() => { reload(); }, [reload, vuelta]);

  const hayDolares = cuentas.some((cuenta) => cuenta.currency === "USD");
  useEffect(() => {
    if (!hayDolares) return;
    const reloj = setTimeout(() => setSinEsperar(true), ESPERA_MS);
    getDollarQuote().then((quote) => { if (quote) dolares.set("compra", () => quote.buy); else setSinEsperar(true); });
    return () => clearTimeout(reloj);
  }, [hayDolares]);

  const today = todayISO();
  const plata = useMemo(() => (cuentas.length > 0 ? plataDe(cuentas, movements, { today, cobro, dolar }) : null), [cuentas, movements, today, cobro, dolar]);

  // Poner un saldo por primera vez o corregirlo: la diferencia que no se puede explicar queda como «Sin identificar».
  // Lo separado para ahorrar no se guarda acá: es un movimiento aparte (cambioDeSeparado).
  const guardar = async ({ provider, currency }: { provider: string; currency: MonedaDeCuenta }, saldo: number) => {
    if (!supabase) return false;
    const anterior = cuentas.find((cuenta) => claveDeCuenta(cuenta) === claveDeCuenta({ provider, currency }));
    const { sinIdentificar, asignar } = anterior ? corregirSaldo(anterior, saldo, movements, todayISO()) : { sinIdentificar: 0, asignar: [] };
    const rate = currency === "USD" ? dolar ?? (await getDollarQuote())?.buy ?? null : null;
    if (currency === "USD" && sinIdentificar !== 0 && rate === null) { toast("No pude traer la cotización del dólar. Probá en un rato."); return false; }
    const { data, error } = await supabase.rpc("set_account_balance", { p_provider: provider, p_currency: currency, p_balance: saldo, p_reserved: anterior?.apartado ?? 0, p_assign: asignar, p_diff: sinIdentificar, p_rate: rate });
    if (error || !data) { toast("No se pudo guardar el saldo. Revisá tu conexión."); return false; }
    const guardada = cuentaFromRow(data as CuentaRow);
    store.set(userId, (current) => ({ ...current, cuentas: [...current.cuentas.filter((cuenta) => claveDeCuenta(cuenta) !== claveDeCuenta(guardada)), guardada] }));
    return true;
  };

  const quitar = async (cuenta: Cuenta) => {
    if (!supabase) return false;
    const { error } = await supabase.from("account_balances").delete().eq("user_id", userId).eq("provider", cuenta.provider).eq("currency", cuenta.currency);
    if (error) { toast("No se pudo quitar la cuenta. Revisá tu conexión."); return false; }
    store.set(userId, (current) => ({ ...current, cuentas: current.cuentas.filter((entry) => claveDeCuenta(entry) !== claveDeCuenta(cuenta)) }));
    return true;
  };

  return { cuentas, plata, dolar, cobraEn, listas: cargadas && (!hayDolares || dolar !== null || sinEsperar), reload, guardar, quitar, cobrarEn: (provider: string | null) => guardarDondeCobra(userId, provider) };
}

// Lo que se pase desde esa cuenta a otra propia es el sueldo. null: dejar de contarlo así.
export async function guardarDondeCobra(userId: string, provider: string | null) {
  if (!supabase) return false;
  const { error } = await supabase.from("user_settings").upsert({ user_id: userId, pay_account: provider, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) { toast("No se pudo guardar. Revisá tu conexión."); return false; }
  store.set(userId, (current) => ({ ...current, cobraEn: provider }));
  return true;
}
