import "expo-sqlite/localStorage/install";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { invitacion } from "../../../shared/reinicio";
import { useColors } from "../lib/theme";
import { Button, T } from "./ui";

// «Ahora no» vale para ese mes: al siguiente se ofrece otra vez.
const CLAVE = "finanzas-reinicio";
const dijoQueNo = (month: string) => { try { return localStorage.getItem(CLAVE) === month; } catch { return false; } };

// Los primeros días del mes, a quien nunca dijo con cuánto arrancó (ofrecerReinicio). Mientras está, las otras preguntas esperan.
export function ReinicioEnInicio({ month, venia, children }: { month: string | null; venia: boolean; children: ReactNode }) {
  const colors = useColors();
  const [no, setNo] = useState<string | null>(null);
  if (month === null || no === month || dijoQueNo(month)) return children;
  const { titulo, detalle, boton } = invitacion(month, venia);
  return (
    <View style={{ marginTop: 12, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, gap: 4 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2, color: colors.text }}>{titulo}</Text>
      <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{detalle}</T>
      <View style={{ marginTop: 8, gap: 10, flexDirection: "row" }}>
        <Button variant="soft" label={boton} onPress={() => router.push("/reinicio")} style={{ flex: 1 }} />
        <Button variant="secondary" label="Ahora no" onPress={() => { try { localStorage.setItem(CLAVE, month); } catch { /* dura hasta cerrar la app */ } setNo(month); }} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
