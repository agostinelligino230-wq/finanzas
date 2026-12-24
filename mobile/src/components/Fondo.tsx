import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import { useFocusEffect } from "expo-router";
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { quieto } from "../lib/movimiento";
import { useColors } from "../lib/theme";

// Los nombres de los degradados van sin los signos que usa React: adentro de url(#…) no se leen.
export const useIdSvg = () => "g" + useId().replace(/[^a-z0-9]/gi, "");

// Las dos luces de atrás, morada arriba y verde al costado.
export function Fondo() {
  const colors = useColors();
  const id = useIdSvg();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id + "m"} cx="92%" cy="0%" rx="85%" ry="42%"><Stop offset="0" stopColor="#7452e8" stopOpacity={colors.luzMorada} /><Stop offset="1" stopColor="#7452e8" stopOpacity={0} /></RadialGradient>
          <RadialGradient id={id + "v"} cx="0%" cy="38%" rx="70%" ry="34%"><Stop offset="0" stopColor="#1fb283" stopOpacity={colors.luzVerde} /><Stop offset="1" stopColor="#1fb283" stopOpacity={0} /></RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}m)`} />
        <Rect width="100%" height="100%" fill={`url(#${id}v)`} />
      </Svg>
    </View>
  );
}

// El cuadro principal de cada pantalla: del verde al morado, con ondas.
export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const id = useIdSvg();
  const [ancho, setAncho] = useState(0);
  return (
    <View onLayout={(event) => setAncho(Math.round(event.nativeEvent.layout.width))} style={[{ borderRadius: 28, overflow: "hidden", padding: 20, backgroundColor: "#17395c" }, style]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#0d5f4b" /><Stop offset="0.46" stopColor="#17395c" /><Stop offset="1" stopColor="#4a2fae" /></LinearGradient></Defs>
        <Rect width="100" height="100" fill={`url(#${id})`} />
      </Svg>
      {ancho > 0 ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: "28%" }]}>
          <Onda ancho={ancho} ms={22000} trazo="M0 120C100 40 100 40 200 120S300 200 400 120 500 40 600 120 700 200 800 120V200H0z" color="#2fdc9c" opacidad={0.13} />
          <Onda ancho={ancho} ms={15000} alReves trazo="M0 150C100 90 100 90 200 150S300 210 400 150 500 90 600 150 700 210 800 150V200H0z" color="#8b6cf5" opacidad={0.3} />
        </View>
      ) : null}
      {children}
    </View>
  );
}

// El dibujo se repite a la mitad: al correrse un ancho entero vuelve a empezar sin que se note. Solo se mueve con la pantalla a la vista.
function Onda({ ancho, ms, trazo, color, opacidad, alReves = false }: { ancho: number; ms: number; trazo: string; color: string; opacidad: number; alReves?: boolean }) {
  const x = useAnimatedValue(0);
  useFocusEffect(useCallback(() => {
    if (quieto()) return;
    x.setValue(0);
    const vuelta = Animated.loop(Animated.timing(x, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    vuelta.start();
    return () => vuelta.stop();
  }, [x, ms]));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { width: ancho * 2, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: alReves ? [-ancho, 0] : [0, -ancho] }) }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 800 200" preserveAspectRatio="none"><Path d={trazo} fill={color} fillOpacity={opacidad} /></Svg>
    </Animated.View>
  );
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
