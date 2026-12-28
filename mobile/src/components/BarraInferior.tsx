import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, View, useWindowDimensions } from "react-native";
import { Text } from "./Texto";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import Svg, { Path } from "react-native-svg";
import { useColors } from "../lib/theme";
import { Cara, type Gesto } from "./Cara";
import { Icon } from "./Icon";

const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: "Inicio", icon: "House" }, movimientos: { label: "Movim.", icon: "ListOrdered" }, asistente: { label: "Pris", icon: "" }, fijos: { label: "Fijos", icon: "CalendarClock" }, tarjetas: { label: "Tarjetas", icon: "CreditCard" },
};
const ALTO = 60;
const LOMA = 24; // Cuánto sube la pestaña del medio.
const MEDIO = 94;

// La barra de abajo tiene una pestaña en el medio y ahí vive Pris; a cada lado, dos secciones. Es parte de la barra: no tapa nada.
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
  const borde = `M0 ${LOMA}H${c - 61}A14 14 0 0 0 ${c - 47} 10V9.5A8 8 0 0 1 ${c - 39} 1.5H${c + 39}A8 8 0 0 1 ${c + 47} 9.5V10A14 14 0 0 0 ${c + 61} ${LOMA}H${width}`;

  return (
    <View pointerEvents="box-none" accessibilityRole="tablist" style={{ height: alto, marginTop: -LOMA }}>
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
              style={({ pressed }) => [{ height: medio ? ALTO + LOMA - 4 : ALTO, alignItems: "center", justifyContent: "flex-end", gap: medio ? 3 : 5, paddingBottom: 9, opacity: pressed ? 0.7 : 1 }, medio ? { width: MEDIO } : { flex: 1 }]}>
              {medio ? (
                <View>
                  <Cara size={50} gesto={gesto} festeja />
                  {avisos > 0 ? <View style={{ position: "absolute", right: -8, top: -2, minWidth: 22, height: 22, paddingHorizontal: 4, borderRadius: 11, borderWidth: 2, borderColor: colors.barra, backgroundColor: "#d92c4e", alignItems: "center", justifyContent: "center" }}><Text allowFontScaling={false} style={{ color: "#ffffff", fontSize: 11, lineHeight: 14, fontWeight: "600" }}>{avisos}</Text></View> : null}
                </View>
              ) : <Icon name={tab.icon} size={23} strokeWidth={active ? 2.3 : 1.9} color={active ? colors.text : colors.muted} />}
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 11, fontWeight: active ? "600" : "500", color: active ? colors.text : colors.muted }}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
