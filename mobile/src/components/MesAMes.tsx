import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Pressable, View, useAnimatedValue } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { money, monthLabel, shiftMonth, shortMonth } from "../../../shared/format";
import { inCycle, type Cobro } from "../../../shared/cobro";
import { sinMesesVacios } from "../../../shared/comparar";
import { marcas, textoMarca } from "../../../shared/escala";
import { totalesDe, type Movement } from "../../../shared/movimientos";
import { quedoAfuera, sobranteDe } from "../../../shared/reinicio";
import { quieto } from "../lib/movimiento";
import { useColors } from "../lib/theme";
import { Crece } from "./Fondo";
import { Seccion } from "./Seccion";
import { Button, Numero, T, TituloSeccion, styles } from "./ui";

const MESES = 6;
const ALTO = 168;
const PIE = 34; // Donde va el nombre de cada mes.
const TOPE = 161; // Hasta dónde llega la barra más alta.

// Lo que entró y lo que salió en los últimos seis meses, o desde el mes en que empezó de cero. Tocando un mes se ven sus montos; el detalle completo está en Gráficos.
export function MesAMes({ movements, month, cobro }: { movements: Movement[]; month: string; cobro: Cobro }) {
  const colors = useColors();
  const [elegido, setElegido] = useState<string | null>(null);
  const [ancho, setAncho] = useState(0);
  const data = useMemo(() => sinMesesVacios(Array.from({ length: MESES }, (_, index) => shiftMonth(month, index - MESES + 1)).filter((id) => id === month || !quedoAfuera(id, cobro)).map((id) => {
    const { income, expense, available } = totalesDe(movements.filter((item) => inCycle(item.date, id, cobro)));
    return { id, entro: income, salio: expense, quedo: available + sobranteDe(id, movements, cobro) }; // Lo que quedó ya viene sin lo ahorrado.
  }), (row) => row.entro + row.salio > 0), [movements, month, cobro]);
  const encontrado = data.findIndex((row) => row.id === elegido);
  const lugar = encontrado === -1 ? data.length - 1 : encontrado;
  const actual = data[lugar];
  // Con un solo mes no hay nada que comparar.
  if (!actual || data.filter((row) => row.entro + row.salio > 0).length < 2) return null;

  const max = Math.max(1, ...data.flatMap((row) => [row.entro, row.salio]));
  const eje = max >= 1_000_000 ? 38 : 50;
  const columna = Math.max(0, ancho - eje) / data.length;
  const alto = (value: number) => (value > 0 ? Math.max(2, (value / max) * TOPE) : 0);
  const barra = (value: number, color: string, orden: number) => <Crece eje="y" demora={orden * 45} style={{ width: "36%", maxWidth: 14, height: alto(value), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color }} />;
  return (
    <Seccion style={{ gap: 14 }}>
      <TituloSeccion title="Mes a mes"><T style={{ fontSize: 16 }} color={colors.muted}>{monthLabel(actual.id).replace(/ de \d+$/, "")}</T></TituloSeccion>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 12 }}>
        {([["Ingresos", actual.entro, colors.chartIncome], ["Gastos", actual.salio, colors.chartExpense], ["Te quedó", actual.quedo, null]] as const).map(([titulo, monto, color]) => (
          <View key={titulo} style={{ flex: 1, minWidth: 0 }}>
            <View style={[styles.row, { gap: 6 }]}>
              {color ? <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} /> : null}
              <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{titulo}</T>
            </View>
            <Numero value={monto} style={{ fontSize: 16, lineHeight: 24 }} />
          </View>
        ))}
      </View>
      <View onLayout={({ nativeEvent }) => setAncho(nativeEvent.layout.width)} style={{ height: ALTO + PIE }}>
        {ancho > 0 ? <Elegido desde={eje} ancho={columna} lugar={lugar} color={colors.surface2} /> : null}
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: ALTO }}>
          {[0, ...marcas(max)].map((valor) => (
            <View key={valor} style={{ position: "absolute", left: 0, right: 0, bottom: (valor / max) * TOPE, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text allowFontScaling={false} style={{ fontSize: 12, lineHeight: 16, marginBottom: 1, color: colors.muted, fontVariant: ["tabular-nums"] }}>{textoMarca(valor, max)}</Text>
            </View>
          ))}
        </View>
        <View style={{ position: "absolute", left: eje, right: 0, top: 0, flexDirection: "row" }}>
          {data.map((row, index) => (
            <Pressable key={row.id} accessibilityRole="button" accessibilityState={{ selected: index === lugar }} accessibilityLabel={monthLabel(row.id) + ": ingresos " + money(row.entro) + ", gastos " + money(row.salio)} onPress={() => setElegido(row.id)} style={{ flex: 1, height: ALTO + PIE }}>
              <View style={{ height: ALTO, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2, opacity: index === lugar ? 1 : 0.42 }}>
                {barra(row.entro, colors.chartIncome, index)}{barra(row.salio, colors.chartExpense, index + 1)}
              </View>
              <Text allowFontScaling={false} numberOfLines={1} style={{ marginTop: 7, textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: index === lugar ? "600" : "400", color: index === lugar ? colors.text : colors.muted }}>{shortMonth(row.id)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Button variant="ghost" label="Ver todos los gráficos" onPress={() => router.push("/graficos")} />
    </Seccion>
  );
}

// El fondo del mes elegido se desliza de uno a otro.
function Elegido({ desde, ancho, lugar, color }: { desde: number; ancho: number; lugar: number; color: string }) {
  const x = useAnimatedValue(lugar);
  useEffect(() => {
    if (quieto()) { x.setValue(lugar); return; }
    const viaje = Animated.timing(x, { toValue: lugar, duration: 320, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: true });
    viaje.start();
    return () => viaje.stop();
  }, [x, lugar]);
  return <Animated.View style={{ position: "absolute", left: desde, top: 0, bottom: 0, width: ancho, borderRadius: 8, backgroundColor: color, transform: [{ translateX: Animated.multiply(x, ancho) }] }} />;
}
