import { useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import { money, shiftMonth } from "../../../shared/format";
import { currentCycle, inCycle } from "../../../shared/cobro";
import { sinMesesVacios } from "../../../shared/comparar";
import { useAuth } from "../lib/auth";
import { useMiCobro } from "../lib/cobro";
import { useCategories } from "../lib/categories";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { MonthDetail, MonthlyBars, SeriesLegend, type MonthRow } from "../components/charts";
import { Dona } from "../components/Dona";
import { Card, Encabezado, ErrorBox, Loading, Screen, Segmented, T } from "../components/ui";

type Range = "6" | "12";

export default function GraficosScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Graficos userId={session.user.id} />;
}

function Graficos({ userId }: { userId: string }) {
  const colors = useColors();
  const data = useMovements(userId);
  const { categories } = useCategories(userId);
  const [range, setRange] = useState<Range>("6");
  const cobro = useMiCobro(userId);
  const [selected, setSelected] = useState(() => currentCycle(cobro));
  const movements = data.movements;

  const months = useMemo(() => {
    const count = Number(range);
    const last = currentCycle(cobro);
    return Array.from({ length: count }, (_, index) => shiftMonth(last, index - count + 1));
  }, [range, cobro]);

  const rows = useMemo<MonthRow[]>(() => sinMesesVacios(months.map((month) => {
    const items = movements.filter((item) => inCycle(item.date, month, cobro));
    const income = items.filter((item) => item.type === "ingreso").reduce((sum, item) => sum + item.amount, 0);
    const expense = items.filter((item) => item.type === "gasto").reduce((sum, item) => sum + item.amount, 0);
    const saving = items.filter((item) => item.type === "gasto" && item.category === "ahorro").reduce((sum, item) => sum + item.amount, 0);
    return { month, income, expense, saving, result: income - expense };
  }), (row) => row.income + row.expense > 0), [months, movements, cobro]);

  const current = rows.find((row) => row.month === selected) ?? rows[rows.length - 1];
  const acumulado = movements.reduce((sum, item) => sum + (item.type === "ingreso" ? item.amount : -item.amount), 0);
  const repartos = useMemo(() => rows.map(({ month }) => {
    const gastos = new Map<string, number>();
    movements.filter((item) => item.type === "gasto" && inCycle(item.date, month, cobro)).forEach((item) => gastos.set(item.category, (gastos.get(item.category) ?? 0) + item.amount));
    return { month, gastos };
  }), [rows, movements, cobro]);

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.reload}>
      <Encabezado title="Gráficos" onBack={() => (router.canGoBack() ? router.back() : router.replace("/mas"))} />
      <ErrorBox message={data.error} onRetry={data.reload} />
      {!data.loaded ? (data.error ? null : <Loading label="Cargando tus movimientos…" />) : (
        <>
          <Segmented value={range} onChange={setRange} options={[{ value: "6", label: "Últimos 6 meses" }, { value: "12", label: "Últimos 12 meses" }]} />

          <Dona meses={repartos} month={current.month} onMonth={setSelected} categories={categories} />

          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>Mes a mes</Text>
              <SeriesLegend />
            </View>
            <MonthlyBars data={rows} selected={current.month} onSelect={setSelected} />
            <MonthDetail row={current} />
            <T variant="small">Tocá un mes en el gráfico para ver el detalle. Saldo acumulado de todos los meses: {money(acumulado)}</T>
          </Card>
        </>
      )}
    </Screen>
  );
}
