import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, View, useWindowDimensions } from "react-native";
import { Text } from "./Texto";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import Svg, { Path } from "react-native-svg";
import { useColors } from "../lib/theme";
import { Cara, type Gesto } from "./Cara";
import { Crece } from "./Fondo";
import { Icon } from "./Icon";

const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: "Inicio", icon: "House" }, movimientos: { label: "Movim.", icon: "ListOrdered" }, asistente: { label: "Pris", icon: "" }, cuentas: { label: "Cuentas", icon: "Landmark" }, mas: { label: "Más", icon: "Ellipsis" },
};
const ALTO = 64;
const LOMA = 26; // Cuánto sube en el medio, y el redondeo de las puntas.
const MEDIO = 92;

// La barra de abajo sube en el medio y ahí vive el asistente; a cada lado, dos secciones. Es parte de la barra: no tapa nada.
export function BarraInferior({ state, emitter, navigateToTab, insets, avisos, gesto }: BottomTabBarProps & { avisos: number; gesto: Gesto }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  // En Android el teclado la empujaría arriba de lo que se está escribiendo.
  const [teclado, setTeclado] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subs = [Keyboard.addListener("keyboardDidShow", () => setTeclado(true)), Keyboard.addListener("keyboardDidHide", () => setTeclado(false))];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  if (teclado) return null;

  const alto = LOMA + ALTO + insets.bottom;
  const c = width / 2;
  const borde = `M0 ${LOMA * 2}Q0 ${LOMA} ${LOMA} ${LOMA}H${c - 58}C${c - 34} ${LOMA} ${c - 33} 1 ${c} 1S${c + 34} ${LOMA} ${c + 58} ${LOMA}H${width - LOMA}Q${width} ${LOMA} ${width} ${LOMA * 2}`;

  return (
    <View pointerEvents="box-none" accessibilityRole="tablist" style={{ height: alto, marginTop: -LOMA * 2 }}>
      <Svg pointerEvents="none" width={width} height={alto} style={{ position: "absolute", left: 0, top: 0 }}>
        <Path d={`${borde}V${alto}H0z`} fill={colors.barra} />
        <Path d={borde} fill="none" stroke={colors.border} strokeWidth={1} />
      </Svg>
      <View pointerEvents="box-none" style={{ flexDirection: "row", height: LOMA + ALTO, alignItems: "flex-end" }}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const active = state.index === index;
          const medio = route.name === "asistente";
          const onPress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!active && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={(route.name === "movimientos" ? "Movimientos" : tab.label) + (medio && avisos > 0 ? ", " + avisos + (avisos === 1 ? " aviso" : " avisos") : "")} onPress={onPress}
              style={({ pressed }) => [{ height: medio ? ALTO + LOMA - 7 : ALTO, alignItems: "center", justifyContent: medio ? "flex-end" : "center", gap: 4, opacity: pressed ? 0.7 : 1 }, medio ? { width: MEDIO, paddingBottom: 9 } : { flex: 1 }]}>
              {medio ? (
                <View style={{ position: "absolute", top: 0, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: active ? colors.accent : "transparent" }}>
                  <Cara size={58} gesto={gesto} />
                  {avisos > 0 ? <View style={{ position: "absolute", right: -6, top: -4, minWidth: 22, height: 22, paddingHorizontal: 4, borderRadius: 11, borderWidth: 2, borderColor: colors.barra, backgroundColor: "#d92c4e", alignItems: "center", justifyContent: "center" }}><Text allowFontScaling={false} style={{ color: "#ffffff", fontSize: 11, lineHeight: 14, fontWeight: "700" }}>{avisos}</Text></View> : null}
                </View>
              ) : (
                <>
                  {active ? <Crece eje="x" style={{ position: "absolute", top: 0, width: 32, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.accent }} /> : null}
                  <Icon name={tab.icon} size={22} strokeWidth={active ? 2.4 : 1.9} color={active ? colors.accent : colors.muted} />
                </>
              )}
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 11, fontWeight: active ? "600" : "500", color: active ? colors.text : colors.muted }}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
