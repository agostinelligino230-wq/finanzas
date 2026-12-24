import { useEffect } from "react";
import { Animated, Easing, StyleSheet, View, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import type { Estado } from "../lib/asistente";
import { quieto } from "../lib/movimiento";
import { useIdSvg } from "./Fondo";

// La marca del asistente, la misma que en la web: una moneda con ojos. Cambia de gesto según cómo venís, y mira a los costados mientras piensa.
export type Gesto = "tranquilo" | "contento" | "atento" | "piensa";
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

export function Cara({ size = 40, gesto = "tranquilo", style }: { size?: number; gesto?: Gesto; style?: StyleProp<ViewStyle> }) {
  const id = useIdSvg();
  const ojos = useAnimatedValue(0);
  const vuelta = useAnimatedValue(0);
  const u = size / 64; // El dibujo está hecho sobre un cuadrado de 64.

  useEffect(() => {
    ojos.setValue(0);
    vuelta.setValue(0);
    if (quieto()) return;
    const ir = (toValue: number, duration: number) => Animated.timing(ojos, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    if (gesto === "piensa") {
      const mira = Animated.loop(Animated.sequence([ir(-1, 375), ir(1, 750), ir(0, 375)]));
      const gira = Animated.loop(Animated.timing(vuelta, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
      mira.start();
      gira.start();
      return () => { mira.stop(); gira.stop(); };
    }
    // Entre un parpadeo y otro no hay nada animándose: no gasta batería.
    let animacion: Animated.CompositeAnimation | null = null;
    const reloj = setInterval(() => { animacion = Animated.sequence([ir(1, 90), ir(0, 130)]); animacion.start(); }, gesto === "atento" ? 3400 : 5200);
    return () => { clearInterval(reloj); animacion?.stop(); };
  }, [gesto, ojos, vuelta]);

  const gestoDeOjos = gesto === "piensa" ? [{ translateX: Animated.multiply(ojos, 4 * u) }]
    : gesto === "contento" ? [{ translateY: Animated.multiply(ojos, -3 * u) }]
    : gesto === "atento" ? [{ translateY: Animated.multiply(ojos, -2.5 * u) }, { scaleY: ojos.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }]
    : [{ scaleY: ojos.interpolate({ inputRange: [0, 1], outputRange: [1, 0.08] }) }];
  const ojo = { position: "absolute" as const, top: 24 * u, width: 7.5 * u, height: 15 * u, borderRadius: 3.75 * u, backgroundColor: "#ffffff" };

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={id + "f"} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#3cf0ab" /><Stop offset="0.48" stopColor="#2f8fae" /><Stop offset="1" stopColor="#7a4ff2" /></LinearGradient>
          <RadialGradient id={id + "b"} cx="32%" cy="22%" r="60%"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.55} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></RadialGradient>
        </Defs>
        <Circle cx="32" cy="32" r="26" fill={`url(#${id}f)`} />
        <Circle cx="32" cy="32" r="26" fill={`url(#${id}b)`} />
        <Circle cx="32" cy="32" r="21.5" fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={1.5} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: gestoDeOjos }]}>
        {gesto === "contento" ? <Svg width={size} height={size} viewBox="0 0 64 64"><Path d="M19.5 34.5q4.5-8 9 0M35.5 34.5q4.5-8 9 0" fill="none" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" /></Svg>
          : <><View style={[ojo, { left: 20.5 * u }]} /><View style={[ojo, { left: 36 * u }]} /></>}
      </Animated.View>
      {gesto === "piensa" ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: vuelta.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
          <Svg width={size} height={size} viewBox="0 0 64 64"><Circle cx="32" cy="32" r="30" fill="none" stroke="#3cf0ab" strokeWidth={2.5} strokeLinecap="round" strokeDasharray={[44, 145]} /></Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}
