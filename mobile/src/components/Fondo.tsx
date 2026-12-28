import { useEffect, useId, type ReactNode } from "react";
import { Animated, Easing, View, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import { quieto } from "../lib/movimiento";
import { useColors } from "../lib/theme";

// Los nombres de los degradados van sin los signos que usa React: adentro de url(#…) no se leen.
export const useIdSvg = () => "g" + useId().replace(/[^a-z0-9]/gi, "");

// El cuadro principal de cada pantalla: oscuro y liso en los dos temas, con el texto en blanco.
export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[{ borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, backgroundColor: colors.hero }, style]}>{children}</View>;
}

// Lo que entra en pantalla: aparece una vez, subiendo apenas.
export function Aparece({ children, demora = 0, style }: { children: ReactNode; demora?: number; style?: StyleProp<ViewStyle> }) {
  const entrada = useAnimatedValue(quieto() ? 1 : 0);
  useEffect(() => {
    if (quieto()) { entrada.setValue(1); return; }
    const animacion = Animated.timing(entrada, { toValue: 1, duration: 450, delay: demora, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animacion.start();
    return () => animacion.stop();
  }, [entrada, demora]);
  return <Animated.View style={[{ opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }, style]}>{children}</Animated.View>;
}

// Una barra que crece desde su base (eje "y") o desde la izquierda (eje "x").
export function Crece({ eje, demora = 0, style }: { eje: "x" | "y"; demora?: number; style: StyleProp<ViewStyle> }) {
  const parte = useAnimatedValue(quieto() ? 1 : 0);
  useEffect(() => {
    if (quieto()) { parte.setValue(1); return; }
    const animacion = Animated.timing(parte, { toValue: 1, duration: 700, delay: demora, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animacion.start();
    return () => animacion.stop();
  }, [parte, demora]);
  return <Animated.View style={[style, eje === "x" ? { transformOrigin: "left", transform: [{ scaleX: parte }] } : { transformOrigin: "bottom", transform: [{ scaleY: parte }] }]} />;
}
