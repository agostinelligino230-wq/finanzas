import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { money } from "../../../shared/format";
import { mesEnTexto } from "../../../shared/metas";
import { cortoDia, type Analisis } from "../lib/asistente";
import { useColors } from "../lib/theme";
import { Cara, GESTO } from "./Cara";
import { Seccion } from "./Seccion";
import { Barra, Card, T, TituloSeccion } from "./ui";

// La que tiene la fecha más cercana; si ninguna tiene plan, la primera sin completar.
export const metaEnCurso = ({ metas }: Analisis) => metas.filter((item) => !item.completa).sort((a, b) => (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"))[0];

const conPunto = (texto: string) => (/[.!?…]$/.test(texto) ? texto : texto + ".");

// En Inicio: cómo venís y los dos totales del mes, cuánto podés gastar y cuánto ahorrar. Es la única tarjeta de la pantalla.
export function PrisEnInicio({ analisis }: { analisis: Analisis }) {
  const colors = useColors();
  const { queda, ahorrado, faltaAhorrar } = analisis;
  const monto = (value: number) => <Text style={{ fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(value)}</Text>;
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Abre Pris" onPress={() => router.navigate("/asistente")} style={({ pressed }) => ({ marginTop: 8, opacity: pressed ? 0.75 : 1 })}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 20 }}>
        <Cara size={80} gesto={GESTO[analisis.estado]} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: "600", letterSpacing: -0.4, color: colors.text }}>{conPunto(analisis.titulo)}</Text>
          {queda !== null && queda > 0 ? (
            <>
              <T style={{ fontSize: 16, lineHeight: 24 }}>Podés gastar {monto(queda)} hasta el {cortoDia(analisis.to)}.</T>
              {faltaAhorrar > 0 ? <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{analisis.conPlan ? "Tenés que ahorrar " : "Te conviene ahorrar "}{monto(faltaAhorrar)} este mes.</T>
                : ahorrado > 0 ? <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>Ya ahorraste {monto(ahorrado)} este mes.</T> : null}
            </>
          ) : <T style={{ fontSize: 16, lineHeight: 24 }}>{analisis.detalle}</T>}
        </View>
      </Card>
    </Pressable>
  );
}

// La meta que está más cerca, con lo que falta.
export function MetaEnInicio({ analisis }: { analisis: Analisis }) {
  const colors = useColors();
  const meta = metaEnCurso(analisis);
  if (!meta) return null;
  const { name, saved, target, plan } = meta.goal;
  const parte = Math.floor((saved / target) * 100);
  const dato = { fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"] as "tabular-nums"[] };
  return (
    <Seccion>
      <Pressable accessibilityRole="button" accessibilityHint="Abre tus metas" onPress={() => router.push("/ahorro")} style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.7 : 1 })}>
        <TituloSeccion title={"Meta: " + name + (plan ? ", para " + mesEnTexto(plan.due) : "")}><Text style={{ fontSize: 22, lineHeight: 28, fontWeight: "600", letterSpacing: -0.4, color: colors.text, fontVariant: ["tabular-nums"] }}>{parte} %</Text></TituloSeccion>
        <Barra parte={parte} alto={12} color={colors.chartExpense} fondo={colors.border} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 }}>
          <T style={dato} color={colors.muted}>{money(saved)} de {money(target)}</T>
          <T style={dato} color={colors.muted}>Faltan {money(Math.max(0, target - saved))}</T>
        </View>
        {meta.nuevo ? <T style={{ fontSize: 14, lineHeight: 20, fontWeight: "600" }} color={colors.primaryText}>Ajustá el plan de tu meta</T> : null}
      </Pressable>
    </Seccion>
  );
}
