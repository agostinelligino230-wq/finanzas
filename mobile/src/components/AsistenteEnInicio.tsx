import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router, type Href } from "expo-router";
import { money } from "../../../shared/format";
import { mesEnTexto } from "../../../shared/metas";
import { cortoDia, type Analisis, type Estado } from "../lib/asistente";
import { useColors, type Colors } from "../lib/theme";
import { Cara, GESTO } from "./Cara";
import { Icon } from "./Icon";
import { Anillo, Barra, Card, Numero, T, styles } from "./ui";

export const colorDeEstado = (colors: Colors, estado: Estado) => ({ "sin-datos": colors.muted, poco: colors.income, bien: colors.income, atencion: colors.warningFill, mucho: colors.expense })[estado];

// La que tiene la fecha más cercana; si ninguna tiene plan, la primera sin completar.
export const metaEnCurso = ({ metas }: Analisis) => metas.filter((item) => !item.completa).sort((a, b) => (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"))[0];

// En Inicio: cómo venís y los dos totales del mes (gastar y ahorrar) en una tarjeta; la meta que está más cerca, en otra.
export function AsistenteEnInicio({ analisis }: { analisis: Analisis }) {
  const colors = useColors();
  const meta = metaEnCurso(analisis);
  const { queda, limite, ahorrado, faltaAhorrar } = analisis;
  const hayTotales = queda !== null && queda > 0;
  const usado = limite && queda !== null ? 100 - (queda / limite) * 100 : 0;
  const parte = meta ? Math.floor((meta.goal.saved / meta.goal.target) * 100) : 0;
  return (
    <>
      <Card style={{ padding: 14, gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityHint="Abre Pris" onPress={() => router.navigate("/asistente")} style={({ pressed }) => [styles.row, { minHeight: 48, opacity: pressed ? 0.7 : 1 }]}>
          <Cara size={44} gesto={GESTO[analisis.estado]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontSize: 16, fontWeight: "700" }}>{analisis.titulo}</T>
            {hayTotales ? null : <T variant="small" style={{ fontSize: 14, lineHeight: 19 }}>{analisis.detalle}</T>}
          </View>
          <Icon name="ChevronRight" size={18} color={colors.muted} />
        </Pressable>
        {hayTotales ? (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Total to="/asistente" titulo="Podés gastar" monto={queda} detalle={"hasta el " + cortoDia(analisis.to)} parte={usado} color={colorDeEstado(colors, analisis.estado)} />
            {faltaAhorrar > 0 ? <Total to="/ahorro" titulo={analisis.conPlan ? "Tenés que ahorrar" : "Te conviene ahorrar"} monto={faltaAhorrar} detalle="este mes" parte={(ahorrado / (ahorrado + faltaAhorrar)) * 100} color={colors.primaryStrong} />
              : ahorrado > 0 ? <Total to="/ahorro" titulo="Ya ahorraste" monto={ahorrado} detalle="este mes" parte={100} color={colors.income} /> : null}
          </View>
        ) : null}
      </Card>
      {meta ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/ahorro")} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card style={[styles.row, { gap: 16 }]}>
            <Anillo parte={parte}><Text allowFontScaling={false} style={{ fontSize: 14, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] }}>{parte} %</Text></Anillo>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <T variant="small" style={{ fontSize: 13 }}>{meta.nuevo ? "Ajustá el plan de tu meta" : meta.goal.plan ? "Tu meta para " + mesEnTexto(meta.goal.plan.due) : "Tu meta"}</T>
              <T numberOfLines={1} style={{ fontSize: 18, fontWeight: "700" }}>{meta.goal.name}</T>
              <T variant="small" style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}><Text style={{ fontWeight: "700", color: colors.text }}>{money(meta.goal.saved)}</Text> de {money(meta.goal.target)}</T>
            </View>
            <Icon name="ChevronRight" size={18} color={colors.muted} />
          </Card>
        </Pressable>
      ) : null}
    </>
  );
}

function Total({ to, titulo, monto, detalle, parte, color }: { to: Href; titulo: string; monto: number; detalle: string; parte: number; color: string }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate(to)} style={({ pressed }) => ({ flex: 1, minWidth: 0, padding: 12, borderRadius: 16, backgroundColor: colors.surface2, opacity: pressed ? 0.7 : 1 })}>
      <T variant="small" numberOfLines={1} style={{ fontSize: 13 }}>{titulo}</T>
      <Numero value={monto} style={{ fontSize: 20, letterSpacing: -0.3 }} />
      <T variant="small" numberOfLines={1} style={{ marginBottom: 8 }}>{detalle}</T>
      <Barra parte={parte} color={color} />
    </Pressable>
  );
}
