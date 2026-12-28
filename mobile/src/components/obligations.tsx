import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { money, todayISO } from "../../../shared/format";
import { countedFixedRows } from "../../../shared/fijos";
import { cuandoVence } from "../../../shared/vence";
import { yaSumadoDelResumen } from "../../../shared/compras-tarjeta";
import { cardMonthSummary } from "../../../shared/tarjetas";
import { useCards } from "../lib/cards";
import { useMiCobro } from "../lib/cobro";
import { useFixed } from "../lib/fixed";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { ProviderIcon } from "./ProviderIcon";
import { Seccion } from "./Seccion";
import { Button, Numero, T, TituloSeccion, styles } from "./ui";

const A_LA_VISTA = 4;

// Lo que falta pagar del mes en Inicio: gastos fijos y tarjetas sin marcar como pagados.
// Con «available» (el disponible del mes) muestra cuánto queda si se paga todo, como la web. conSaldos: sale de los saldos de las cuentas.
export function PendingPayments({ userId, month, available, conSaldos = false }: { userId: string; month: string; available?: number; conSaldos?: boolean }) {
  const colors = useColors();
  const fixed = useFixed(userId, month);
  const cobro = useMiCobro(userId);
  const { cards, items, statements, payments } = useCards(userId);
  const { all } = useMovements(userId);
  const [todos, setTodos] = useState(false);

  const pendingFixed = countedFixedRows(fixed.rows, statements, month).filter((row) => !row.paid && row.amount > 0);
  const pendingCards = cards.map((card) => ({ card, summary: cardMonthSummary(items, statements, card.id, month, payments) })).filter((entry) => !entry.summary.payment && entry.summary.total > 0);
  const pendingTotal = pendingFixed.reduce((sum, row) => sum + row.amount, 0) + pendingCards.reduce((sum, entry) => sum + entry.summary.total, 0);
  if (pendingTotal === 0) return null;

  const pay = (tipo: "fijo" | "tarjeta", id: string) => router.push({ pathname: "/pagar", params: { tipo, id, mes: month } });
  // Lo que falta pagar de Naranja X que ya se descontó, compra por compra. Con saldos, todavía no salió de ninguna cuenta.
  const yaDescontado = conSaldos ? 0 : pendingCards.reduce((sum, { card, summary }) => sum + yaSumadoDelResumen(all, cards, card.id, month, summary.total), 0);
  const left = available !== undefined ? available - pendingTotal + yaDescontado : null;

  const filas = [
    ...pendingFixed.map((row) => <PendingRow key={row.item.id} title={row.item.name} detail={cuandoVence(month, row.item.dueDay, todayISO(), cobro)} amount={row.amount} onPress={() => pay("fijo", row.item.id)} />),
    ...pendingCards.map(({ card, summary }) => (
      <PendingRow key={card.id} title={"Tarjeta " + card.name} detail={card.dueDay ? cuandoVence(month, card.dueDay, todayISO(), cobro) : summary.statement ? "Resumen del mail" : "Cuotas y débitos"} amount={summary.total} onPress={() => pay("tarjeta", card.id)}
        icon={<ProviderIcon name={card.name} color={card.color} provider={card.provider} size={28} />} />
    )),
  ];

  return (
    <Seccion>
      <TituloSeccion title="Te falta pagar"><Numero value={pendingTotal} style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.4 }} /></TituloSeccion>
      <View style={{ marginTop: 10 }}>{todos ? filas : filas.slice(0, A_LA_VISTA)}</View>
      {filas.length > A_LA_VISTA ? <Button variant="ghost" label={todos ? "Ver menos" : "Ver todos (" + filas.length + ")"} onPress={() => setTodos(!todos)} /> : null}
      {left !== null ? (
        <View style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 }}>
          <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>Si pagás todo, te quedan <Text style={{ fontWeight: "600", color: left < 0 ? colors.expense : colors.text, fontVariant: ["tabular-nums"] }}>{money(left)}</Text></T>
          {yaDescontado > 0 ? <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{money(yaDescontado)} de la tarjeta ya se descontaron, compra por compra.</T> : null}
        </View>
      ) : null}
    </Seccion>
  );
}

function PendingRow({ title, detail, amount, icon, onPress }: { title: string; detail: string; amount: number; icon?: ReactNode; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={"Pagar " + title + ", " + money(amount)} onPress={onPress}
      style={({ pressed }) => [styles.row, { minHeight: 60, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T numberOfLines={1} style={{ fontSize: 16, lineHeight: 22, fontWeight: "500" }}>{title}</T>
        <T numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }} color={colors.muted}>{detail}</T>
      </View>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(amount)}</Text>
      <View style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primaryText }}>Pagar</Text>
      </View>
    </Pressable>
  );
}
