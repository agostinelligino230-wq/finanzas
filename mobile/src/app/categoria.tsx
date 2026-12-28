import { View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { findCategory } from "../../../shared/categorias";
import { money, monthLabel } from "../../../shared/format";
import { monthTotals } from "../../../shared/movimientos";
import { useAuth } from "../lib/auth";
import { useMiCobro } from "../lib/cobro";
import { useCategories } from "../lib/categories";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { SheetScreen } from "../components/fixedUi";
import { MovementRow } from "../components/movements";
import { CategoryIcon, T, styles } from "../components/ui";

export default function CategoriaScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Categoria userId={session.user.id} />;
}

// Los movimientos de una categoría en el mes elegido. Se abre desde Inicio.
function Categoria({ userId }: { userId: string }) {
  const { id, tipo, mes } = useLocalSearchParams<{ id: string; tipo: string; mes: string }>();
  const colors = useColors();
  const data = useMovements(userId);
  const { categories } = useCategories(userId);
  const cobro = useMiCobro(userId);
  const kind = tipo === "ingreso" ? "ingreso" : "gasto";
  const category = findCategory(categories, kind, id);
  const delTipo = monthTotals(data.movements, mes, cobro).items.filter((item) => item.type === kind);
  const items = delTipo.filter((item) => item.category === id);
  const suma = (list: typeof items) => list.reduce((sum, item) => sum + item.amount, 0);
  const total = suma(items);
  return (
    <SheetScreen title={category.name}>
      <View style={styles.row}>
        <CategoryIcon category={category} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 26, fontWeight: "700", letterSpacing: -0.4, color: colors.text, fontVariant: ["tabular-nums"] }}>{money(total)}</Text>
          <T variant="small" style={{ fontSize: 13 }}>{monthLabel(mes)}{total > 0 ? " · " + Math.round((total / suma(delTipo)) * 100) + " % de tus " + (kind === "gasto" ? "gastos" : "ingresos") : ""}</T>
        </View>
      </View>
      {items.length === 0 ? <T variant="small" style={{ fontSize: 14, textAlign: "center", paddingVertical: 24 }}>No quedan movimientos en esta categoría.</T> : (
        <View>{items.map((item, index) => <View key={item.id} style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border }}><MovementRow item={item} categories={categories} onTogglePaid={data.togglePaid} showDay /></View>)}</View>
      )}
    </SheetScreen>
  );
}
