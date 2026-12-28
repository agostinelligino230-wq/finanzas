import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { money, monthLabel, shiftMonth, shortMonth } from "../../../shared/format";
import { inCycle, type Cobro } from "../../../shared/cobro";
import { sinMesesVacios } from "../../../shared/comparar";
import type { Movement } from "../../../shared/movimientos";
import { useColors } from "../lib/theme";
import { Crece } from "./Fondo";
import { Card, TituloConEnlace, styles } from "./ui";

const MESES = 6;
const ALTO = 128;

// Lo que entró y lo que salió en los últimos seis meses. Tocando un mes se ven sus montos; el detalle completo está en Gráficos.
export function MesAMes({ movements, month, cobro }: { movements: Movement[]; month: string; cobro: Cobro }) {
  const colors = useColors();
  const [elegido, setElegido] = useState<string | null>(null);
  const data = useMemo(() => sinMesesVacios(Array.from({ length: MESES }, (_, index) => {
    const id = shiftMonth(month, index - MESES + 1);
    const items = movements.filter((item) => inCycle(item.date, id, cobro));
    const suma = (type: Movement["type"]) => items.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);
    return { id, entro: suma("ingreso"), salio: suma("gasto") };
  }), (row) => row.entro + row.salio > 0), [movements, month, cobro]);
  const max = Math.max(1, ...data.flatMap((row) => [row.entro, row.salio]));
  // Con un solo mes no hay nada que comparar.
  if (data.filter((row) => row.entro + row.salio > 0).length < 2) return null;
  const actual = data.find((row) => row.id === elegido) ?? data[data.length - 1];
  const barra = (value: number, color: string, orden: number) => <Crece eje="y" demora={orden * 45} style={{ width: "34%", maxWidth: 16, height: value > 0 ? Math.max(2, (value / max) * (ALTO - 8)) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color }} />;
  return (
    <Card style={{ gap: 6 }}>
      <TituloConEnlace title="Mes a mes" enlace="Gráficos" onPress={() => router.push("/graficos")} />
      <View style={{ flexDirection: "row", gap: 4, height: ALTO, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {data.map((row, index) => (
          <Pressable key={row.id} accessibilityRole="button" accessibilityState={{ selected: row.id === actual.id }} accessibilityLabel={monthLabel(row.id) + ": entró " + money(row.entro) + ", salió " + money(row.salio)} onPress={() => setElegido(row.id)}
            style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: row.id === actual.id ? colors.surface2 : "transparent" }}>
            {barra(row.entro, colors.chartIncome, index)}{barra(row.salio, colors.chartExpense, index + 1)}
          </Pressable>
        ))}
      </View>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", gap: 4 }}>
        {data.map((row) => <Text key={row.id} numberOfLines={1} style={{ flex: 1, textAlign: "center", fontSize: 12, fontWeight: row.id === actual.id ? "700" : "400", color: row.id === actual.id ? colors.text : colors.muted }}>{shortMonth(row.id)}</Text>)}
      </View>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
        {([["Entró", actual.entro, colors.chartIncome], ["Salió", actual.salio, colors.chartExpense]] as const).map(([titulo, monto, color]) => (
          <View key={titulo} style={[styles.row, { flex: 1, minWidth: 0, gap: 6 }]}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontSize: 14, color: colors.muted }}>{titulo} <Text style={{ fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(monto)}</Text></Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
