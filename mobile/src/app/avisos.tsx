import { useState } from "react";
import { ActivityIndicator, Image, Switch, View } from "react-native";
import { Redirect, router } from "expo-router";
import { QUE_AVISA } from "../../../shared/avisos-ejemplos";
import { useAsistente } from "../lib/asistente";
import { useAuth } from "../lib/auth";
import { activarAvisos, apagarAvisos, avisosDisponibles, useAvisos } from "../lib/avisos";
import { radius, useColors } from "../lib/theme";
import { Aparece } from "../components/Fondo";
import { Text } from "../components/Texto";
import { toast } from "../components/Toast";
import { Card, Encabezado, Renglon, Screen, T } from "../components/ui";

export default function AvisosScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Avisos userId={session.user.id} />;
}

// Prender los avisos de este celular y ver cuáles son, con un ejemplo de cada uno.
function Avisos({ userId }: { userId: string }) {
  const colors = useColors();
  const celular = useAvisos();
  const { avisos: dePris, setAvisos: setDePris, repaso, prenderRepaso } = useAsistente(userId);
  const [busy, setBusy] = useState(false);

  const cambiar = async (on: boolean) => {
    setBusy(true);
    const problema = on ? await activarAvisos() : (await apagarAvisos()) ? null : "No se pudieron apagar los avisos. Revisá tu conexión.";
    await celular.refresh();
    setBusy(false);
    if (problema) toast(problema);
  };
  const pista = { true: colors.income, false: colors.border };
  const activos = Boolean(celular.activos);

  return (
    <Screen margen={20}>
      <Encabezado title="Notificaciones" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Card style={{ paddingVertical: 4 }}>
        {avisosDisponibles ? (
          <>
            <Renglon first icon="BellRing" title="Avisarme en este celular" detail={activos ? "Prendidos." : "Tocá para prenderlos. El celular te va a pedir permiso."}
              right={busy || celular.activos === null ? <ActivityIndicator color={colors.primary} /> : <Switch value={activos} onValueChange={cambiar} trackColor={pista} accessibilityLabel="Avisarme en este celular" />} />
            {activos ? <Renglon icon="Sparkles" title="Avisos de Pris" detail="Si gastás de más, si entra algo extra y para cumplir tu meta." right={<Switch value={dePris} onValueChange={(on) => { void setDePris(on); }} trackColor={pista} accessibilityLabel="Avisos de Pris" />} /> : null}
            {activos && repaso !== null ? <Renglon icon="Moon" title="El repaso de las 22" detail="Para decir en qué fue lo del día. Si está todo ordenado, no llega." right={<Switch value={repaso} onValueChange={(on) => { void prenderRepaso(on); }} trackColor={pista} accessibilityLabel="El repaso de las 22" />} /> : null}
          </>
        ) : <Renglon first icon="Bell" title="Todavía no en este celular" detail="Los avisos llegan con la próxima versión de la app." />}
      </Card>

      <T style={{ marginTop: 20, fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2 }}>Qué te avisamos</T>
      {QUE_AVISA.map(({ titulo, detalle, ejemplo }, index) => (
        <Aparece key={titulo} demora={80 + index * 70} style={{ marginBottom: 14 }}>
          <T style={{ fontSize: 16, lineHeight: 24, fontWeight: "500" }}>{titulo}</T>
          <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{detalle}</T>
          <View accessible accessibilityLabel={"Ejemplo: " + ejemplo.titulo + ". " + ejemplo.texto} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.card + 4, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
            <Image source={require("../../assets/icon.png")} style={{ width: 40, height: 40, borderRadius: 10 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                <Text style={{ flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.text }}>{ejemplo.titulo}</Text>
                <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted }}>ahora</Text>
              </View>
              <Text style={{ fontSize: 15, lineHeight: 20, color: colors.text }}>{ejemplo.texto}</Text>
            </View>
          </View>
        </Aparece>
      ))}
    </Screen>
  );
}
