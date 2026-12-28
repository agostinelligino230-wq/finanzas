import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { countedFixedRows } from "../../../shared/fijos";
import { todayISO } from "../../../shared/format";
import { preguntasDe, type Respuesta } from "../../../shared/preguntas";
import { useCards } from "../lib/cards";
import { useMiCobro } from "../lib/cobro";
import type { useCuentas } from "../lib/cuentas";
import { useFixed } from "../lib/fixed";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { T } from "./ui";

// Lo que la app no puede saber sola. Se pregunta de a una cosa y se contesta con un toque (shared/preguntas.ts). month: el mes en curso.
export function PreguntaEnInicio({ userId, month, saldos }: { userId: string; month: string; saldos: ReturnType<typeof useCuentas> }) {
  const colors = useColors();
  const cobro = useMiCobro(userId);
  const data = useMovements(userId);
  const fixed = useFixed(userId, month);
  const { cards, statements, loaded: conTarjetas } = useCards(userId);
  const [busy, setBusy] = useState(false);
  const listo = data.loaded && fixed.loaded && conTarjetas && saldos.listas;
  const preguntas = useMemo(() => (listo ? preguntasDe({ movements: data.all, rows: countedFixedRows(fixed.rows, statements, month), month, cards, statements, cuentas: saldos.cuentas, cobraEn: saldos.cobraEn, cobro, today: todayISO() }) : []),
    [listo, data.all, fixed.rows, statements, month, cards, saldos.cuentas, saldos.cobraEn, cobro]);
  const pregunta = preguntas[0];
  if (!pregunta) return null;

  const guardar = async ({ cambios, cobraEn, pagar }: Respuesta) => {
    if (pagar && !(await fixed.pay(pagar.row, pagar.amount, true, pagar.con))) return;
    if (cambios.length > 0 && !(await data.responder(cambios))) return;
    if (cobraEn && !(await saldos.cobrarEn(cobraEn))) return;
    if (pagar) await data.reload();
  };
  const responder = async (respuesta: Respuesta) => { setBusy(true); await guardar(respuesta); setBusy(false); };
  const { opciones, no } = pregunta;
  const unica = opciones.length === 1;
  const boton = (key: string, label: string, detalle: string | undefined, respuesta: Respuesta, suave: boolean) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => responder(respuesta)}
      style={({ pressed }) => ({ flex: unica ? 1 : undefined, minHeight: 48, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: suave ? "transparent" : colors.border, backgroundColor: suave ? colors.primarySoft : "transparent", opacity: busy ? 0.6 : pressed ? 0.8 : 1 })}>
      <Text style={{ fontSize: 16, lineHeight: 20, fontWeight: "600", textAlign: unica || !suave ? "center" : "left", color: suave ? colors.primaryText : colors.text }}>{label}</Text>
      {detalle ? <Text style={{ fontSize: 14, lineHeight: 20, textAlign: unica ? "center" : "left", color: colors.primaryText }}>{detalle}</Text> : null}
    </Pressable>
  );
  return (
    <View accessibilityLiveRegion="polite" style={{ marginTop: 12, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, gap: 4 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2, color: colors.text }}>{pregunta.titulo}</Text>
      <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{pregunta.detalle}</T>
      <View style={{ marginTop: 8, gap: 10, flexDirection: unica ? "row" : "column" }}>
        {opciones.map((opcion) => boton(opcion.id, opcion.label, opcion.detalle, opcion.respuesta, true))}
        {boton("no", no.label, undefined, no.respuesta, false)}
      </View>
      {preguntas.length > 1 ? <T style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }} color={colors.muted}>{preguntas.length === 2 ? "Después de esta queda una más." : "Después de esta quedan " + (preguntas.length - 1) + " más."}</T> : null}
    </View>
  );
}
