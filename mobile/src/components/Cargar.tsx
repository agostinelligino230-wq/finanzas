import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { radius, useColors } from "../lib/theme";
import { Icon } from "./Icon";

// Los dos botones para cargar a mano, con los colores de Inicio: verde lo que entra, morado lo que sale.
export function Cargar() {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      {([["ingreso", "Ingreso", colors.accent, colors.accentText], ["gasto", "Gasto", colors.primary, "#ffffff"]] as const).map(([tipo, label, fondo, color]) => (
        <Pressable key={tipo} accessibilityRole="button" accessibilityLabel={"Cargar un " + tipo} onPress={() => router.push({ pathname: "/agregar", params: { tipo } })}
          style={({ pressed }) => ({ flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: radius.field, backgroundColor: fondo, opacity: pressed ? 0.75 : 1 })}>
          <Icon name="Plus" size={18} strokeWidth={2.6} color={color} />
          <Text style={{ color, fontSize: 15, fontWeight: "700" }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
