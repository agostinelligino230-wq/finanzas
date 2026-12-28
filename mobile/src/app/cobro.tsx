import { useState } from "react";
import { useEntradaCorta } from "../lib/entrada";
import { Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import { currentCycle, cycleText, type Cobro } from "../../../shared/cobro";
import { money, parseAmount } from "../../../shared/format";
import { hoyEn, repartoDe } from "../../../shared/metas";
import { useAuth } from "../lib/auth";
import { entrarCon, saveCobro, useCobro } from "../lib/cobro";
import { useSavings } from "../lib/savings";
import { useColors } from "../lib/theme";
import { MetaForm } from "../components/MetaForm";
import { Barra, Button, Card, ErrorBox, Monto, Screen, Segmented, T } from "../components/ui";

type Choice = "dia" | "ultimo" | "ninguno";
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const choiceOf = (cobro: Cobro | null | undefined): Choice => (!cobro ? "dia" : cobro.ultimoHabil ? "ultimo" : cobro.dia ? "dia" : "ninguno");

// La primera vez (lo manda el layout de las pestañas) es la bienvenida; después, desde tu perfil, solo el día de cobro.
export default function CobroScreen() {
  useEntradaCorta();
  const { session } = useAuth();
  const userId = session?.user.id;
  const current = useCobro(userId);
  if (!userId) return <Redirect href="/login" />;
  if (current === undefined) return <Screen title="Día de cobro"><T>Cargando…</T></Screen>;
  if (current === null) return <Bienvenida userId={userId} />;
  return <CobroForm current={current} onSave={(cobro) => saveCobro(userId, cobro)} onDone={() => router.back()} />;
}

// Cuánto entra por mes, qué día y si hay una meta. Con eso el asistente ya puede ayudar.
function Bienvenida({ userId }: { userId: string }) {
  const { crear } = useSavings(userId);
  const [paso, setPaso] = useState<"ingreso" | "cobro" | "meta">("ingreso");
  const [text, setText] = useState("");
  const [cobro, setCobro] = useState<Cobro | null>(null);
  const ingreso = parseAmount(text) || 0;
  const entrar = () => { if (cobro) entrarCon(userId, cobro); router.replace("/"); };

  if (paso === "ingreso") return (
    <Screen title="¿Cuánto te entra por mes, más o menos?" edges={["top", "bottom"]}>
      <Pasos numero={1} />
      <T style={{ lineHeight: 21 }}>Lo fijo: sueldo, alquileres, lo de siempre. Con un aproximado alcanza.</T>
      <Monto autoFocus value={text} onChange={setText} label="Cuánto te entra por mes" />
      {ingreso >= 10000 ? (
        <Card style={{ gap: 14 }}>
          <T style={{ fontWeight: "600" }}>Perfecto. Una buena forma de repartirlo:</T>
          {repartoDe(ingreso).map((item) => (
            <View key={item.key} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                <T style={{ flex: 1, fontSize: 14 }}>{item.percentage} % · {item.label}</T>
                <T style={{ fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{money(item.amount)}</T>
              </View>
              <Barra parte={item.percentage} color={item.color} />
            </View>
          ))}
        </Card>
      ) : null}
      <Button label="Seguir" disabled={!(ingreso > 0)} onPress={() => setPaso("cobro")} />
      <Button label="Prefiero no decirlo" variant="ghost" onPress={() => { setText(""); setPaso("cobro"); }} />
    </Screen>
  );
  if (paso === "cobro" || !cobro) return <CobroForm current={null} onSave={(value) => saveCobro(userId, value, { ingreso: ingreso > 0 ? ingreso : null, entrar: false })} onDone={(value) => { setCobro(value); setPaso("meta"); }} />;
  return (
    <Screen title="¿Tenés alguna meta?" edges={["top", "bottom"]}>
      <Pasos numero={3} />
      <T style={{ lineHeight: 21 }}>Decime qué querés y para cuándo. Te digo cuánto separar por mes y te ayudo a cumplirlo.</T>
      <MetaForm hoy={hoyEn(cobro)} ingreso={ingreso} boton="Aceptar el plan y empezar" onSave={async (meta) => { const ok = await crear(meta); if (ok) entrar(); return ok; }} />
      <Button label="Ahora no, lo hago después" variant="ghost" onPress={entrar} />
    </Screen>
  );
}

function Pasos({ numero }: { numero: number }) {
  const colors = useColors();
  return <View accessibilityLabel={"Paso " + numero + " de 3"} style={{ flexDirection: "row", gap: 6 }}>{[1, 2, 3].map((item) => <View key={item} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: item <= numero ? colors.accent : colors.surface2 }} />)}</View>;
}

function CobroForm({ current, onSave, onDone }: { current: Cobro | null; onSave: (cobro: Cobro) => Promise<string | null>; onDone: (cobro: Cobro) => void }) {
  const colors = useColors();
  const [choice, setChoice] = useState<Choice>(choiceOf(current));
  const [day, setDay] = useState(current?.dia ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cobro: Cobro = choice === "dia" ? { dia: day, ultimoHabil: false } : { dia: null, ultimoHabil: choice === "ultimo" };
  const preview = cycleText(currentCycle(cobro), cobro);
  const first = current === null;

  const save = async () => {
    setBusy(true);
    const result = await onSave(cobro);
    setBusy(false);
    if (result) setError(result); else onDone(cobro);
  };

  return (
    <Screen title="¿Qué día cobrás?" edges={["top", "bottom"]}>
      {first ? <Pasos numero={2} /> : null}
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
      <T variant="small">{preview ? "Tu mes de ahora va " + preview + ". Si el día cae sábado o domingo, tomamos el viernes anterior." : "Vas a ver cada mes del 1 al último día, como en el calendario."}</T>
      {first ? <T variant="small">Después, en «Conectar cuentas», conectá tu Gmail y traemos tus movimientos de los últimos 60 días.</T> : null}
      {error ? <ErrorBox message={error} /> : null}
      <Button label={first ? "Seguir" : "Guardar"} onPress={save} busy={busy} />
      {first ? null : <Button label="Cancelar" variant="secondary" onPress={() => router.back()} />}
    </Screen>
  );
}
