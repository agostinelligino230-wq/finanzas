import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import { daysAgoISO, money, parseAmount, todayISO } from "../../../shared/format";
import { cambioSugerido } from "../../../shared/cambio";
import type { Movement } from "../../../shared/movimientos";
import { PROVIDERS } from "../../../shared/providers";
import { nombreDeMes } from "../../../shared/reinicio";
import { EFECTIVO, cambioDeSeparado, cambioDelIngreso, claveDeCuenta, cuentasQueFaltan, detalleDeSaldos, leerSaldo, montoEn, montoParaEditar, nombreDeCuenta, saldoDe, separadoEn, separados, textoDeDiferencia, type Cuenta, type MonedaDeCuenta } from "../../../shared/saldos";
import { useAuth } from "../lib/auth";
import { useMiCobro } from "../lib/cobro";
import { useCuentas } from "../lib/cuentas";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { Hero } from "../components/Fondo";
import { Icon } from "../components/Icon";
import { LogoDeCuenta as Logo } from "../components/LogoDeCuenta";
import { toast } from "../components/Toast";
import { confirmAction } from "../components/fixedUi";
import { Button, Card, Encabezado, ErrorBox, Field, Loading, Numero, Screen, Segmented, T, styles } from "../components/ui";

type Elegida = { provider: string; currency: MonedaDeCuenta };
type Vista = { tipo: "lista" } | { tipo: "elegir" } | { tipo: "editar"; elegida: Elegida };
const VENTANA = 60; // Se ofrecen primero las cuentas que mandaron algún movimiento en estos días.
const salir = () => (router.canGoBack() ? router.back() : router.replace("/"));

// Cuánto hay separado para ahorrar en una cuenta: lo de antes de que quedara anotado como movimiento y lo nuevo.
const separadoDe = (cuenta: Cuenta | null, elegida: Elegida, movements: Movement[]) => Math.max(0, (cuenta?.apartado ?? 0) + separadoEn(elegida.provider, elegida.currency, movements));

export default function BalancesScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Saldos userId={session.user.id} />;
}

// Cuánto hay en cada cuenta. Se pone una vez y se mueve solo con cada aviso; si no coincide, se corrige acá.
function Saldos({ userId }: { userId: string }) {
  const colors = useColors();
  const { all, loaded, error, refreshing, reload, add } = useMovements(userId);
  const cobro = useMiCobro(userId);
  const saldos = useCuentas(userId, all, cobro);
  const [vista, setVista] = useState<Vista>({ tipo: "lista" });
  const volver = () => setVista({ tipo: "lista" });
  const editar = (elegida: Elegida) => setVista({ tipo: "editar", elegida });
  const { cuentas, plata, dolar, cobraEn } = saldos;
  const faltan = cuentasQueFaltan(cuentas, all, daysAgoISO(VENTANA));
  const recargar = () => { reload(); saldos.reload(); };
  const guardados = separados(all);

  if (vista.tipo === "elegir") return <Elegir onElegir={(provider) => editar({ provider, currency: "ARS" })} onVolver={volver} />;
  if (vista.tipo === "editar") return (
    <Editar elegida={vista.elegida} cuentas={cuentas} movements={all} dolar={dolar} onVolver={volver}
      onGuardar={async (cuenta, saldo, apartado) => {
        const previa = cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta(cuenta)) ?? null;
        const rate = cuenta.currency === "USD" ? cambioDelIngreso(all, "USD", cuenta.provider) ?? cambioDelIngreso(all, "USD") ?? dolar ?? (await cambioSugerido("USD"))?.compra ?? null : null;
        const separado = cambioDeSeparado(cuenta, separadoDe(previa, cuenta, all), apartado, rate, todayISO());
        if (separado && cuenta.currency === "USD" && rate === null) { toast("No pude traer la cotización del dólar. Probá en un rato."); return false; }
        const ok = (await saldos.guardar(cuenta, saldo)) && (!separado || (await add(separado)));
        if (ok) { reload(); volver(); }
        return ok;
      }}
      onQuitar={async (cuenta) => { const ok = await saldos.quitar(cuenta); if (ok) volver(); return ok; }} />
  );

  const claro = { color: colors.heroText, opacity: 0.8, fontSize: 14, lineHeight: 20 };
  return (
    <Screen refreshing={refreshing} onRefresh={recargar}>
      <Encabezado title="Saldos y ahorro" onBack={salir} />
      <ErrorBox message={error} onRetry={recargar} />
      {!loaded || !saldos.listas ? (error ? null : <Loading label="Cargando tus saldos…" />) : (
        <>
          <Hero>
            {plata ? (
              <>
                <Text style={claro}>{plata.real ? "Te queda para gastar" : "Separado para ahorrar"}</Text>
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
              {plata.cuentas.map(({ cuenta, saldo, apartado, pesos }, index) => (
                <Pressable key={claveDeCuenta(cuenta)} accessibilityRole="button" accessibilityLabel={"Corregir el saldo de " + nombreDeCuenta(cuenta.provider) + ", " + montoEn(saldo, cuenta.currency)} onPress={() => editar(cuenta)}
                  style={({ pressed }) => [styles.row, { minHeight: 68, paddingVertical: 8, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
                  <Logo id={cuenta.provider} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={1} style={{ fontSize: 16, fontWeight: "600" }}>{nombreDeCuenta(cuenta.provider)}</T>
                    {apartado > 0 ? <T variant="small" style={{ fontSize: 13 }}>Separaste {montoEn(apartado, cuenta.currency)}</T> : null}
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

          <Card>
            <View style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, fontWeight: "600" }}>Ahorrado</T>
                <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{guardados.length > 0 ? "No figura como plata para gastar." : "Lo que separás no figura como plata para gastar."}</T>
              </View>
              <Button variant="soft" label="Separar" accessibilityLabel="Separar para ahorrar" onPress={() => router.push("/separar")} style={{ minHeight: 44 }} />
            </View>
            {guardados.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                {guardados.map((entry) => (
                  <Pressable key={entry.provider + entry.currency} accessibilityRole="button" accessibilityLabel={"Volver a usar lo separado en " + nombreDeCuenta(entry.provider)} onPress={() => router.push({ pathname: "/separar", params: { volver: "1" } })}
                    style={({ pressed }) => [styles.row, { minHeight: 60, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
                    <Logo id={entry.provider} size={36} />
                    <T numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "500" }}>{nombreDeCuenta(entry.provider)}</T>
                    <T style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{montoEn(entry.monto, entry.currency)}</T>
                    <Icon name="ChevronRight" size={18} color={colors.muted} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>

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

          <Card style={[styles.row]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontWeight: "600" }}>{cobro.reinicio ? "Contás desde " + nombreDeMes(cobro.reinicio.month) : "Empezar de cero"}</T>
              <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{cobro.reinicio ? "Lo de antes queda para mirar, pero no suma." : "Decís cuánto te sobró y cuánto tenés ahorrado, y los números arrancan de ahí."}</T>
            </View>
            <Button variant="secondary" label={cobro.reinicio ? "Cambiar" : "Empezar"} accessibilityLabel={cobro.reinicio ? "Cambiar desde cuándo contás" : "Empezar de cero"} onPress={() => router.push("/reinicio")} style={{ minHeight: 44, paddingHorizontal: 12 }} />
          </Card>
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
  const buscar = (currency: MonedaDeCuenta) => cuentas.find((entry) => claveDeCuenta(entry) === claveDeCuenta({ provider: elegida.provider, currency })) ?? null;
  const actual = (entry: Cuenta | null) => (entry ? montoParaEditar(saldoDe(entry, movements, today)) || "0" : "");
  const [eraDeAntes] = useState(() => buscar(elegida.currency) !== null);
  const [currency, setCurrency] = useState<MonedaDeCuenta>(elegida.currency);
  const cuenta = buscar(currency);
  const [saldo, setSaldo] = useState(() => actual(cuenta));
  const [apartado, setApartado] = useState(() => montoParaEditar(separadoDe(cuenta, elegida, movements)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cambiarMoneda = (value: MonedaDeCuenta) => { const otra = buscar(value); setCurrency(value); setSaldo(actual(otra)); setApartado(montoParaEditar(separadoDe(otra, { provider: elegida.provider, currency: value }, movements))); setError(""); };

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
      {eraDeAntes ? null : <Segmented<MonedaDeCuenta> value={currency} onChange={cambiarMoneda} options={[{ value: "ARS", label: "Pesos" }, { value: "USD", label: "Dólares" }]} />}
      {campo(saldo, setSaldo, "Cuánto hay ahora", !cuenta)}
      {diferencia ? <T style={nota} color={colors.muted}>{diferencia}</T> : null}
      {campo(apartado, setApartado, "Cuánto de eso es ahorro (opcional)")}
      <T style={nota} color={colors.muted}>Sigue en tu cuenta, pero no figura como plata para gastar.{currency === "USD" && dolar !== null && aparta > 0 ? " Son unos " + money(aparta * dolar) + " de hoy." : ""}</T>
      <ErrorBox message={error} />
      <Button label="Guardar" onPress={guardar} busy={busy} />
      {cuenta ? <Button label="Quitar esta cuenta" variant="ghost" disabled={busy} onPress={() => quitar(cuenta)} /> : null}
    </Screen>
  );
}
