import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { cambioSugerido } from "../../../shared/cambio";
import { currentCycle, type Cobro, type Reinicio } from "../../../shared/cobro";
import { daysAgoISO, parseAmount } from "../../../shared/format";
import { monedaDe } from "../../../shared/monedas";
import type { Currency, Movement } from "../../../shared/movimientos";
import { PROVIDERS } from "../../../shared/providers";
import { ahorroDeHoy, ajustarAhorro, corregirSobrante, detalleDelSobrante, empezarEn, LO_DE_ANTES, nombreDeMes, preguntaDelSobrante, sobranteDe, veniaDeAntes, type LineaDeAhorro } from "../../../shared/reinicio";
import { cuentasParaSeparar, EFECTIVO, monedaDeCobro, montoParaEditar, nombreDeCuenta, type Cuenta } from "../../../shared/saldos";
import { useAuth } from "../lib/auth";
import { guardarReinicio, saveCobro, useMiCobro } from "../lib/cobro";
import { useCuentas } from "../lib/cuentas";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { CobroForm, Pasos } from "../components/CobroForm";
import { SelectorDeMoneda } from "../components/Comparador";
import { LogoDeCuenta } from "../components/LogoDeCuenta";
import { confirmAction } from "../components/fixedUi";
import { Button, Card, ErrorBox, Field, IconButton, Loading, Monto, Screen, T, styles } from "../components/ui";

const NO_SE_PUDO = "No se pudo guardar. Probá de nuevo.";
const salir = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function ReinicioScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Empezar userId={session.user.id} />;
}

// Empezar el mes de cero: qué día se cobra, cuánto había sobrado y cuánto hay ahorrado (shared/reinicio.ts).
// Con corregir, solo cuánto había sobrado.
function Empezar({ userId }: { userId: string }) {
  const { corregir } = useLocalSearchParams<{ corregir?: string }>();
  const cobro = useMiCobro(userId);
  const { all, movements, loaded, error, reload, add } = useMovements(userId);
  const { cuentas, plata, listas } = useCuentas(userId, all, cobro);
  const [elegido, setPaso] = useState<"dia" | "sobro" | "ahorro" | null>(null);
  const [sobro, setSobro] = useState<number | null>(null);
  if (!loaded || !listas) return <Screen title="Empezar de cero"><ErrorBox message={error} onRetry={reload} />{error ? null : <Loading label="Cargando…" />}</Screen>;

  const month = currentCycle(cobro);
  const conSaldos = Boolean(plata?.real); // Lo que sobró ya está en los saldos: no se pregunta.
  const guardar = async (reinicio: Reinicio | null) => {
    if (!(await guardarReinicio(userId, cobro, reinicio))) return false;
    router.dismissTo("/");
    return true;
  };
  const previsto = sobranteDe(month, all, cobro);

  if (corregir && cobro.reinicio) {
    const { reinicio } = cobro;
    return <Sobrante month={month} cobro={cobro} inicial={previsto} boton="Guardar" onSeguir={(monto) => guardar(corregirSobrante(reinicio, month, monto))} onVolver={salir} />;
  }

  // Quien recién empieza acaba de decir qué día cobra.
  const venia = veniaDeAntes(movements, month, cobro);
  const pasos = (["dia", "sobro", "ahorro"] as const).filter((cada) => (cada === "dia" ? venia : cada === "sobro" ? !conSaldos : true));
  const paso = elegido ?? pasos[0];
  const donde = pasos.findIndex((cada) => cada === paso);
  const volver = () => (donde > 0 ? setPaso(pasos[donde - 1]) : salir());
  const avance = <Pasos numero={donde + 1} de={pasos.length} />;
  if (paso === "dia") return (
    <CobroForm current={cobro} boton="Seguir" onCancel={salir} arriba={avance} onSave={(value) => saveCobro(userId, value)} onDone={() => setPaso(conSaldos ? "ahorro" : "sobro")}
      pie={<><T variant="small">{LO_DE_ANTES}</T>{cobro.reinicio ? <VolverAContar desde={cobro.reinicio.month} onVolver={() => guardar(null)} /> : null}</>} />
  );
  if (paso === "sobro") return <Sobrante key="sobro" pasos={avance} month={month} cobro={cobro} inicial={sobro ?? previsto} boton="Seguir" onSeguir={async (monto) => { setSobro(monto); setPaso("ahorro"); return true; }} onVolver={volver} />;
  return <Ahorrado key="ahorro" pasos={avance} movements={all} cuentas={cuentas} month={month} onVolver={volver} onGuardar={async (lineas) => {
    const cambio: Partial<Record<Currency, number>> = {};
    for (const { currency } of lineas) if (currency !== "ARS" && cambio[currency] === undefined) { const hoy = await cambioSugerido(currency); if (hoy) cambio[currency] = hoy.compra; }
    const { nuevos, falta } = ajustarAhorro(lineas, all, cuentas, month, cobro, cambio);
    if (falta) return "No pude traer la cotización. Probá en un rato.";
    for (const nuevo of nuevos) if (!(await add(nuevo))) return NO_SE_PUDO;
    return (await guardar(empezarEn(month, conSaldos ? 0 : sobro ?? 0))) ? "" : NO_SE_PUDO;
  }} />;
}

function Sobrante({ pasos, month, cobro, inicial, boton, onSeguir, onVolver }: { pasos?: React.ReactNode; month: string; cobro: Cobro; inicial: number; boton: string; onSeguir: (monto: number) => Promise<boolean>; onVolver: () => void }) {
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
    <Screen title={preguntaDelSobrante(month)} edges={["top", "bottom"]}>
      {pasos}
      <T style={{ lineHeight: 21 }}>{detalleDelSobrante(month, cobro)}</T>
      <Monto autoFocus value={text} onChange={setText} label="Cuánto te había sobrado" />
      {error ? <ErrorBox message={error} /> : null}
      <Button label={boton} busy={busy} disabled={!(monto > 0)} onPress={() => seguir(monto)} />
      <Button label="No me sobró nada" variant="ghost" disabled={busy} onPress={() => { setText(""); seguir(0); }} />
      <Button label="Volver" variant="secondary" disabled={busy} onPress={onVolver} />
    </Screen>
  );
}

type Linea = Omit<LineaDeAhorro, "monto"> & { id: number; texto: string };

// Una línea por cuenta y moneda. Las que la app ya conoce vienen escritas.
function Ahorrado({ pasos, movements, cuentas, month, onGuardar, onVolver }: { pasos: React.ReactNode; movements: Movement[]; cuentas: Cuenta[]; month: string; onGuardar: (lineas: LineaDeAhorro[]) => Promise<string>; onVolver: () => void }) {
  const colors = useColors();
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
  const [eligiendo, setEligiendo] = useState<number | null>(null);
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
    <Screen title="¿Cuánto tenés ahorrado?" edges={["top", "bottom"]}>
      {pasos}
      <T style={{ lineHeight: 21 }}>Va aparte: no figura en lo que te queda para gastar. Si no tenés, dejalo vacío.</T>
      {lineas.map((linea) => (
        <Card key={linea.id} style={{ gap: 12 }}>
          <SelectorDeMoneda conPesos value={linea.currency} onChange={(currency) => cambiar(linea.id, { currency })} />
          <Field value={linea.texto} onChangeText={(text) => cambiar(linea.id, { texto: text.replace(/[^\d.,]/g, "") })} keyboardType="decimal-pad" placeholder={(monedaDe(linea.currency)?.simbolo ?? "$") + " 0"} accessibilityLabel="Cuánto tenés ahorrado" style={{ fontSize: 18, fontWeight: "600" }} />
          <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={"Dónde está: " + nombreDeCuenta(linea.provider) + ". Cambiar"} accessibilityState={{ expanded: eligiendo === linea.id }} onPress={() => setEligiendo(eligiendo === linea.id ? null : linea.id)} style={({ pressed }) => [styles.row, { flex: 1, minHeight: 44, opacity: pressed ? 0.6 : 1 }]}>
              <LogoDeCuenta id={linea.provider} size={36} />
              <T numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "600" }}>{nombreDeCuenta(linea.provider)}</T>
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>{eligiendo === linea.id ? "Cerrar" : "Cambiar"}</Text>
            </Pressable>
            {lineas.length > 1 ? <IconButton icon="X" label={"Quitar el ahorro de " + nombreDeCuenta(linea.provider)} color={colors.muted} onPress={() => setLineas((current) => current.filter((cada) => cada.id !== linea.id))} /> : null}
          </View>
          {eligiendo === linea.id ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[...new Set([...conocidas, EFECTIVO, ...otras])].map((id) => (
                <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: id === linea.provider }} onPress={() => { enOtraCuenta(linea, id); setEligiendo(null); }}
                  style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 6, paddingRight: 12, borderRadius: 12, borderWidth: 1, borderColor: id === linea.provider ? colors.primary : colors.border, opacity: pressed ? 0.7 : 1 })}>
                  <LogoDeCuenta id={id} size={30} /><Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>{nombreDeCuenta(id)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Card>
      ))}
      <Button label="Agregar otro" icon="Plus" variant="ghost" onPress={() => setLineas((current) => [...current, vacia(current)])} />
      <ErrorBox message={error} />
      <Button label={"Empezar " + nombreDeMes(month) + " de cero"} busy={busy} onPress={guardar} />
      <Button label="Volver" variant="secondary" disabled={busy} onPress={onVolver} />
    </Screen>
  );
}

function VolverAContar({ desde, onVolver }: { desde: string; onVolver: () => Promise<boolean> }) {
  const [fallo, setFallo] = useState(false);
  return (
    <>
      <Button variant="ghost" label="Volver a contar los meses de antes" onPress={() => confirmAction("¿Volver a contar los meses de antes de " + nombreDeMes(desde) + "?", undefined, "Volver a contar", async () => setFallo(!(await onVolver())))} />
      <ErrorBox message={fallo ? NO_SE_PUDO : ""} />
    </>
  );
}
