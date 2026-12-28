import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { Category } from "../../../shared/categorias";
import { money } from "../../../shared/format";
import type { MovementType } from "../../../shared/movimientos";
import { useColors } from "../lib/theme";
import { Crece } from "./Fondo";
import { Seccion } from "./Seccion";
import { Text } from "./Texto";
import { Button, Segmented, T, TituloSeccion } from "./ui";

const A_LA_VISTA = 6;

// En qué se fue (o de dónde vino) la plata del mes: una barra por categoría, de la más grande a la más chica. Tocando una se ven sus movimientos.
export function CategoriasDelMes({ grupos, tab, onTab, month, mes }: { grupos: { category: Category; total: number }[]; tab: MovementType; onTab: (tab: MovementType) => void; month: string; mes: string }) {
  const colors = useColors();
  const [todas, setTodas] = useState(false);
  const mayor = Math.max(1, ...grupos.map((grupo) => grupo.total));
  const visibles = todas ? grupos : grupos.slice(0, A_LA_VISTA);
  return (
    <Seccion style={{ gap: 10 }}>
      <TituloSeccion title="Categorías"><T style={{ fontSize: 14 }} color={colors.muted}>{tab === "gasto" ? "Gastos" : "Ingresos"} de {mes}</T></TituloSeccion>
      <Segmented suave value={tab} onChange={onTab} options={[{ value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }]} />
      {grupos.length === 0 ? <T variant="small" style={{ textAlign: "center", fontSize: 14, paddingVertical: 24 }}>{tab === "gasto" ? "Todavía no hay gastos este mes." : "Todavía no hay ingresos este mes."}</T> : (
        <View key={tab}>
          {visibles.map(({ category, total }, index) => (
            <Pressable key={category.id} accessibilityRole="button" accessibilityLabel={category.name + ", " + money(total)} accessibilityHint="Abre los movimientos de esta categoría" onPress={() => router.push({ pathname: "/categoria", params: { id: category.id, tipo: tab, mes: month } })}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.6 : 1 })}>
              <Text numberOfLines={1} style={{ width: 92, fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.text }}>{category.name}</Text>
              <View style={{ flex: 1, height: 14 }}><Crece eje="x" demora={index * 45} style={{ width: `${Math.max(1.5, (total / mayor) * 100)}%`, height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: tab === "gasto" ? colors.chartExpense : colors.chartIncome }} /></View>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ width: 92, textAlign: "right", fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(total)}</Text>
            </Pressable>
          ))}
          {grupos.length > A_LA_VISTA ? <Button variant="ghost" label={todas ? "Ver menos" : "Ver las " + grupos.length + " categorías"} onPress={() => setTodas(!todas)} /> : null}
        </View>
      )}
    </Seccion>
  );
}
