import { useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { COMPARTIDO, devolucionAMano, devolver, errorDeMonto, FRACCIONES, gastosDe, ingresosPara, montoDeParte, nombreDelGasto } from "../../../shared/compartidos";
import { diaCorto, money, parseAmount, todayISO } from "../../../shared/format";
import { plenoDe, type Movement } from "../../../shared/movimientos";
import { useAuth } from "../lib/auth";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { Text } from "../components/Texto";
import { toast } from "../components/Toast";
import { SheetPending, SheetScreen, close } from "../components/fixedUi";
import { Button, ErrorBox, Field, T, styles } from "../components/ui";

const VISIBLES = 5; // Cuántos se ven sin abrir la lista.

export default function CompartidoScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const movements = useMovements(session?.user.id ?? "");
  if (!session) return <Redirect href="/login" />;
  const item = movements.all.find((entry) => entry.id === id);
  if (!item) return <SheetPending title={COMPARTIDO.titulo} loaded={movements.loaded} missing="Ese movimiento ya no está: puede que lo hayas borrado desde otro lado." />;
  return <Compartido item={item} movements={movements} />;
}

// Qué movimiento es el otro lado de un gasto compartido. Desde el gasto se elige lo que entró (o se carga a mano); desde lo que entró, el gasto. Igual que en la web.
function Compartido({ item, movements }: { item: Movement; movements: ReturnType<typeof useMovements> }) {
  const colors = useColors();
  const gasto = item.type === "gasto";
  const lista = gasto ? ingresosPara(item, movements.all) : gastosDe(item, movements.all).map((entry) => entry.gasto);
  const [todos, setTodos] = useState(false);
  const [monto, setMonto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (accion: () => Promise<boolean>) => {
    setBusy(true);
    if (await accion()) { toast("Listo: se descontó del gasto.", { ok: true }); close(); return; }
    setBusy(false);
    setError("No se pudo guardar. Probá de nuevo.");
  };
  const elegir = (otro: Movement) => guardar(() => movements.responder((gasto ? devolver(otro, item) : devolver(item, otro)).cambios));
  const cargar = () => {
    const value = parseAmount(monto);
    const falla = errorDeMonto(item, value);
    if (falla) { setError(falla); return; }
    guardar(() => movements.add(devolucionAMano(item, value, todayISO())));
  };

  return (
    <SheetScreen title={gasto ? COMPARTIDO.titulo : COMPARTIDO.tituloIngreso}>
      <T style={{ fontSize: 16, lineHeight: 24 }} color={colors.muted}>{gasto ? COMPARTIDO.detalle(item) : COMPARTIDO.detalleIngreso(item)}</T>
      {lista.length > 0 ? (
        <View style={{ gap: 8 }}>
          {gasto ? <T variant="label">{COMPARTIDO.yaEntro}</T> : null}
          {(todos ? lista : lista.slice(0, VISIBLES)).map((otro) => (
            <Pressable key={otro.id} accessibilityRole="button" disabled={busy} onPress={() => elegir(otro)}
              style={({ pressed }) => [styles.row, { minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border, opacity: pressed || busy ? 0.6 : 1 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontSize: 16, fontWeight: "600" }}>{gasto ? otro.description : nombreDelGasto(otro)}</T>
                <T variant="small">{diaCorto(otro.date)}</T>
              </View>
              <T style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{money(plenoDe(otro))}</T>
            </Pressable>
          ))}
          {lista.length > VISIBLES && !todos ? <Button label="Ver más" variant="ghost" onPress={() => setTodos(true)} /> : null}
        </View>
      ) : gasto ? null : <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>No encontré un gasto de estos días al que le entre ese monto.</T>}
      {gasto ? (
        <>
          <Field label={COMPARTIDO.aMano} accessibilityLabel="Cuánto te devolvieron" value={monto} onChangeText={(text) => { setMonto(text.replace(/[^\d.,]/g, "")); setError(""); }} keyboardType="decimal-pad" placeholder="$ 0" style={{ fontSize: 20, fontWeight: "600" }} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {FRACCIONES.map(({ label, parte }) => (
              <Pressable key={label} accessibilityRole="button" onPress={() => { setMonto(montoDeParte(item, parte).toLocaleString("es-AR")); setError(""); }} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{COMPARTIDO.aviso}</T>
        </>
      ) : null}
      <ErrorBox message={error} />
      {gasto ? <Button label="Guardar" busy={busy} onPress={cargar} /> : null}
    </SheetScreen>
  );
}
