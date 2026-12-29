import { useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { daysAgoISO, money, parseAmount, todayISO } from "../../../shared/format";
import { aMoneda, cambioEnPesos, monedaDe, montoEn, type Currency } from "../../../shared/monedas";
import type { Movement, NewMovement } from "../../../shared/movimientos";
import { PROVIDERS } from "../../../shared/providers";
import { cambioDelIngreso, cuentasParaSeparar, EFECTIVO, montoParaEditar, nombreDeCuenta, separados, separarPara, type Cuenta, type Separado } from "../../../shared/saldos";
import { useAuth } from "../lib/auth";
import { useCambioSugerido } from "../lib/cambio";
import { useMiCobro } from "../lib/cobro";
import { useCuentas } from "../lib/cuentas";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { SelectorDeMoneda } from "../components/Comparador";
import { LogoDeCuenta } from "../components/LogoDeCuenta";
import { Text } from "../components/Texto";
import { toast } from "../components/Toast";
import { SheetPending, SheetScreen, close } from "../components/fixedUi";
import { Button, ErrorBox, Field, Segmented, T, styles } from "../components/ui";

const CERCA = 5; // Cuántas cuentas se ofrecen sin abrir la lista.
type Guardar = (input: NewMovement) => Promise<boolean>;

export default function SepararScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Ahorro userId={session.user.id} />;
}

// Separar plata para ahorrar, o volver a usarla. Sigue en la misma cuenta: lo único que cambia es que no figura en lo que queda (shared/saldos.ts).
// cuenta y moneda: las del ingreso del que se separa, si se llegó desde su detalle.
function Ahorro({ userId }: { userId: string }) {
  const { volver } = useLocalSearchParams<{ volver?: string }>();
  const { all, loaded, add } = useMovements(userId);
  const { cuentas, listas } = useCuentas(userId, all, useMiCobro(userId));
  const [modo, setModo] = useState<"separar" | "volver">(volver ? "volver" : "separar");
  if (!loaded || !listas) return <SheetPending title="Separar para ahorrar" loaded={false} missing="" />;
  const hay = separados(all);
  const actual = hay.length > 0 ? modo : "separar";
  const guardar = (hecho: string): Guardar => async (input) => { const ok = await add(input); if (ok) { toast(hecho, { ok: true }); close(); } return ok; };
  return (
    <SheetScreen title={actual === "separar" ? "Separar para ahorrar" : "Volver a usar"}>
      {hay.length > 0 ? <Segmented value={actual} onChange={setModo} options={[{ value: "separar", label: "Separar" }, { value: "volver", label: "Volver a usar" }]} /> : null}
      {actual === "separar" ? <Separar movements={all} cuentas={cuentas} onSave={guardar("Listo: ya no figura en lo que te queda.")} /> : <Volver hay={hay} onSave={guardar("Listo: volvió a lo que te queda.")} />}
    </SheetScreen>
  );
}

const enCampo = (currency: Currency) => (monedaDe(currency)?.simbolo ?? "$") + " 0";
const soloNumeros = (text: string) => text.replace(/[^\d.,]/g, "");

function Separar({ movements, cuentas, onSave }: { movements: Movement[]; cuentas: Cuenta[]; onSave: Guardar }) {
  const colors = useColors();
  const desde = useLocalSearchParams<{ cuenta?: string; moneda?: string }>();
  const conocidas = cuentasParaSeparar(movements, cuentas, daysAgoISO(60));
  const [provider, setProvider] = useState(desde.cuenta || conocidas[0]);
  // La moneda en la que cobra en esa cuenta.
  const suya = (id: string): Currency => movements.filter((item) => item.type === "ingreso" && item.source === id).sort((a, b) => b.date.localeCompare(a.date))[0]?.currency ?? "ARS";
  const [currency, setCurrency] = useState<Currency>(desde.moneda ? aMoneda(desde.moneda) : suya(provider));
  const [monto, setMonto] = useState("");
  const [todas, setTodas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { cambio, listo } = useCambioSugerido(currency);
  const delIngreso = currency === "ARS" ? null : cambioDelIngreso(movements, currency, provider) ?? cambioDelIngreso(movements, currency);
  const rate = currency === "ARS" ? null : delIngreso ?? cambio?.compra ?? null;
  const value = parseAmount(monto);
  const cerca = [...new Set([provider, ...conocidas.filter((id) => id !== EFECTIVO).slice(0, CERCA - 1), EFECTIVO])];
  const otras = PROVIDERS.filter((entry) => (entry.kind === "billetera" || entry.kind === "banco") && !cerca.includes(entry.id)).map((entry) => entry.id);
  const elegir = (id: string) => { setProvider(id); setTodas(false); if (!monto) setCurrency(suya(id)); };

  const guardar = async () => {
    if (!(value > 0)) { setError("Escribí cuánto separás."); return; }
    if (currency !== "ARS" && rate === null) { setError(listo ? "No pude traer la cotización. Probá en un rato." : "Esperá un segundo: estoy buscando la cotización."); return; }
    setBusy(true);
    if (!(await onSave(separarPara({ provider, currency, monto: value, rate, date: todayISO() })))) { setBusy(false); setError("No se pudo guardar. Probá de nuevo."); }
  };

  return (
    <>
      <T style={{ fontSize: 16, lineHeight: 24 }} color={colors.muted}>La plata sigue en tu cuenta, pero no figura en lo que te queda para gastar.</T>
      <SelectorDeMoneda conPesos value={currency} onChange={setCurrency} />
      <Field autoFocus label="Cuánto" accessibilityLabel="Cuánto" value={monto} onChangeText={(text) => { setMonto(soloNumeros(text)); setError(""); }} keyboardType="decimal-pad" placeholder={enCampo(currency)} style={{ fontSize: 24, fontWeight: "700", minHeight: 60 }} />
      {rate !== null && value > 0 ? <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>Son <Text style={{ fontWeight: "600", color: colors.text }}>{money(Math.round(value * rate))}</Text>, a {cambioEnPesos(rate)}: {delIngreso !== null ? "lo mismo que se tomó tu ingreso." : "el cambio de hoy."}</T> : null}
      <View style={{ gap: 8 }}>
        <T variant="label">Dónde está</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(todas ? [...cerca, ...otras] : cerca).map((id) => {
            const active = id === provider;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={() => elegir(id)}
                style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 6, paddingRight: 12, borderRadius: 12, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : "transparent", opacity: pressed ? 0.7 : 1 })}>
                <LogoDeCuenta id={id} size={30} /><Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>{nombreDeCuenta(id)}</Text>
              </Pressable>
            );
          })}
          {todas ? null : <Pressable accessibilityRole="button" onPress={() => setTodas(true)} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontSize: 14, fontWeight: "600", color: colors.muted }}>Otra…</Text></Pressable>}
        </View>
      </View>
      <ErrorBox message={error} />
      <Button label="Separar" busy={busy} onPress={guardar} />
    </>
  );
}

function Volver({ hay, onSave }: { hay: Separado[]; onSave: Guardar }) {
  const colors = useColors();
  const [cual, setCual] = useState(0);
  const elegido = hay[cual] ?? hay[0];
  const [monto, setMonto] = useState(montoParaEditar(elegido.monto));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = parseAmount(monto);
  const guardar = async () => {
    if (!(value > 0)) { setError("Escribí cuánto vas a usar."); return; }
    if (value > elegido.monto) { setError("Ahí tenés separados " + montoEn(elegido.monto, elegido.currency) + "."); return; }
    setBusy(true);
    if (!(await onSave(separarPara({ provider: elegido.provider, currency: elegido.currency, monto: value, rate: elegido.currency === "ARS" ? null : elegido.pesos / elegido.monto, date: todayISO(), volver: true })))) { setBusy(false); setError("No se pudo guardar. Probá de nuevo."); }
  };
  return (
    <>
      <T style={{ fontSize: 16, lineHeight: 24 }} color={colors.muted}>Vuelve a figurar en lo que te queda para gastar.</T>
      <View style={{ gap: 8 }}>
        {hay.map((entry, index) => {
          const active = entry === elegido;
          return (
            <Pressable key={entry.provider + entry.currency} accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={() => { setCual(index); setMonto(montoParaEditar(entry.monto)); setError(""); }}
              style={({ pressed }) => [styles.row, { minHeight: 60, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : "transparent", opacity: pressed ? 0.7 : 1 }]}>
              <LogoDeCuenta id={entry.provider} size={36} />
              <T numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "600" }}>{nombreDeCuenta(entry.provider)}</T>
              <View style={{ alignItems: "flex-end" }}>
                <T style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{montoEn(entry.monto, entry.currency)}</T>
                {entry.currency !== "ARS" ? <T style={{ fontSize: 14 }} color={colors.muted}>≈ {money(entry.pesos)}</T> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Field label="Cuánto vas a usar" accessibilityLabel="Cuánto vas a usar" value={monto} onChangeText={(text) => { setMonto(soloNumeros(text)); setError(""); }} keyboardType="decimal-pad" placeholder={enCampo(elegido.currency)} style={{ fontSize: 20, fontWeight: "600" }} />
      <ErrorBox message={error} />
      <Button label="Volver a usar" busy={busy} onPress={guardar} />
    </>
  );
}
