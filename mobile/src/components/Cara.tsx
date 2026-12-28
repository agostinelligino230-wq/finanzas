import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import type { Estado } from "../lib/asistente";
import { quieto } from "../lib/movimiento";
import { useIdSvg } from "./Fondo";

// Pris: el prisma negro con cara, igual que en la web. Cambia de gesto según cómo venís, y mira a los costados mientras piensa.
// Es el único prisma con cara, y no le entra ni le sale luz. El del logo y el de Inicio llevan el $.
export type Gesto = "tranquilo" | "contento" | "atento" | "piensa";
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const FORMA = "M169.2 133.4Q180 112 190.8 133.4L313.2 376.6Q324 398 300 398L60 398Q36 398 46.8 376.6Z";
const CAJA = "8 90 344 330";
const BOCA: Record<Gesto, string> = { tranquilo: "M166 337q14 10 28 0", contento: "M160 328q20.5 23 41 0", atento: "M168 340h24", piensa: "M182 335h19" };

export function Cara({ size = 40, gesto = "tranquilo", style }: { size?: number; gesto?: Gesto; style?: StyleProp<ViewStyle> }) {
  const ojos = useAnimatedValue(0);
  const u = size / 344;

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

  const movimiento = gesto === "piensa" ? [{ translateX: Animated.multiply(ojos, 14 * u) }]
    : gesto === "contento" ? [{ translateY: Animated.multiply(ojos, -12 * u) }]
    : [{ scaleY: ojos.interpolate({ inputRange: [0, 1], outputRange: [1, 0.08] }) }];

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Cuerpo size={size} gesto={gesto} />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ["50%", size / 2 + 34 * u, 0], transform: movimiento }]}>
        <Svg width={size} height={size} viewBox={CAJA}>
          {gesto === "contento" ? <Path d="M128 303q19.5-37 39 0M193 303q19.5-37 39 0" fill="none" stroke="#ffffff" strokeWidth={20} strokeLinecap="round" />
            : gesto === "atento" ? <>{[148, 213].map((x) => <G key={x}><Circle cx={x} cy="288" r="24" fill="#ffffff" /><Circle cx={x} cy="288" r="11" fill="#05090a" /></G>)}</>
            : gesto === "piensa" ? <><Rect x="145" y="256" width="30" height="49" rx="15" fill="#ffffff" /><Rect x="208" y="256" width="30" height="49" rx="15" fill="#ffffff" /></>
            : <><Rect x="133" y="261" width="31" height="56" rx="15.5" fill="#ffffff" /><Rect x="196" y="261" width="31" height="56" rx="15.5" fill="#ffffff" /></>}
        </Svg>
      </Animated.View>
    </View>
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
  const nube = (nombre: string, color: string, fuerza: number) => <RadialGradient id={id + nombre} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color} stopOpacity={fuerza} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient>;
  return (
    <Svg width={size} height={size} viewBox={CAJA}>
      <Defs>
        <LinearGradient id={id + "borde"} x1="120" y1="110" x2="260" y2="400" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffffff" /><Stop offset="0.5" stopColor="#b8f5e2" /><Stop offset="0.8" stopColor="#d9d0ff" /><Stop offset="1" stopColor="#ffffff" /></LinearGradient>
        <LinearGradient id={id + "canto"} x1="180" y1="120" x2="300" y2="400" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.22} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0.03} /></LinearGradient>
        {nube("verde", "#35dba0", 0.5)}{nube("violeta", "#8a5bff", 0.62)}{nube("rosa", "#ff8fc8", 0.32)}
        <ClipPath id={id + "forma"}><Path d={FORMA} /></ClipPath>
      </Defs>
      <Path d={FORMA} fill="#05090a" />
      <G clipPath={`url(#${id}forma)`}>
        <Path d="M180 122L262 392H310Z" fill={`url(#${id}canto)`} />
        <G transform={`rotate(${giro.toFixed(1)} 180 300)`}>
          <Circle cx="106" cy="321" r="93" fill={`url(#${id}verde)`} />
          <Circle cx="254" cy="330" r="98" fill={`url(#${id}violeta)`} />
          <Circle cx="189" cy="219" r="60" fill={`url(#${id}rosa)`} />
        </G>
      </G>
      <Path d={FORMA} fill="none" stroke={`url(#${id}borde)`} strokeWidth={15} strokeLinejoin="round" />
      <Path d={BOCA[gesto]} fill="none" stroke="#ffffff" strokeWidth={11} strokeLinecap="round" />
    </Svg>
  );
}
