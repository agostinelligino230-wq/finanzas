import { useState } from "react";
import { useEntradaCorta } from "../lib/entrada";
import { View } from "react-native";
import { Redirect, router } from "expo-router";
import type { Cobro } from "../../../shared/cobro";
import { money, parseAmount } from "../../../shared/format";
import { hoyEn, repartoDe } from "../../../shared/metas";
import { loQueSeLee } from "../../../shared/movimientos";
import { useAuth } from "../lib/auth";
import { entrarCon, saveCobro, useCobro } from "../lib/cobro";
import { useSavings } from "../lib/savings";
import { CobroForm, Pasos } from "../components/CobroForm";
import { MetaForm } from "../components/MetaForm";
import { Barra, Button, Card, Monto, Screen, T } from "../components/ui";

// La primera vez (lo manda el layout de las pestañas) es la bienvenida; después, desde tu perfil, solo el día de cobro.
export default function CobroScreen() {
  useEntradaCorta();
  const { session } = useAuth();
  const userId = session?.user.id;
  const current = useCobro(userId);
  if (!userId) return <Redirect href="/login" />;
  if (current === undefined) return <Screen title="Día de cobro"><T>Cargando…</T></Screen>;
  if (current === null) return <Bienvenida userId={userId} />;
  return <CobroForm current={current} onSave={(cobro) => saveCobro(userId, cobro)} onDone={() => router.back()} onCancel={() => router.back()} />;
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
  if (paso === "cobro" || !cobro) return <CobroForm current={null} boton="Seguir" onCancel={null} arriba={<Pasos numero={2} />}
    pie={<T variant="small">Después, en «Conectar cuentas», conectá tu Gmail y traemos tus movimientos {loQueSeLee()}.</T>}
    onSave={(value) => saveCobro(userId, value, { ingreso: ingreso > 0 ? ingreso : null, entrar: false })} onDone={(value) => { setCobro(value); setPaso("meta"); }} />;
  return (
    <Screen title="¿Tenés alguna meta?" edges={["top", "bottom"]}>
      <Pasos numero={3} />
      <T style={{ lineHeight: 21 }}>Decime qué querés y para cuándo. Te digo cuánto separar por mes y te ayudo a cumplirlo.</T>
      <MetaForm hoy={hoyEn(cobro)} ingreso={ingreso} boton="Aceptar el plan y empezar" onSave={async (meta) => { const ok = await crear(meta); if (ok) entrar(); return ok; }} />
      <Button label="Ahora no, lo hago después" variant="ghost" onPress={entrar} />
    </Screen>
  );
}
