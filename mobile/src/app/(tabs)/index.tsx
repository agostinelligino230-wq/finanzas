import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text } from "../../components/Texto";
import { router } from "expo-router";
import { monthLabel, money, shiftMonth, usd } from "../../../../shared/format";
import { currentCycle, cycleText } from "../../../../shared/cobro";
import { findCategory } from "../../../../shared/categorias";
import { compararConElAnterior } from "../../../../shared/comparar";
import { monthTotals, type MovementType } from "../../../../shared/movimientos";
import { useAuth } from "../../lib/auth";
import { useMiCobro } from "../../lib/cobro";
import { useCategories } from "../../lib/categories";
import { useMovements } from "../../lib/movements";
import { useColors } from "../../lib/theme";
import { useAsistente } from "../../lib/asistente";
import { AsistenteEnInicio } from "../../components/AsistenteEnInicio";
import { CargaSola } from "../../components/CargaSola";
import { Hero } from "../../components/Fondo";
import { Icon } from "../../components/Icon";
import { MesAMes } from "../../components/MesAMes";
import { MovementRow, ReviewList } from "../../components/movements";
import { PendingPayments } from "../../components/obligations";
import { Cabecera } from "../../components/Perfil";
import { StatementSources } from "../../components/statements";
import { UbicacionAlAbrir } from "../../components/ubicacion";
import { Barra, Card, CategoryIcon, ErrorBox, Loading, Numero, Screen, Segmented, T, TituloConEnlace } from "../../components/ui";

const ULTIMOS = 5; // Cuántos movimientos se ven en Inicio; el resto, en Movimientos.

export default function Home() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const colors = useColors();
  const data = useMovements(userId);
  const { categories } = useCategories(userId);
  const cobro = useMiCobro(userId);
  const [month, setMonth] = useState(() => currentCycle(cobro));
  const [tab, setTab] = useState<MovementType>("gasto");
  const { analisis } = useAsistente(userId);

  const totals = useMemo(() => monthTotals(data.movements, month, cobro), [data.movements, month, cobro]);
  const cambio = useMemo(() => compararConElAnterior(data.movements, month, cobro), [data.movements, month, cobro]);
  const ultimos = useMemo(() => [...totals.items].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, ULTIMOS), [totals.items]);
  const dollars = totals.items.filter((item) => item.type === "ingreso" && item.currency === "USD");
  const dollarTotal = dollars.reduce((sum, item) => sum + (item.original ?? 0), 0);

  // Sin datos todavía (cargando, o falló la primera carga): nunca $ 0 ni «no hay gastos».
  const known = data.loaded;
  const waiting = !known && !data.error;
  const groups = useMemo(() => {
    const map = new Map<string, number>();
    totals.items.filter((item) => item.type === tab).forEach((item) => map.set(item.category, (map.get(item.category) ?? 0) + item.amount));
    return [...map.entries()].map(([id, total]) => ({ category: findCategory(categories, tab, id), total })).sort((a, b) => b.total - a.total);
  }, [totals.items, categories, tab]);
  const tabTotal = groups.reduce((sum, group) => sum + group.total, 0);
  const flecha = (icon: string, label: string, offset: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => setMonth(shiftMonth(month, offset))} style={({ pressed }) => ({ width: 38, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 0.85 })}><Icon name={icon} size={18} color={colors.heroText} /></Pressable>
  );
  const nota = (texto: string) => <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 12, marginTop: 4 }}>{texto}</Text>;

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.reload}>
      <Cabecera saludo title="Así viene tu mes" />
      <Hero>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Text style={{ color: colors.heroText, opacity: 0.85, fontSize: 14, fontWeight: "500" }}>Disponible</Text>
          <View style={{ flexDirection: "row", alignItems: "center", marginRight: -6, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.12)" }}>
            {flecha("ChevronLeft", "Mes anterior", -1)}
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: colors.heroText, fontSize: 13, fontWeight: "600" }}>{monthLabel(month).replace(" de ", " ")}</Text>
              {cycleText(month, cobro) ? <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 11 }}>{cycleText(month, cobro)}</Text> : null}
            </View>
            {flecha("ChevronRight", "Mes siguiente", 1)}
          </View>
        </View>
        <View style={{ height: 54, justifyContent: "center", marginTop: 6 }}>
          {waiting ? <View style={{ alignItems: "flex-start" }} accessibilityLabel="Cargando tu disponible"><ActivityIndicator color={colors.heroText} /></View>
            : !known ? <Text accessibilityLabel="Sin datos" style={{ color: colors.heroText, fontSize: 42, fontWeight: "700" }}>—</Text>
            : <Numero value={totals.available} style={{ color: totals.available < 0 ? "#ff8c9b" : colors.heroText, fontSize: 42, letterSpacing: -1 }} />}
        </View>
        {known ? <Text style={{ color: colors.heroText, opacity: 0.85, fontSize: 14 }}>{totals.available < 0 ? "Salió más de lo que entró" : "Lo que te queda de este mes"}</Text> : null}
        {known && totals.pending > 0 ? nota("Incluye " + money(totals.pending) + " que todavía no pagaste") : null}
        {dollarTotal > 0 ? nota("Tus ingresos incluyen " + usd(dollarTotal)) : null}
      </Hero>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Flujo tipo="ingreso" monto={known ? totals.income : null} cambio={cambio.ingresos} contra={cambio.contra} />
        <Flujo tipo="gasto" monto={known ? totals.expense : null} cambio={cambio.gastos} contra={cambio.contra} />
      </View>

      <ErrorBox message={data.error} onRetry={data.reload} />
      <CargaSola userId={userId} />
      <UbicacionAlAbrir userId={userId} />
      {known && month === analisis.month ? <AsistenteEnInicio analisis={analisis} /> : null}
      <ReviewList cerrada items={data.toReview} onConfirm={data.confirm} onRemove={data.remove} />
      <StatementSources userId={userId} onlyPending />
      <PendingPayments userId={userId} month={month} available={totals.available} />

      {waiting ? <Loading label="Cargando tus movimientos…" /> : !known ? null : (
        <>
          <MesAMes movements={data.movements} month={month} cobro={cobro} />
          <Card style={{ gap: 12 }}>
            <Segmented suave value={tab} onChange={setTab} options={[{ value: "gasto", label: "Gastos" }, { value: "ingreso", label: "Ingresos" }]} />
            {groups.length === 0 ? <T variant="small" style={{ textAlign: "center", fontSize: 14, paddingVertical: 24 }}>{tab === "gasto" ? "Todavía no hay gastos este mes." : "Todavía no hay ingresos este mes."}</T> : (
              <ScrollView key={tab} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
                {groups.map(({ category, total }) => (
                  <Pressable key={category.id} accessibilityRole="button" accessibilityLabel={category.name + ", " + money(total)} accessibilityHint="Abre los movimientos de esta categoría" onPress={() => router.push({ pathname: "/categoria", params: { id: category.id, tipo: tab, mes: month } })}
                    style={({ pressed }) => ({ width: 118, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, opacity: pressed ? 0.7 : 1 })}>
                    <CategoryIcon category={category} size={36} />
                    <Text numberOfLines={1} style={{ marginTop: 10, fontSize: 13, color: colors.muted }}>{category.name}</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginBottom: 8, fontSize: 15, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(total)}</Text>
                    <Barra parte={(total / tabTotal) * 100} color={category.color} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </Card>
          {ultimos.length > 0 ? (
            <Card style={{ paddingBottom: 4 }}>
              <TituloConEnlace title="Últimos movimientos" enlace="Ver todos" onPress={() => router.navigate("/movimientos")} />
              {ultimos.map((item, index) => <View key={item.id} style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border }}><MovementRow item={item} categories={categories} showDay /></View>)}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

// Lo que entró o lo que salió, cuánto cambió contra el mes anterior a la misma altura, y el botón para cargar a mano. monto null: todavía no se sabe.
function Flujo({ tipo, monto, cambio, contra }: { tipo: MovementType; monto: number | null; cambio: number | null; contra: string }) {
  const colors = useColors();
  const entra = tipo === "ingreso";
  const bien = cambio !== null && (cambio > 0) === entra;
  return (
    <Card style={{ flex: 1, minWidth: 0, padding: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: entra ? colors.incomeSoft : colors.primarySoft }}><Icon name={entra ? "ArrowDownLeft" : "ArrowUpRight"} size={19} strokeWidth={2.3} color={entra ? colors.income : colors.primaryText} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={entra ? "Cargar un ingreso" : "Cargar un gasto"} hitSlop={8} onPress={() => router.push({ pathname: "/agregar", params: { tipo } })}
          style={({ pressed }) => ({ height: 34, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, borderRadius: 17, backgroundColor: entra ? colors.accent : colors.primary, opacity: pressed ? 0.75 : 1 })}>
          <Icon name="Plus" size={15} strokeWidth={2.8} color={entra ? colors.accentText : "#ffffff"} />
          <Text maxFontSizeMultiplier={1.15} style={{ fontSize: 13, fontWeight: "700", color: entra ? colors.accentText : "#ffffff" }}>Cargar</Text>
        </Pressable>
      </View>
      <Text style={{ marginTop: 8, fontSize: 14, color: colors.muted }}>{entra ? "Ingresos" : "Gastos"}</Text>
      {monto === null ? <Text style={{ fontSize: 20, fontWeight: "700", color: colors.muted }}>—</Text> : <Numero value={monto} style={{ fontSize: 20, letterSpacing: -0.3 }} />}
      {monto !== null && cambio !== null ? <Text numberOfLines={1} accessibilityLabel={(cambio > 0 ? "Subió " : "Bajó ") + Math.abs(cambio) + " por ciento contra " + contra + ", a esta altura del mes"} style={{ marginTop: 2, fontSize: 12, color: colors.muted }}><Text style={{ fontWeight: "600", color: bien ? colors.income : colors.expense }}>{cambio > 0 ? "↑" : "↓"} {Math.abs(cambio)} %</Text> vs. {contra}</Text> : null}
    </Card>
  );
}
