import { Redirect, router } from "expo-router";
import { View } from "react-native";
import { money } from "../../../shared/format";
import { useAsistente } from "../lib/asistente";
import { useAuth } from "../lib/auth";
import { useColors } from "../lib/theme";
import { Barra, Card, Encabezado, ErrorBox, Loading, Screen, T } from "../components/ui";

export default function SuggestionsScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Suggestions userId={session.user.id} />;
}

// La guía de presupuesto con tus números: sale sola de tus ingresos y de lo que gastaste. Si hay un plan de ahorro, se ajusta a él.
function Suggestions({ userId }: { userId: string }) {
  const colors = useColors();
  const { analisis, loaded, error, refreshing, reload } = useAsistente(userId);
  const { guia, consejos, ingresoBase, ingresoEstimado } = analisis;
  const conPlan = analisis.metas.find((item) => item.goal.plan && !item.completa && item.goal.plan.from <= analisis.month);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Encabezado title="Guía de presupuesto" onBack={() => (router.canGoBack() ? router.back() : router.replace("/asistente"))} />
      <ErrorBox message={error} onRetry={reload} />
      {!loaded ? (error ? null : <Loading label="Mirando tus movimientos…" />) : (
        <>
          {ingresoBase === 0 ? <Card><T style={{ lineHeight: 21 }}>Todavía no sé cuál es tu ingreso mensual. Contámelo en la pestaña Pris y comparo tus gastos con la guía.</T></Card> : null}
          {consejos.length > 0 ? (
            <Card style={{ gap: 8 }}>
              <T variant="subtitle">Lo que más te conviene mirar</T>
              {consejos.map((texto) => <T key={texto} style={{ lineHeight: 21 }}>• {texto}</T>)}
            </Card>
          ) : null}
          <Card style={{ gap: 16 }}>
            <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>{ingresoBase > 0 ? "De " + money(ingresoBase) + (ingresoEstimado ? " de ingreso mensual. " : " que entraron este mes. ") : ""}{conPlan ? "Ajusté la guía a tu plan de «" + conPlan.goal.name + "»." : "La guía es un punto de partida, no una regla."}</T>
            {guia.map((fila) => {
              const usado = fila.gastado + fila.porPagar;
              const pasado = fila.key !== "ahorro" && fila.ideal !== null && usado > fila.ideal;
              return (
                <View key={fila.key} style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                    <T style={{ flex: 1, fontWeight: "600" }}>{fila.label}</T>
                    <T style={{ fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }} color={pasado ? colors.expense : undefined}>{money(usado)}</T>
                  </View>
                  {fila.ideal !== null ? <Barra parte={(usado / fila.ideal) * 100} color={pasado ? colors.expense : fila.color} /> : null}
                  <T variant="small">{fila.parte !== null ? Math.round(fila.parte) + " % · la guía dice " + fila.percentage + " %" + (fila.ideal !== null ? " (" + money(fila.ideal) + ")" : "") : ""}{fila.porPagar > 0 ? " · incluye " + money(fila.porPagar) + " por pagar" : ""}</T>
                </View>
              );
            })}
          </Card>
          <T variant="small" style={{ paddingHorizontal: 8 }}>No es asesoramiento financiero.</T>
        </>
      )}
    </Screen>
  );
}
