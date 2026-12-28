import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, useAnimatedValue, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { BORDE, BORDE_VERDE, CON_PLATA, DURA, FILO, FORMA, GIRO, NUBES, PASOS, PASOS_TE, PISO, REFLEJO, ROSTROS, SIGNO, SIGNO_COLOR, TE, TE_DURA, TINTE, VISTA, ZETA, ZETAS_DURA, acomodar, cuadros, medida, sorbos, suenos, type Cuadro, type Entrada, type Gesto, type Sorbo, type Trazo, type Zeta } from "../../../shared/pris";
import type { Estado } from "../lib/asistente";
import { movimiento, quieto } from "../lib/movimiento";
import { useFestejo } from "../lib/plata";
import { useIdSvg } from "./Fondo";

// Pris, el asistente. Cambia de gesto según cómo venís; con «festeja», se le ponen los ojos en $ cuando entra plata; y cuando piensa, toma té. Dormida, le salen ZZZ.
export type { Gesto };
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const CAJA = `${VISTA.x} ${VISTA.y} ${VISTA.lado} ${VISTA.lado}`;
const LADO = 124; // Lo que se mueve por su cuenta (cada ojo, la taza, la mano) vive en su propio cuadradito, centrado en él: así gira en su lugar.
type Punto = readonly [number, number];
type Curva = Animated.AnimatedInterpolation<number> | number;

const trazo = ({ d, relleno, linea, color }: Trazo, i: number) => <Path key={i} d={d} fill={relleno ?? "none"} stroke={color} strokeWidth={linea} strokeLinecap="round" strokeLinejoin="round" />;

// Un dibujito centrado en su punto. u: cuánto mide en pantalla cada unidad del dibujo.
function Pieza({ en: [x, y], u, opacidad, mueve, children }: { en: Punto; u: number; opacidad?: Curva; mueve?: object[]; children: ReactNode }) {
  const lado = LADO * u;
  return (
    <Animated.View style={{ position: "absolute", left: (x - VISTA.x - LADO / 2) * u, top: (y - VISTA.y - LADO / 2) * u, width: lado, height: lado, opacity: opacidad ?? 1, transform: (mueve ?? []) as never }}>
      <Svg width={lado} height={lado} viewBox={`${-LADO / 2} ${-LADO / 2} ${LADO} ${LADO}`}>{children}</Svg>
    </Animated.View>
  );
}

export function Cara({ size = 40, gesto = "tranquilo", festeja = false, style }: { size?: number; gesto?: Gesto; festeja?: boolean; style?: StyleProp<ViewStyle> }) {
  const ojos = useAnimatedValue(0);
  const flota = useAnimatedValue(0);
  const plata = useAnimatedValue(0);
  const escena = useAnimatedValue(0);
  const festejo = useFestejo();
  const ultimo = useRef(festejo.vez); // Lo que pasó antes de que esta Pris apareciera no se festeja.
  const [tipo, setTipo] = useState<Entrada | null>(null);
  const u = size / VISTA.lado;
  const grande = size >= 56;
  const m = medida(size), rostro = ROSTROS[gesto];
  const conTe = gesto === "piensa" && m.extras, conZetas = gesto === "duerme" && m.extras;

  useEffect(() => {
    if (!festeja || festejo.vez === ultimo.current) return;
    ultimo.current = festejo.vez;
    setTipo(festejo.tipo);
  }, [festeja, festejo]);

  // Entró plata: un solo valor recorre todos los cuadros. Con menos movimiento, los signos aparecen quietos y se van.
  useEffect(() => {
    if (!tipo) return;
    if (quieto()) {
      plata.setValue(0.5);
      const reloj = setTimeout(() => setTipo(null), DURA[tipo] * 1000);
      return () => clearTimeout(reloj);
    }
    plata.setValue(0);
    const animacion = Animated.timing(plata, { toValue: 1, duration: DURA[tipo] * 1000, easing: Easing.linear, useNativeDriver: true });
    animacion.start(({ finished }) => { if (finished) setTipo(null); });
    return () => animacion.stop();
  }, [tipo, plata]);

  // La escena del té se repite mientras piensa, y las ZZZ mientras duerme.
  useEffect(() => {
    escena.setValue(0);
    if (!(conTe || conZetas) || quieto()) return;
    const animacion = Animated.loop(Animated.timing(escena, { toValue: 1, duration: (conTe ? TE_DURA : ZETAS_DURA) * 1000, easing: Easing.linear, useNativeDriver: true }));
    animacion.start();
    return () => animacion.stop();
  }, [conTe, conZetas, escena]);

  // El resto del tiempo: parpadea cada tanto y, si piensa sin lugar para la taza, mira a los costados.
  useEffect(() => {
    ojos.setValue(0);
    if (quieto() || tipo || conTe || gesto === "duerme") return;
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
  }, [gesto, tipo, conTe, ojos]);

  // Cuando se ve en grande, flota apenas. En la barra de abajo queda en su lugar.
  useEffect(() => {
    if (!grande || movimiento() !== "completo") return;
    const ir = (toValue: number) => Animated.timing(flota, { toValue, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const vaiven = Animated.loop(Animated.sequence([ir(1), ir(0)]));
    vaiven.start();
    return () => { vaiven.stop(); flota.setValue(0); };
  }, [grande, flota]);

  const lista = useMemo(() => (tipo ? cuadros(tipo) : null), [tipo]);
  const curva = (leer: (cuadro: Cuadro) => number): Curva => (lista ? plata.interpolate({ inputRange: PASOS, outputRange: lista.map(leer) }) : 1);
  const toma = (leer: (s: Sorbo) => number) => escena.interpolate({ inputRange: PASOS_TE, outputRange: sorbos.map(leer) });
  const zeta = (i: number, leer: (z: Zeta) => number) => escena.interpolate({ inputRange: PASOS_TE, outputRange: suenos.map((s) => leer(s[i]!)) });
  const gira = (leer: (s: Sorbo) => number) => escena.interpolate({ inputRange: PASOS_TE, outputRange: sorbos.map((s) => leer(s).toFixed(2) + "deg") });

  const cuerpo = lista ? [{ translateY: curva((c) => c.salto * u) }, { scaleY: curva((c) => c.alto) }] : conTe ? [{ rotate: gira((s) => s.inclina) }] : [];
  const vivos = (i: 0 | 1) => lista ? [{ scaleY: curva((c) => c.ojos[i].abierto) }]
    : conTe ? [{ translateX: toma((s) => s.ojos.x * u) }, { translateY: toma((s) => s.ojos.y * u) }, { scaleY: toma((s) => s.ojos.abierto) }]
    : gesto === "piensa" ? [{ translateX: Animated.multiply(ojos, 14 * u) }]
    : gesto === "contento" ? [{ translateY: Animated.multiply(ojos, -12 * u) }]
    : [{ scaleY: ojos.interpolate({ inputRange: [0, 1], outputRange: [1, 0.08] }) }];

  return (
    <Animated.View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={[{ width: size, height: size, transform: [{ translateY: Animated.multiply(flota, -size * 0.045) }] }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: ["50%", (PISO - VISTA.y) * u, 0], transform: cuerpo as never }]}>
        <Cuerpo size={size} gira={gesto === "piensa" ? (conTe ? 8000 : 1400) : 0} />
        {lista ? <Animated.View style={[StyleSheet.absoluteFill, { opacity: curva((c) => c.verde) }]}><BordeVerde size={size} /></Animated.View> : null}

        {([0, 1] as const).map((i) => (
          <Pieza key={"ojo" + i} en={acomodar(rostro.ojos[i], m.escala)} u={u} opacidad={lista && m.signo ? curva((c) => 1 - c.ojos[i].signo) : 1} mueve={vivos(i)}>
            <G transform={`scale(${m.escala})`}>{rostro.ojo.map(trazo)}</G>
          </Pieza>
        ))}
        {m.boca ? (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: lista && m.signo ? curva((c) => 1 - c.signo) : 1 }]}>
            <Svg width={size} height={size} viewBox={CAJA}><G transform={`translate(180 308) scale(${m.escala}) translate(-180 -308)`}>{rostro.boca.map(trazo)}{rostro.cejas.map(trazo)}</G></Svg>
          </Animated.View>
        ) : null}

        {lista && m.signo ? (
          <>
            {([0, 1] as const).map((i) => (
              <Pieza key={"signo" + i} en={CON_PLATA.ojos[i]} u={u} opacidad={curva((c) => c.ojos[i].signo)} mueve={[{ scaleX: curva((c) => c.ojos[i].ancho) }]}>
                <Path transform={`scale(${m.signo!.escala})`} d={SIGNO} fill="none" stroke={SIGNO_COLOR} strokeWidth={m.signo!.trazo / m.signo!.escala} strokeLinecap="round" strokeLinejoin="round" />
              </Pieza>
            ))}
            {m.signo.boca ? <Animated.View style={[StyleSheet.absoluteFill, { opacity: curva((c) => c.signo) }]}><Svg width={size} height={size} viewBox={CAJA}>{trazo(CON_PLATA.boca, 0)}</Svg></Animated.View> : null}
          </>
        ) : null}

        {conZetas ? [0, 1, 2].map((i) => <Pieza key={"zeta" + i} en={[ZETA.x, ZETA.y]} u={u} opacidad={zeta(i, (z) => z.opacidad)} mueve={[{ translateX: zeta(i, (z) => z.x * u) }, { translateY: zeta(i, (z) => z.y * u) }, { scale: zeta(i, (z) => z.escala) }]}>{ZETA.trazos.map(trazo)}</Pieza>) : null}
        {conTe ? (
          <>
            {TE.cejas.map(({ x, y, trazos }, i) => <Pieza key={"ceja" + i} en={[x, y]} u={u} mueve={[{ translateY: toma((s) => s.cejas[i]! * u) }]}>{trazos.map(trazo)}</Pieza>)}
            <Pieza en={[TE.mano.x, TE.mano.y]} u={u} mueve={[{ translateX: toma((s) => s.mano.x * u) }, { translateY: toma((s) => s.mano.y * u) }]}>{TE.mano.trazos.map(trazo)}</Pieza>
            {TE.vapor.map(({ x, y, trazos }, i) => <Pieza key={"vapor" + i} en={[x, y]} u={u} opacidad={toma((s) => s.vapor[i]!.opacidad)} mueve={[{ translateY: toma((s) => s.vapor[i]!.y * u) }]}>{trazos.map(trazo)}</Pieza>)}
            <Pieza en={[TE.plato.x, TE.plato.y]} u={u}>{TE.plato.trazos.map(trazo)}</Pieza>
            <Pieza en={[TE.taza.x, TE.taza.y]} u={u} mueve={[{ translateX: toma((s) => s.taza.x * u) }, { translateY: toma((s) => s.taza.y * u) }, { rotate: gira((s) => s.taza.giro) }]}>{TE.taza.trazos.map(trazo)}</Pieza>
          </>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const VUELTA = 2800;
const CADA = 16_000;

// Los colores de adentro dan una vuelta cada tanto y quedan donde estaban; mientras piensa, giran seguido. seguido: cuánto tarda esa vuelta, o 0.
function useGiro(seguido: number) {
  const [giro, setGiro] = useState(0);
  useEffect(() => {
    setGiro(0);
    if (quieto()) return;
    let frame = 0;
    const girar = (ms: number, repite: boolean) => {
      const inicio = Date.now();
      frame = requestAnimationFrame(function paso() {
        const k = (Date.now() - inicio) / ms;
        if (!repite && k >= 1) { setGiro(0); return; }
        setGiro(360 * (repite ? k % 1 : k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
        frame = requestAnimationFrame(paso);
      });
    };
    if (seguido) { girar(seguido, true); return () => cancelAnimationFrame(frame); }
    const reloj = setInterval(() => girar(VUELTA, false), CADA);
    return () => { clearInterval(reloj); cancelAnimationFrame(frame); };
  }, [seguido]);
  return giro;
}

const DONDE = [0, 0.35, 0.65, 1];
const filo = (id: string, colores: readonly string[]) => <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="70" y1="120" x2="300" y2="400">{colores.map((color, i) => <Stop key={i} offset={DONDE[i]} stopColor={color} />)}</LinearGradient>;

function BordeVerde({ size }: { size: number }) {
  const id = useIdSvg();
  return <Svg width={size} height={size} viewBox={CAJA}><Defs>{filo(id, BORDE_VERDE)}</Defs><Path d={FORMA} fill="none" stroke={`url(#${id})`} strokeWidth={FILO} /></Svg>;
}

function Cuerpo({ size, gira }: { size: number; gira: number }) {
  const id = useIdSvg();
  const giro = useGiro(gira);
  const nube = (nombre: string, x: number, y: number, r: number, color: string, fuerza: number) => (
    <RadialGradient key={nombre} id={id + nombre} gradientUnits="userSpaceOnUse" cx={x} cy={y} fx={x} fy={y} r={r}><Stop offset="0" stopColor={color} stopOpacity={fuerza} /><Stop offset="0.5" stopColor={color} stopOpacity={fuerza * 0.45} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient>
  );
  return (
    <Svg width={size} height={size} viewBox={CAJA}>
      <Defs>
        <LinearGradient id={id + "tinte"} gradientUnits="userSpaceOnUse" x1="180" y1="90" x2="180" y2="404">{TINTE.map((color, i) => <Stop key={i} offset={i / 2} stopColor={color} />)}</LinearGradient>
        {filo(id + "borde", BORDE)}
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
    </Svg>
  );
}
