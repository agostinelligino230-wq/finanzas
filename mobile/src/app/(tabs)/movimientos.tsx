import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "../../components/Texto";
import { money, monthLabel, shiftMonth } from "../../../../shared/format";
import { currentCycle, cycleText, inCycle } from "../../../../shared/cobro";
import { findCategory } from "../../../../shared/categorias";
import { counts, esAhorro, sortMovements } from "../../../../shared/movimientos";
import { useAuth } from "../../lib/auth";
import { useMiCobro } from "../../lib/cobro";
import { useCategories } from "../../lib/categories";
import { useMovements } from "../../lib/movements";
import { radius, useColors } from "../../lib/theme";
import { Cara } from "../../components/Cara";
import { Icon } from "../../components/Icon";
import { Cargar } from "../../components/Cargar";
import { MovementLine, ReviewList } from "../../components/movements";
import { Cabecera } from "../../components/Perfil";
import { Button, Card, ErrorBox, IconButton, Loading, Screen, T } from "../../components/ui";
import { useMes } from "../../lib/mes";

type Filter = "todos" | "gasto" | "ingreso";
const FILTROS: { value: Filter; label: string }[] = [{ value: "todos", label: "Todos" }, { value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }];
const A_LA_VISTA = 8; // Cuántos se ven sin tocar «Ver todos».

// Tres bloques y nada más: cargar, revisar y la lista del mes.
export default function Movements() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const colors = useColors();
  const data = useMovements(userId);
  const { categories } = useCategories(userId);
  const cobro = useMiCobro(userId);
  const [month, setMonth] = useMes(cobro);
  const [filter, setFilter] = useState<Filter>("todos");
  const [buscando, setBuscando] = useState(false);
  const [query, setQuery] = useState("");
  const [todos, setTodos] = useState(false);
  const text = query.trim().toLowerCase();

  const visible = useMemo(() => sortMovements(data.listed.filter((item) => {
    if (!inCycle(item.date, month, cobro)) return false;
    if (filter !== "todos" && (item.type !== filter || esAhorro(item))) return false; // Lo que se separa para ahorrar no es un gasto ni un ingreso.
    return !text || item.description.toLowerCase().includes(text) || findCategory(categories, item.type, item.category).name.toLowerCase().includes(text);
  })), [data.listed, month, filter, text, categories, cobro]);

  const total = visible.filter(counts).reduce((sum, item) => sum + item.amount, 0);
  const detalle = cycleText(month, cobro);
  const lista = todos || text ? visible : visible.slice(0, A_LA_VISTA);
  const irA = (offset: number) => { setMonth(shiftMonth(month, offset)); setTodos(false); };
  const cerrarBusqueda = () => { setBuscando(false); setQuery(""); };

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={data.refreshing} onRefresh={data.reload}>
        <Cabecera title="Movimientos" />
        <ErrorBox message={data.error} onRetry={data.reload} />
        <Cargar />
        <ReviewList items={data.toReview} onConfirm={data.confirm} onRemove={data.remove} />

        <View style={{ marginTop: 12, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 4 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text accessibilityRole="header" numberOfLines={1} style={{ fontSize: 19, fontWeight: "700", letterSpacing: -0.3, color: colors.text }}>{monthLabel(month)}</Text>
              {detalle ? <T variant="small">{detalle}</T> : null}
            </View>
            <IconButton icon="ChevronLeft" label="Mes anterior" onPress={() => irA(-1)} />
            <IconButton icon="ChevronRight" label="Mes siguiente" onPress={() => irA(1)} />
            <IconButton icon={buscando ? "X" : "Search"} label={buscando ? "Cerrar la búsqueda" : "Buscar un movimiento"} onPress={() => (buscando ? cerrarBusqueda() : setBuscando(true))} />
          </View>

          {buscando ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.tarjeta, borderWidth: 1, borderColor: colors.border, borderRadius: radius.field, paddingHorizontal: 16, minHeight: 48 }}>
              <Icon name="Search" size={18} color={colors.muted} />
              <TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Buscar un movimiento" placeholderTextColor={colors.muted} accessibilityLabel="Buscar" returnKeyType="search" style={{ flex: 1, fontSize: 16, color: colors.text, minHeight: 48 }} />
            </View>
          ) : null}

          <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {FILTROS.map(({ value, label }) => (
              <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: filter === value }} onPress={() => { setFilter(value); setTodos(false); }}
                style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: filter === value ? colors.surface2 : "transparent", opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: filter === value ? colors.text : colors.muted }}>{label}</Text>
              </Pressable>
            ))}
            {filter !== "todos" && data.loaded ? <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", paddingRight: 4, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"], color: filter === "ingreso" ? colors.income : colors.text }}>{money(total)}</Text> : null}
          </View>

          {!data.loaded ? (data.error ? null : <Loading label="Cargando tus movimientos…" />) : lista.length === 0 ? (
            <Card style={{ alignItems: "center", paddingVertical: 32, gap: 8 }}>
              {text ? null : <Cara size={84} gesto="duerme" style={{ marginBottom: 6 }} />}
              <T variant="subtitle" style={{ textAlign: "center" }}>{text ? "Nada coincide con «" + query.trim() + "»" : filter === "gasto" ? "No hay gastos en este mes" : filter === "ingreso" ? "No hay ingresos en este mes" : "No hay movimientos en este mes"}</T>
              {text ? <Button label="Borrar la búsqueda" variant="ghost" onPress={cerrarBusqueda} /> : <T variant="small">Cargá uno con los botones de arriba.</T>}
            </Card>
          ) : (
            <Card style={{ paddingVertical: 4 }}>
              {lista.map((item, index) => <View key={item.id} style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border }}><MovementLine item={item} categories={categories} /></View>)}
              {!text && visible.length > A_LA_VISTA ? <Button label={todos ? "Ver menos" : "Ver los " + visible.length + (filter === "gasto" ? " gastos" : filter === "ingreso" ? " ingresos" : " movimientos")} variant="ghost" onPress={() => setTodos(!todos)} /> : null}
            </Card>
          )}
        </View>
      </Screen>
    </View>
  );
}
