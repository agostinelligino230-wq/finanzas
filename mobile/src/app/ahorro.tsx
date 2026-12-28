import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import type { Goal } from "../../../shared/ahorro";
import { money, todayISO } from "../../../shared/format";
import { etiquetaDeMeta, mesEnTexto, type EstadoMeta, type Plan } from "../../../shared/metas";
import { useAsistente } from "../lib/asistente";
import { useAuth } from "../lib/auth";
import { useMovements } from "../lib/movements";
import { radius, useColors } from "../lib/theme";
import { AhorroDelMes } from "../components/AhorroDelMes";
import { Hero } from "../components/Fondo";
import { Icon, type IconName } from "../components/Icon";
import { MetaForm } from "../components/MetaForm";
import { Anillo, Button, Card, Encabezado, ErrorBox, Loading, Screen, T, styles } from "../components/ui";

const ICONS: Record<Goal["icon"], IconName> = { phone: "Smartphone", laptop: "Laptop", trip: "Plane", piggy: "PiggyBank" };
type Vista = { tipo: "lista" } | { tipo: "nueva" } | { tipo: "editar"; estado: EstadoMeta };

export default function SavingsScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Metas userId={session.user.id} />;
}

// Tus metas: cuánto hay que ahorrar este mes en total y, de cada una, cuánto cuesta, cuánto hay, cuánto falta y para cuándo es.
function Metas({ userId }: { userId: string }) {
  const colors = useColors();
  const { analisis, loaded, error, refreshing, reload, metas, sinMeta } = useAsistente(userId);
  const { add } = useMovements(userId);
  const [vista, setVista] = useState<Vista>({ tipo: "lista" });
  const volver = () => setVista({ tipo: "lista" });
  const ingreso = analisis.ingresoHabitual || analisis.ingresoBase;
  const lista = [...analisis.metas].sort((a, b) => Number(a.completa) - Number(b.completa) || (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"));
  const otras = (id?: string) => lista.filter((item) => !item.completa && item.goal.id !== id).map((item) => item.goal);
  // Separar es cargar un gasto de Ahorro con el nombre de la meta: se suma solo y baja lo disponible.
  const separar = (goal: Goal, amount: number) => add({ description: "Ahorro " + goal.name, amount, category: "ahorro", date: todayISO(), type: "gasto", paid: true });

  if (vista.tipo === "nueva") return (
    <Screen edges={["top", "bottom"]}>
      <Encabezado title="Nueva meta" onBack={volver} />
      <MetaForm hoy={analisis} ingreso={ingreso} otras={otras()} onSave={async (meta) => { const ok = await metas.crear(meta); if (ok) volver(); return ok; }} />
    </Screen>
  );
  if (vista.tipo === "editar") {
    const { goal } = vista.estado;
    return (
      <Screen edges={["top", "bottom"]}>
        <Encabezado title="Editar meta" onBack={volver} />
        <MetaForm hoy={analisis} ingreso={ingreso} otras={otras(goal.id)} inicial={vista.estado} boton="Guardar"
          onSave={async ({ saved, ...meta }) => { const ok = await metas.editar(goal.id, { ...meta, ...(saved !== Math.round(goal.saved) ? { saved } : {}) }); if (ok) volver(); return ok; }}
          onQuitar={async () => { const ok = await metas.quitar(goal.id); if (ok) volver(); return ok; }} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Encabezado title="Metas" onBack={() => (router.canGoBack() ? router.back() : router.replace("/mas"))} />
      <ErrorBox message={error} onRetry={reload} />
      {!loaded ? (error ? null : <Loading label="Cargando tus metas…" />) : (
        <>
          {analisis.conPlan ? <Hero><AhorroDelMes analisis={analisis} /></Hero> : null}
          {sinMeta > 0 && lista.length > 0 ? <Card style={{ backgroundColor: colors.primarySoft }}><T style={{ fontSize: 14 }} color={colors.primaryText}>Ya completaste tus metas y te sobran {money(sinMeta)} ahorrados.</T></Card> : null}
          {lista.length === 0 ? (
            <Card style={{ alignItems: "center", paddingVertical: 32, gap: 6 }}>
              <Icon name="PiggyBank" size={32} color={colors.primaryText} />
              <T variant="subtitle" style={{ marginTop: 8 }}>¿Para qué querés ahorrar?</T>
              <T variant="small" style={{ textAlign: "center", fontSize: 14, lineHeight: 20 }}>Decime qué querés y para cuándo. Te digo cuánto ahorrar por mes y te ayudo a cumplirlo.</T>
            </Card>
          ) : lista.map((estado) => <MetaCard key={estado.goal.id} estado={estado} month={analisis.month} onSeparar={separar} onAceptar={(plan) => metas.aceptarPlan(estado.goal.id, plan)} onEditar={() => setVista({ tipo: "editar", estado })} />)}
          <Button label="Nueva meta" icon="Plus" variant="secondary" onPress={() => setVista({ tipo: "nueva" })} />
        </>
      )}
    </Screen>
  );
}

function MetaCard({ estado, month, onSeparar, onAceptar, onEditar }: { estado: EstadoMeta; month: string; onSeparar: (goal: Goal, amount: number) => Promise<boolean>; onAceptar: (plan: Plan) => Promise<boolean>; onEditar: () => void }) {
  const { goal, completa, falta, nuevo } = estado;
  const colors = useColors();
  const [busy, setBusy] = useState(false);
  const parte = (goal.saved / goal.target) * 100;
  const etiqueta = etiquetaDeMeta(estado, month);
  const tono = { bien: [colors.incomeSoft, colors.income], ojo: [colors.expenseSoft, colors.expense], info: [colors.primarySoft, colors.primaryText] }[etiqueta.tono];
  const run = async (action: () => Promise<boolean>) => { setBusy(true); await action(); setBusy(false); };
  return (
    <Card style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={"Editar la meta " + goal.name + ", " + Math.floor(Math.min(100, parte)) + " por ciento. " + etiqueta.texto} onPress={onEditar} style={[styles.row, { gap: 16 }]}>
        <Anillo parte={parte} size={76}>
          <View style={{ alignItems: "center" }}><Icon name={ICONS[goal.icon]} size={19} color={colors.primaryText} /><Text allowFontScaling={false} style={{ fontSize: 12, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] }}>{Math.floor(Math.min(100, parte))} %</Text></View>
        </Anillo>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T numberOfLines={1} style={{ fontSize: 18, fontWeight: "700" }}>{goal.name}</T>
          <T variant="small" style={{ fontSize: 13 }}>{goal.plan ? "Para " + mesEnTexto(goal.plan.due) : "Tocá para ponerle fecha"}</T>
          <View style={{ alignSelf: "flex-start", marginTop: 4, backgroundColor: tono[0], borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 }}><Text style={{ color: tono[1], fontSize: 12, fontWeight: "600" }}>{etiqueta.texto}</Text></View>
        </View>
        <Icon name="ChevronRight" size={18} color={colors.muted} />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {([["Cuesta", goal.target], ["Juntaste", goal.saved], ["Falta", Math.max(0, goal.target - goal.saved)]] as const).map(([titulo, monto]) => (
          <View key={titulo} style={{ flex: 1, minWidth: 0 }}>
            <T variant="small">{titulo}</T>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{money(monto)}</Text>
          </View>
        ))}
      </View>
      {completa ? null
        : !goal.plan ? <Button label="Armar un plan" variant="soft" onPress={onEditar} />
        : nuevo ? (
          <View style={{ gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.surface2 }}>
            <T style={{ fontSize: 14, lineHeight: 20 }}>{nuevo.due === goal.plan.due ? "Para llegar en " + mesEnTexto(nuevo.due) + ", ahora son " + money(nuevo.monthly) + " por mes." : "Llegó la fecha. Con " + money(nuevo.monthly) + " por mes llegás en " + mesEnTexto(nuevo.due) + "."}</T>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button label="Aceptar" busy={busy} onPress={() => run(() => onAceptar(nuevo))} style={{ flex: 1 }} />
              <Button label="Cambiarlo" variant="secondary" onPress={onEditar} style={{ flex: 1 }} />
            </View>
          </View>
        ) : month < goal.plan.from ? <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>Arranca en {mesEnTexto(goal.plan.from)}, con {money(goal.plan.monthly)} por mes.</T>
        : falta > 0 ? (
          <View style={[styles.row, { gap: 12, paddingVertical: 10, paddingRight: 10, paddingLeft: 16, borderRadius: 16, backgroundColor: colors.surface2 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="small" style={{ fontSize: 13 }}>Este mes ahorrá</T>
              <T style={{ fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{money(falta)}{falta < goal.plan.monthly ? <Text style={{ fontSize: 13, fontWeight: "400", color: colors.muted }}> de {money(goal.plan.monthly)}</Text> : null}</T>
            </View>
            <Button label="Ya los separé" busy={busy} onPress={() => run(() => onSeparar(goal, falta))} accessibilityLabel={"Ya separé " + money(falta) + " para " + goal.name} style={{ paddingHorizontal: 16 }} />
          </View>
        ) : <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>Lo de este mes ya está. Seguís con {money(goal.plan.monthly)} por mes.</T>}
    </Card>
  );
}
