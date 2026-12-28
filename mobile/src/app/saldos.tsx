import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import { daysAgoISO, money, parseAmount, todayISO } from "../../../shared/format";
import type { Currency, Movement } from "../../../shared/movimientos";
import { PROVIDERS, findProvider } from "../../../shared/providers";
import { EFECTIVO, claveDeCuenta, cuentasQueFaltan, detalleDeSaldos, leerSaldo, montoEn, montoParaEditar, nombreDeCuenta, saldoDe, textoDeDiferencia, type Cuenta } from "../../../shared/saldos";
import { useAuth } from "../lib/auth";
import { useMiCobro } from "../lib/cobro";
import { useCuentas } from "../lib/cuentas";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { Hero } from "../components/Fondo";
import { Icon } from "../components/Icon";
import { ProviderIcon } from "../components/ProviderIcon";
import { confirmAction } from "../components/fixedUi";
import { Button, Card, Encabezado, ErrorBox, Field, Loading, Numero, Screen, Segmented, T, styles } from "../components/ui";

type Elegida = { provider: string; currency: Currency };
type Vista = { tipo: "lista" } | { tipo: "elegir" } | { tipo: "editar"; elegida: Elegida };
const VENTANA = 60; // Se ofrecen primero las cuentas que mandaron algún movimiento en estos días.
const salir = () => (router.canGoBack() ? router.back() : router.replace("/"));

function Logo({ id, size = 42 }: { id: string; size?: number }) {
  const colors = useColors();
  const provider = findProvider(id);
  if (provider) return <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name="Wallet" size={Math.round(size * 0.5)} color={colors.income} /></View>;
}

export default function BalancesScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Saldos userId={session.user.id} />;
}

// Cuánto hay en cada cuenta. Se pone una vez y se mueve solo con cada aviso; si no coincide, se corrige acá.
function Saldos({ userId }: { userId: string }) {
  const colors = useColors();
  const { all, loaded, error, refreshing, reload } = useMovements(userId);
  const saldos = useCuentas(userId, all, useMiCobro(userId));
  const [vista, setVista] = useState<Vista>({ tipo: "lista" });
  const volver = () => setVista({ tipo: "lista" });
  const editar = (elegida: Elegida) => setVista({ tipo: "editar", elegida });
  const { cuentas, plata, dolar, cobraEn } = saldos;
  const faltan = cuentasQueFaltan(cuentas, all, daysAgoISO(VENTANA));
  const recargar = () => { reload(); saldos.reload(); };

  if (vista.tipo === "elegir") return <Elegir onElegir={(provider) => editar({ provider, currency: "ARS" })} onVolver={volver} />;
  if (vista.tipo === "editar") return (
    <Editar elegida={vista.elegida} cuentas={cuentas} movements={all} dolar={dolar} onVolver={volver}
      onGuardar={async (cuenta, saldo, apartado) => { const ok = await saldos.guardar(cuenta, saldo, apartado); if (ok) { reload(); volver(); } return ok; }}
      onQuitar={async (cuenta) => { const ok = await saldos.quitar(cuenta); if (ok) volver(); return ok; }} />
  );

  const claro = { color: colors.heroText, opacity: 0.8, fontSize: 14, lineHeight: 20 };
  return (
    <Screen refreshing={refreshing} onRefresh={recargar}>
      <Encabezado title="Saldos y reserva" onBack={salir} />
      <ErrorBox message={error} onRetry={recargar} />
      {!loaded || !saldos.listas ? (error ? null : <Loading label="Cargando tus saldos…" />) : (
        <>
          <Hero>
            {plata ? (
              <>
                <Text style={claro}>{plata.real ? "Te queda para gastar" : "Apartado como reserva"}</Text>
                <Numero value={plata.real ? plata.libre : plata.apartado} style={{ color: colors.heroText, fontSize: 36, letterSpacing: -0.8 }} />
                <Text style={[claro, { marginTop: 8 }]}>{detalleDeSaldos(plata)}</Text>
              </>
            ) : (
              <>
                <Text style={{ color: colors.heroText, fontSize: 24, fontWeight: "700", letterSpacing: -0.4 }}>¿Cuánto tenés hoy?</Text>
                <Text style={[claro, { marginTop: 8 }]}>Poné el saldo de cada cuenta una sola vez. Desde ahí se actualiza solo con cada aviso, y lo que te queda coincide con lo que ves en tu banco.</Text>
              </>
            )}
          </Hero>

          {plata ? (
            <Card style={{ paddingVertical: 4 }}>
              {plata.cuentas.map(({ cuenta, saldo, pesos }, index) => (
                <Pressable key={claveDeCuenta(cuenta)} accessibilityRole="button" accessibilityLabel={"Corregir el saldo de " + nombreDeCuenta(cuenta.provider) + ", " + montoEn(saldo, cuenta.currency)} onPress={() => editar(cuenta)}
                  style={({ pressed }) => [styles.row, { minHeight: 68, paddingVertical: 8, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
                  <Logo id={cuenta.provider} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={1} style={{ fontSize: 16, fontWeight: "600" }}>{nombreDeCuenta(cuenta.provider)}</T>
                    {cuenta.apartado > 0 ? <T variant="small" style={{ fontSize: 13 }}>Apartaste {montoEn(cuenta.apartado, cuenta.currency)}</T> : null}
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <T style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{montoEn(saldo, cuenta.currency)}</T>
                    {cuenta.currency === "USD" ? <T variant="small" style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}>{pesos !== null ? "≈ " + money(pesos) : "sin cotización"}</T> : null}
                  </View>
                  <Icon name="ChevronRight" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </Card>
          ) : null}

          {faltan.length > 0 ? (
            <Card style={{ paddingBottom: 4 }}>
              <T style={{ fontWeight: "600", marginBottom: 4 }}>{plata ? "También mandan avisos" : "Empezá por estas"}</T>
              {faltan.map((entry, index) => (
                <Pressable key={claveDeCuenta(entry)} accessibilityRole="button" accessibilityLabel={"Poner el saldo de " + nombreDeCuenta(entry.provider)} onPress={() => editar(entry)}
                  style={({ pressed }) => [styles.row, { minHeight: 60, paddingVertical: 8, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
                  <Logo id={entry.provider} />
                  <T numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "500" }}>{nombreDeCuenta(entry.provider)}{entry.currency === "USD" ? " (US$)" : ""}</T>
                  <View style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.primarySoft }}><Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>Poner saldo</Text></View>
                </Pressable>
              ))}
            </Card>
          ) : null}

          <Button variant="secondary" icon="Plus" label={plata || faltan.length > 0 ? "Agregar otra cuenta o efectivo" : "Agregar una cuenta"} onPress={() => setVista({ tipo: "elegir" })} />

          {cobraEn ? (
            <Card style={[styles.row]}>
              <Logo id={cobraEn} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontWeight: "600" }}>Cobrás en {nombreDeCuenta(cobraEn)}</T>
                <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>Lo que pasás desde ahí a otra cuenta tuya cuenta como ingreso.</T>
              </View>
              <Button variant="secondary" label="Quitar" onPress={() => { saldos.cobrarEn(null); }} style={{ minHeight: 44, paddingHorizontal: 12 }} />
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Elegir({ onElegir, onVolver }: { onElegir: (provider: string) => void; onVolver: () => void }) {
  const colors = useColors();
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();
  const lista = [{ id: EFECTIVO, name: "Efectivo" }, ...PROVIDERS.filter((provider) => provider.kind === "billetera" || provider.kind === "banco")].filter((entry) => !text || entry.name.toLowerCase().includes(text));
  return (
    <Screen edges={["top", "bottom"]}>
      <Encabezado title="¿Qué cuenta sumás?" onBack={onVolver} />
      <Field value={query} onChangeText={setQuery} placeholder="Buscar" accessibilityLabel="Buscar una cuenta" autoCorrect={false} />
      <View>
        {lista.map((entry, index) => (
          <Pressable key={entry.id} accessibilityRole="button" onPress={() => onElegir(entry.id)} style={({ pressed }) => [styles.row, { minHeight: 56, paddingVertical: 8, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
            <Logo id={entry.id} size={36} /><T style={{ flex: 1, fontSize: 16, fontWeight: "500" }}>{entry.name}</T>
          </Pressable>
        ))}
      </View>
      {lista.length === 0 ? <T color={colors.muted}>No la encontré. Podés sumar lo que tengas ahí como Efectivo.</T> : null}
    </Screen>
  );
}

function Editar({ elegida, cuentas, movements, dolar, onGuardar, onQuitar, onVolver }: { elegida: Elegida; cuentas: Cuenta[]; movements: Movement[]; dolar: number | null; onGuardar: (cuenta: Elegida, saldo: number, apartado: number) => Promise<boolean>; onQuitar: (cuenta: Cuenta) => Promise<boolean>; onVolver: () => void }) {
  const colors = useColors();
  const today = todayISO();
  const buscar = (currency: Currency) => cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta({ provider: elegida.provider, currency })) ?? null;
  const actual = (entry: Cuenta | null) => (entry ? montoParaEditar(saldoDe(entry, movements, today)) || "0" : "");
  const [eraDeAntes] = useState(() => buscar(elegida.currency) !== null);
  const [currency, setCurrency] = useState<Currency>(elegida.currency);
  const cuenta = buscar(currency);
  const [saldo, setSaldo] = useState(() => actual(cuenta));
  const [apartado, setApartado] = useState(() => montoParaEditar(cuenta?.apartado ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cambiarMoneda = (value: Currency) => { const otra = buscar(value); setCurrency(value); setSaldo(actual(otra)); setApartado(montoParaEditar(otra?.apartado ?? 0)); setError(""); };

  const { hay, aparta, error: falta } = leerSaldo(saldo, apartado, parseAmount);
  const diferencia = textoDeDiferencia(cuenta, hay, movements, today);
  // Si falla, el motivo ya sale arriba de la pantalla; si sale bien, esta pantalla se cierra.
  const guardar = async () => {
    if (falta) { setError(falta); return; }
    setBusy(true);
    if (!(await onGuardar({ provider: elegida.provider, currency }, hay, aparta))) setBusy(false);
  };
  const quitar = (entry: Cuenta) => confirmAction("¿Quitar el saldo de " + nombreDeCuenta(entry.provider) + "?", "Tus movimientos quedan.", "Quitar", async () => { setBusy(true); if (!(await onQuitar(entry))) setBusy(false); });
  const campo = (value: string, onChange: (value: string) => void, titulo: string, autoFocus = false) => (
    <Field label={titulo + (currency === "USD" ? " (US$)" : "")} accessibilityLabel={titulo} autoFocus={autoFocus} value={value} onChangeText={(text) => { onChange(text.replace(/[^\d.,]/g, "")); setError(""); }} keyboardType="decimal-pad" placeholder={currency === "USD" ? "US$ 0" : "$ 0"} style={{ fontSize: 20, fontWeight: "600", minHeight: 56, fontVariant: ["tabular-nums"] }} />
  );
  const nota = { fontSize: 14, lineHeight: 20 };
  return (
    <Screen edges={["top", "bottom"]}>
      <Encabezado title={nombreDeCuenta(elegida.provider)} onBack={onVolver} />
      {eraDeAntes ? null : <Segmented<Currency> value={currency} onChange={cambiarMoneda} options={[{ value: "ARS", label: "Pesos" }, { value: "USD", label: "Dólares" }]} />}
      {campo(saldo, setSaldo, "Cuánto hay ahora", !cuenta)}
      {diferencia ? <T style={nota} color={colors.muted}>{diferencia}</T> : null}
      {campo(apartado, setApartado, "Cuánto apartás de reserva (opcional)")}
      <T style={nota} color={colors.muted}>Sigue en tu cuenta, pero no figura como plata para gastar.{currency === "USD" && dolar !== null && aparta > 0 ? " Son unos " + money(aparta * dolar) + " de hoy." : ""}</T>
      <ErrorBox message={error} />
      <Button label="Guardar" onPress={guardar} busy={busy} />
      {cuenta ? <Button label="Quitar esta cuenta" variant="ghost" disabled={busy} onPress={() => quitar(cuenta)} /> : null}
    </Screen>
  );
}
