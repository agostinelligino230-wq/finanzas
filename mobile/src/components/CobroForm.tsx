import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { detalleDelDia, type Cobro } from "../../../shared/cobro";
import { useColors } from "../lib/theme";
import { Button, Card, ErrorBox, Screen, Segmented, T } from "./ui";

type Choice = "dia" | "ultimo" | "ninguno";
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const choiceOf = (cobro: Cobro | null | undefined): Choice => (!cobro ? "dia" : cobro.ultimoHabil ? "ultimo" : cobro.dia ? "dia" : "ninguno");

export function Pasos({ numero, de = 3 }: { numero: number; de?: number }) {
  const colors = useColors();
  return <View accessibilityLabel={"Paso " + numero + " de " + de} style={{ flexDirection: "row", gap: 6 }}>{Array.from({ length: de }, (_, index) => index + 1).map((item) => <View key={item} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: item <= numero ? colors.accent : colors.surface2 }} />)}</View>;
}

// arriba y pie: lo que se agrega según desde dónde se abre. onCancel: null saca el botón (en la bienvenida no se puede saltear).
export function CobroForm({ current, onSave, onDone, onCancel, boton = "Guardar", arriba, pie }: { current: Cobro | null; onSave: (cobro: Cobro) => Promise<string | null>; onDone: (cobro: Cobro) => void; onCancel: (() => void) | null; boton?: string; arriba?: ReactNode; pie?: ReactNode }) {
  const colors = useColors();
  const [choice, setChoice] = useState<Choice>(choiceOf(current));
  const [day, setDay] = useState(current?.dia ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cobro: Cobro = { ...(choice === "dia" ? { dia: day, ultimoHabil: false } : { dia: null, ultimoHabil: choice === "ultimo" }), reinicio: current?.reinicio ?? null };

  const save = async () => {
    setBusy(true);
    const result = await onSave(cobro);
    setBusy(false);
    if (result) setError(result); else onDone(cobro);
  };

  return (
    <Screen title="¿Qué día cobrás?" edges={["top", "bottom"]}>
      {arriba}
      <T style={{ lineHeight: 21 }}>Así «tu mes» va de un cobro al siguiente: el sueldo y lo que gastás con él quedan juntos.</T>
      <Segmented<Choice> value={choice} onChange={setChoice} options={[{ value: "dia", label: "Día fijo" }, { value: "ultimo", label: "Último hábil" }, { value: "ninguno", label: "Sin día" }]} />
      {choice === "dia" ? (
        <Card style={{ gap: 12 }}>
          <T variant="label">Día del mes</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DAYS.map((value) => {
              const active = value === day;
              return (
                <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: active }} accessibilityLabel={"Día " + value} onPress={() => setDay(value)}
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: active ? colors.primary : colors.surface2 }}>
                  <Text style={{ fontSize: 15, fontWeight: "600", color: active ? "#ffffff" : colors.text, fontVariant: ["tabular-nums"] }}>{value}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}
      <T variant="small">{detalleDelDia(cobro)}</T>
      {pie}
      {error ? <ErrorBox message={error} /> : null}
      <Button label={boton} onPress={save} busy={busy} />
      {onCancel ? <Button label="Cancelar" variant="secondary" onPress={onCancel} /> : null}
    </Screen>
  );
}
