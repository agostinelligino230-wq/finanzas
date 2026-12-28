import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useCobro } from "../../lib/cobro";
import { Tabs } from "expo-router/js-tabs";
import { BarraInferior } from "../../components/BarraInferior";
import { GESTO } from "../../components/Cara";
import { useAsistente } from "../../lib/asistente";
import { useAuth } from "../../lib/auth";
import { useColors } from "../../lib/theme";

export default function TabsLayout() {
  const { session } = useAuth();
  const colors = useColors();
  const cobro = useCobro(session?.user.id);
  if (!session) return <Redirect href="/login" />;
  // Antes de entrar se carga el día de cobro (las pestañas arman «tu mes» con él); si nunca lo eligió, se le pregunta.
  if (cobro === undefined) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} /></View>;
  if (cobro === null) return <Redirect href="/cobro" />;
  return <Pestanas userId={session.user.id} />;
}

function Pestanas({ userId }: { userId: string }) {
  const colors = useColors();
  const { analisis, loaded } = useAsistente(userId);
  const avisos = loaded ? analisis.alertas.filter((alerta) => alerta.tono === "mal" || alerta.tono === "ojo").length : 0;
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }} tabBar={(props) => <BarraInferior {...props} avisos={avisos} gesto={loaded ? GESTO[analisis.estado] : "tranquilo"} />}>
      <Tabs.Screen name="index" options={{ title: "Inicio" }} />
      <Tabs.Screen name="movimientos" options={{ title: "Movimientos" }} />
      <Tabs.Screen name="asistente" options={{ title: "Pris" }} />
      <Tabs.Screen name="fijos" options={{ title: "Fijos" }} />
      <Tabs.Screen name="tarjetas" options={{ title: "Tarjetas" }} />
    </Tabs>
  );
}
