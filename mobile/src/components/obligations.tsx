import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { money, todayISO } from "../../../shared/format";
import { countedFixedRows, upcomingReminders } from "../../../shared/fijos";
import { yaSumadoDelResumen } from "../../../shared/compras-tarjeta";
import { cardMonthSummary } from "../../../shared/tarjetas";
import { useCards } from "../lib/cards";
import { useMiCobro } from "../lib/cobro";
import { useFixed } from "../lib/fixed";
import { useMovements } from "../lib/movements";
import { radius, useColors } from "../lib/theme";
import { ProviderIcon } from "./ProviderIcon";
import { Desplegable, T, styles } from "./ui";

// Lo que falta pagar del mes en Inicio: gastos fijos y tarjetas sin marcar como pagados.
// Con «available» (el disponible del mes) muestra cuánto queda si se paga todo, como la web.
export function PendingPayments({ userId, month, available }: { userId: string; month: string; available?: number }) {
  const colors = useColors();
  const fixed = useFixed(userId, month);
  const cobro = useMiCobro(userId);
  const { cards, items, statements, payments } = useCards(userId);
  const { all } = useMovements(userId);

  const pendingFixed = countedFixedRows(fixed.rows, statements, month).filter((row) => !row.paid && row.amount > 0);
  const reminders = upcomingReminders(fixed.rows, month, todayISO(), cobro);
  const pendingCards = cards.map((card) => ({ card, summary: cardMonthSummary(items, statements, card.id, month, payments) })).filter((entry) => !entry.summary.payment && entry.summary.total > 0);
  const pendingTotal = pendingFixed.reduce((sum, row) => sum + row.amount, 0) + pendingCards.reduce((sum, entry) => sum + entry.summary.total, 0);
  if (pendingTotal === 0) return null;

  const pay = (tipo: "fijo" | "tarjeta", id: string) => router.push({ pathname: "/pagar", params: { tipo, id, mes: month } });
  // Lo que falta pagar de Naranja X que ya se descontó, compra por compra.
  const yaDescontado = pendingCards.reduce((sum, { card, summary }) => sum + yaSumadoDelResumen(all, cards, card.id, month, summary.total), 0);
  const left = available !== undefined ? available - pendingTotal + yaDescontado : null;

  const proximo = reminders[0];

  return (
    <Desplegable icon="CalendarClock" title={"Te falta pagar " + money(pendingTotal)} detail={proximo ? proximo.row.item.name + " vence " + (proximo.days === 0 ? "hoy" : proximo.days === 1 ? "mañana" : "en " + proximo.days + " días") : undefined}>
      {pendingFixed.map((row, index) => (
        <PendingRow key={row.item.id} first={index === 0} title={row.item.name} detail={"Vence el " + row.item.dueDay} amount={row.amount} onPress={() => pay("fijo", row.item.id)} />
      ))}
      {pendingCards.map(({ card, summary }, index) => (
        <PendingRow key={card.id} first={pendingFixed.length === 0 && index === 0} title={"Tarjeta " + card.name} detail={card.dueDay ? "Vence el " + card.dueDay : summary.statement ? "Resumen del mail" : "Cuotas y débitos"} amount={summary.total} onPress={() => pay("tarjeta", card.id)}
          icon={<ProviderIcon name={card.name} color={card.color} provider={card.provider} size={28} />} />
      ))}
      {left !== null ? (
        <View style={{ paddingTop: 8 }}>
          <T style={{ fontSize: 14 }}>Si pagás todo, te quedan <Text style={{ fontWeight: "700", color: left < 0 ? colors.expense : colors.text, fontVariant: ["tabular-nums"] }}>{money(left)}</Text></T>
          {yaDescontado > 0 ? <T variant="small">{money(yaDescontado)} de la tarjeta ya se descontaron, compra por compra.</T> : null}
        </View>
      ) : null}
    </Desplegable>
  );
}

function PendingRow({ title, detail, amount, first, icon, onPress }: { title: string; detail: string; amount: number; first: boolean; icon?: ReactNode; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={"Pagar " + title + ", " + money(amount)} onPress={onPress}
      style={({ pressed }) => [styles.row, { minHeight: 52, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T numberOfLines={1} style={{ fontSize: 14, fontWeight: "500" }}>{title}</T>
        <T variant="small" numberOfLines={1}>{detail}</T>
      </View>
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] }}>{money(amount)}</Text>
      <View style={{ height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primaryText }}>Pagar</Text>
      </View>
    </Pressable>
  );
}
