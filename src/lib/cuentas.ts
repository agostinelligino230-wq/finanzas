import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { readCache, writeCache } from "./cache";
import { todayISO } from "./format";
import type { Cobro } from "../../shared/cobro";
import { getDollarQuote } from "../../shared/dollar";
import type { Movement } from "../../shared/movimientos";
import { claveDeCuenta, corregirSaldo, cuentaFromRow, plataDe, type Cuenta, type CuentaRow, type MonedaDeCuenta } from "../../shared/saldos";
import { useVuelta } from "./vuelta";

export async function guardarDondeCobra(userId: string, provider: string | null) {
  if (!supabase) return false;
  const { error } = await supabase.from("user_settings").upsert({ user_id: userId, pay_account: provider, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return false;
  writeCache("pay_account", userId, provider);
  return true;
}

const ESPERA_MS = 4000; // Si la cotización tarda, se muestra lo que hay en pesos y los dólares se suman cuando llega.

// El saldo de cada cuenta, lo apartado y dónde cobra. Las cuentas están en shared/saldos.ts.
// movements: todos los de la persona, ya ordenados (useMovements).
export function useCuentas(userId: string, movements: Movement[], cobro: Cobro | null) {
  const [cuentas, setCuentas] = useState<Cuenta[]>(() => readCache<Cuenta[]>("cuentas", userId) ?? []);
  const [cobraEn, setCobraEn] = useState<string | null>(() => readCache<string | null>("pay_account", userId) ?? null);
  const [dolar, setDolar] = useState<number | null>(() => readCache<number>("dolar_compra", "todos") ?? null);
  const [cargadas, setCargadas] = useState(() => readCache<Cuenta[]>("cuentas", userId) !== undefined);
  const [sinEsperar, setSinEsperar] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (cargadas) writeCache("cuentas", userId, cuentas); }, [cargadas, cuentas, userId]);
  useEffect(() => { writeCache("pay_account", userId, cobraEn); }, [cobraEn, userId]);

  // Si la base todavía no tiene la migración 021, todo sigue como antes: sin saldos.
  const vuelta = useVuelta();
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from("account_balances").select("*").then(({ data, error: loadError }) => {
      if (!active) return;
      if (!loadError) setCuentas(((data ?? []) as CuentaRow[]).map(cuentaFromRow));
      setCargadas(true);
    });
    supabase.from("user_settings").select("pay_account").maybeSingle().then(({ data, error: loadError }) => { if (active && !loadError) setCobraEn((data?.pay_account as string | null | undefined) ?? null); });
    return () => { active = false; };
  }, [userId, vuelta]);

  const hayDolares = cuentas.some((cuenta) => cuenta.currency === "USD");
  useEffect(() => {
    if (!hayDolares) return;
    let active = true;
    const reloj = setTimeout(() => setSinEsperar(true), ESPERA_MS);
    getDollarQuote().then((quote) => {
      if (!active) return;
      if (quote) { writeCache("dolar_compra", "todos", quote.buy); setDolar(quote.buy); } else setSinEsperar(true);
    });
    return () => { active = false; clearTimeout(reloj); };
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
    if (currency === "USD" && sinIdentificar !== 0 && rate === null) { setError("No pude traer la cotización del dólar. Probá en un rato."); return false; }
    const { data, error: saveError } = await supabase.rpc("set_account_balance", { p_provider: provider, p_currency: currency, p_balance: saldo, p_reserved: anterior?.apartado ?? 0, p_assign: asignar, p_diff: sinIdentificar, p_rate: rate });
    if (saveError || !data) { setError("No se pudo guardar el saldo. Probá de nuevo."); return false; }
    const guardada = cuentaFromRow(data as CuentaRow);
    setError("");
    setCuentas((current) => [...current.filter((cuenta) => claveDeCuenta(cuenta) !== claveDeCuenta(guardada)), guardada]);
    return true;
  };

  const quitar = async (cuenta: Cuenta) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("account_balances").delete().eq("user_id", userId).eq("provider", cuenta.provider).eq("currency", cuenta.currency);
    if (saveError) { setError("No se pudo quitar la cuenta. Probá de nuevo."); return false; }
    setError("");
    setCuentas((current) => current.filter((entry) => claveDeCuenta(entry) !== claveDeCuenta(cuenta)));
    return true;
  };

  // Lo que se pase desde esa cuenta a otra propia es el sueldo. null: dejar de contarlo así.
  const cobrarEn = async (provider: string | null) => {
    if (!(await guardarDondeCobra(userId, provider))) { setError("No se pudo guardar. Probá de nuevo."); return false; }
    setError("");
    setCobraEn(provider);
    return true;
  };

  return { cuentas, plata, dolar, cobraEn, listas: cargadas && (!hayDolares || dolar !== null || sinEsperar), error, guardar, quitar, cobrarEn };
}
