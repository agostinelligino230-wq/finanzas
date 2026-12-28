import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { BORDE, CAJA, CARA, FILO, FORMA, GIRO, NUBES, OJOS_Y, REFLEJO, TINTE, type Gesto, type Trazo } from "../../../shared/pris";
import type { Estado } from "../lib/asistente";
import { quieto } from "../lib/movimiento";
import { useIdSvg } from "./Fondo";

// Pris. Cambia de gesto según cómo venís, y mira a los costados mientras piensa.
export type { Gesto };
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const trazo = ({ d, relleno, linea }: Trazo) => <Path key={d} d={d} fill={relleno ?? "none"} stroke={linea ? "#ffffff" : undefined} strokeWidth={linea} strokeLinecap="round" strokeLinejoin="round" />;

export function Cara({ size = 40, gesto = "tranquilo", style }: { size?: number; gesto?: Gesto; style?: StyleProp<ViewStyle> }) {
  const ojos = useAnimatedValue(0);
  const flota = useAnimatedValue(0);
  const u = size / 344;
  const grande = size >= 56;

  useEffect(() => {
    ojos.setValue(0);
    if (quieto()) return;
    const ir = (toValue: number, duration: number) => Animated.timing(ojos, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    if (gesto === "piensa") {
      const mira = Animated.loop(Animated.sequence([ir(-1, 375), ir(1, 750), ir(0, 375)]));
      mira.start();
      return () => mira.stop();
    }
    // Entre un parpadeo y otro no hay nada animándose: no gasta batería.
    let animacion: Animated.CompositeAnimation | null = null;
    const reloj = setInterval(() => { animacion = Animated.sequence([ir(1, 90), ir(0, 130)]); animacion.start(); }, gesto === "atento" ? 3400 : 5200);
    return () => { clearInterval(reloj); animacion?.stop(); };
  }, [gesto, ojos]);

  // Cuando se ve en grande, flota apenas. En la barra de abajo queda en su lugar.
  useEffect(() => {
    if (!grande || quieto()) return;
    const ir = (toValue: number) => Animated.timing(flota, { toValue, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const vaiven = Animated.loop(Animated.sequence([ir(1), ir(0)]));
    vaiven.start();
    return () => { vaiven.stop(); flota.setValue(0); };
  }, [grande, flota]);

  const movimiento = gesto === "piensa" ? [{ translateX: Animated.multiply(ojos, 14 * u) }]
    : gesto === "contento" ? [{ translateY: Animated.multiply(ojos, -12 * u) }]
    : [{ scaleY: ojos.interpolate({ inputRange: [0, 1], outputRange: [1, 0.08] }) }];

  return (
    <Animated.View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={[{ width: size, height: size, transform: [{ translateY: Animated.multiply(flota, -size * 0.045) }] }, style]}>
      <Cuerpo size={size} gesto={gesto} />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ["50%", (OJOS_Y - 72) * u, 0], transform: movimiento }]}>
        <Svg width={size} height={size} viewBox={CAJA}>
          {CARA[gesto].ojos.map(trazo)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const VUELTA = 2800;
const CADA = 16_000;

// Los colores de adentro dan una vuelta cada tanto y quedan donde estaban; mientras piensa, giran seguido.
function useGiro(piensa: boolean) {
  const [giro, setGiro] = useState(0);
  useEffect(() => {
    setGiro(0);
    if (quieto()) return;
    let frame = 0;
    const girar = (ms: number, seguido: boolean) => {
      const inicio = Date.now();
      frame = requestAnimationFrame(function paso() {
        const k = (Date.now() - inicio) / ms;
        if (!seguido && k >= 1) { setGiro(0); return; }
        setGiro(360 * (seguido ? k % 1 : k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
        frame = requestAnimationFrame(paso);
      });
    };
    if (piensa) { girar(1400, true); return () => cancelAnimationFrame(frame); }
    const reloj = setInterval(() => girar(VUELTA, false), CADA);
    return () => { clearInterval(reloj); cancelAnimationFrame(frame); };
  }, [piensa]);
  return giro;
}

function Cuerpo({ size, gesto }: { size: number; gesto: Gesto }) {
  const id = useIdSvg();
  const giro = useGiro(gesto === "piensa");
  const nube = (nombre: string, x: number, y: number, r: number, color: string, fuerza: number) => (
    <RadialGradient key={nombre} id={id + nombre} gradientUnits="userSpaceOnUse" cx={x} cy={y} fx={x} fy={y} r={r}><Stop offset="0" stopColor={color} stopOpacity={fuerza} /><Stop offset="0.5" stopColor={color} stopOpacity={fuerza * 0.45} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient>
  );
  return (
    <Svg width={size} height={size} viewBox={CAJA}>
      <Defs>
        <LinearGradient id={id + "tinte"} gradientUnits="userSpaceOnUse" x1="180" y1="90" x2="180" y2="404"><Stop offset="0" stopColor={TINTE.arriba} /><Stop offset="0.5" stopColor={TINTE.medio} /><Stop offset="1" stopColor={TINTE.abajo} /></LinearGradient>
        <LinearGradient id={id + "borde"} gradientUnits="userSpaceOnUse" x1="70" y1="120" x2="300" y2="400"><Stop offset="0" stopColor={BORDE[0]} /><Stop offset="0.35" stopColor={BORDE[1]} /><Stop offset="0.65" stopColor={BORDE[2]} /><Stop offset="1" stopColor={BORDE[3]} /></LinearGradient>
        <LinearGradient id={id + "brillo"} gradientUnits="userSpaceOnUse" x1="90" y1="130" x2="190" y2="250"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.26} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></LinearGradient>
        {NUBES.map(({ id: nombre, x, y, r, color, fuerza }) => nube(nombre, x, y, r, color, fuerza))}
        {nube("reflejo", REFLEJO.x, REFLEJO.y, REFLEJO.r, "#dfe6ff", REFLEJO.fuerza)}
        <ClipPath id={id + "forma"}><Path d={FORMA} /></ClipPath>
      </Defs>
      <Path d={FORMA} fill={`url(#${id}tinte)`} />
      <G clipPath={`url(#${id}forma)`}>
        <G transform={`rotate(${giro.toFixed(1)} ${GIRO.x} ${GIRO.y})`}>
          {NUBES.map(({ id: nombre, x, y, r }) => <Circle key={nombre} cx={x} cy={y} r={r} fill={`url(#${id}${nombre})`} />)}
        </G>
        <Circle cx={REFLEJO.x} cy={REFLEJO.y} r={REFLEJO.r} fill={`url(#${id}reflejo)`} />
        <Path d={FORMA} fill="none" stroke={`url(#${id}brillo)`} strokeWidth={FILO * 2} />
      </G>
      <Path d={FORMA} fill="none" stroke={`url(#${id}borde)`} strokeWidth={FILO / 2} />
      {CARA[gesto].quieto.map(trazo)}
    </Svg>
  );
}
