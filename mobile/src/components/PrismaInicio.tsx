import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions, type ViewInstance } from "react-native";
import { usePathname } from "expo-router";
import Svg, { Defs, G, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { money } from "../../../shared/format";
import { CORRE_NOMBRE, ESPERA, FIN, LIENZO, LLEGAN_NOMBRES, LUZ_ANCHO, LUZ_DESDE, LUZ_TOCA, PRISMA_EN_CASA, QUEDA, TEXTO_X, TINTAS, TRAZO_PRISMA, TRAZO_SIGNO, cintas, cuadro, lugares, luzDesdeElBorde, luzEn, textoPorcentaje, type Parte, type Tinta } from "../../../shared/prisma";
import { avanzarEntrada, despedirEntrada, leerEntrada, publicarInicio, saltearSiQuieto, useEntrada, useFase } from "../lib/entrada";
import { useLuz, useViaje } from "../lib/movimiento";
import { useColors } from "../lib/theme";
import { Aparece, useIdSvg } from "./Fondo";
import { Text } from "./Texto";

const NOCHE = "#070b0d";
const LUZ = "#fffbea";

const anchoDelDibujo = (pantalla: number) => Math.min(pantalla, 468); // En una pantalla ancha no se agranda más.

function Degrades({ id, extra = 0 }: { id: string; extra?: number }) {
  return (
    <Defs>
      <LinearGradient id={id + "prisma"} x1="120" y1="110" x2="260" y2="440" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#5cf0bd" /><Stop offset="1" stopColor="#119a6f" /></LinearGradient>
      {(Object.keys(TINTAS) as Tinta[]).map((tinta) => <LinearGradient key={tinta} id={id + tinta} x1="0" y1="1" x2="1" y2="0"><Stop offset="0" stopColor={TINTAS[tinta][0]} /><Stop offset="1" stopColor={TINTAS[tinta][1]} /></LinearGradient>)}
      <LinearGradient id={id + "luz"} gradientUnits="userSpaceOnUse" x1={LUZ_DESDE.x - extra} y1={LUZ_DESDE.y - extra * 0.72} x2={LUZ_TOCA.x} y2={LUZ_TOCA.y}><Stop offset="0" stopColor={LUZ} stopOpacity={extra ? 0 : 0.3} /><Stop offset="0.4" stopColor={LUZ} stopOpacity={0.9} /><Stop offset="1" stopColor={LUZ} /></LinearGradient>
      <LinearGradient id={id + "halo"} gradientUnits="userSpaceOnUse" x1="67.4" y1="93" x2="11.6" y2="171"><Stop offset="0" stopColor={LUZ} stopOpacity={0} /><Stop offset="0.5" stopColor={LUZ} stopOpacity={0.42} /><Stop offset="1" stopColor={LUZ} stopOpacity={0} /></LinearGradient>
    </Defs>
  );
}

// Un brillo que se mueve: blanco en el centro y nada en los bordes.
const Brillo = ({ id, x, y = 0, ancho, fuerza }: { id: string; x: number; y?: number; ancho: number; fuerza: number }) => (
  <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={x - ancho} y1={y} x2={x + ancho} y2={y + (y ? ancho : 0)}><Stop offset="0" stopColor="#ffffff" stopOpacity={0} /><Stop offset="0.5" stopColor="#ffffff" stopOpacity={fuerza} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></LinearGradient>
);

// Las cintas y el prisma. Cada tanto los recorre una luz: entra por el prisma y sale por los colores.
function Dibujo({ trazos, vivo, ancho }: { trazos: { tinta: Tinta; d: string }[]; vivo: boolean; ancho: number }) {
  const id = useIdSvg();
  const t = useLuz(vivo);
  const luz = t === null ? null : luzEn(t);
  const visibles = trazos.map(({ tinta, d }, lugar) => ({ tinta, d, lugar })).filter(({ d }) => d);
  return (
    <Svg width={ancho} height={(LIENZO.alto * ancho) / LIENZO.ancho} viewBox={`0 0 ${LIENZO.ancho} ${LIENZO.alto}`}>
      <Degrades id={id} />
      {luz ? (
        <Defs>
          <Brillo id={id + "bp"} x={luz.prisma} y={200} ancho={LUZ_ANCHO.prisma} fuerza={0.42} />
          {visibles.map(({ tinta, lugar }) => <Brillo key={tinta} id={id + "b" + lugar} x={luz.cintas[lugar]!} ancho={LUZ_ANCHO.cinta} fuerza={0.62} />)}
        </Defs>
      ) : null}
      {visibles.map(({ tinta, d }) => <Path key={tinta} d={d} fill={`url(#${id}${tinta})`} />)}
      {luz ? visibles.map(({ tinta, d, lugar }) => <Path key={"b" + tinta} d={d} fill={`url(#${id}b${lugar})`} />) : null}
      <G transform={`translate(${PRISMA_EN_CASA.x} ${PRISMA_EN_CASA.y}) scale(${PRISMA_EN_CASA.escala})`}>
        <Path d={TRAZO_PRISMA} fill={`url(#${id}prisma)`} />
        {luz ? <Path d={TRAZO_PRISMA} fill={`url(#${id}bp)`} /> : null}
        <Path d={TRAZO_SIGNO} fill="none" stroke="#ffffff" strokeWidth={25} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

// El dibujo de Inicio, con cada nombre y su porcentaje al lado de su cinta. partes: null mientras cargan los datos.
// Va de borde a borde de la pantalla: si el contenedor tiene margen, compensalo afuera.
export function PrismaInicio({ partes, entro }: { partes: Parte[] | null; entro: number }) {
  const colors = useColors();
  const width = anchoDelDibujo(useWindowDimensions().width);
  const fase = useFase();
  const caja = useRef<ViewInstance>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const s = width / LIENZO.ancho;
  const letra = s < 0.92 ? 15 : 17; // En teléfonos angostos, para que entren los nombres.
  const lista = partes ?? [];
  const sitios = useMemo(() => lugares(partes ?? []), [partes]);
  // Al cambiar de mes, cada cinta viaja de un valor al otro.
  const viaje = useViaje(sitios.flatMap((sitio) => [sitio.y, sitio.grueso]), sitios.map((sitio) => Math.round(sitio.y) + "-" + sitio.grueso.toFixed(1)).join());
  const trazos = cintas(sitios.map((sitio, i) => ({ ...sitio, y: viaje[i * 2] ?? sitio.y, grueso: viaje[i * 2 + 1] ?? sitio.grueso })));
  const leido = lista.map((parte) => parte.nombre + " " + textoPorcentaje(parte)).join(", ");

  useEffect(() => { publicarInicio({ partes }); }, [partes]);
  useEffect(() => () => clearTimeout(reloj.current), []);
  // Se mide cuando la pantalla terminó de subir (Aparece tarda 450 ms); si no, la entrada terminaría corrida.
  const medir = () => { clearTimeout(reloj.current); reloj.current = setTimeout(() => caja.current?.measureInWindow((_x, y) => publicarInicio({ arriba: y })), 520); };

  return (
    <View ref={caja} onLayout={medir} accessible accessibilityRole="image" accessibilityLabel={partes === null ? "Cargando tu mes" : lista.length === 0 ? "Todavía no hay movimientos este mes" : (lista.some((parte) => parte.id === QUEDA) ? "De " + money(entro) + " que entraron: " : "De lo que gastaste: ") + leido} style={{ width, height: LIENZO.alto * s }}>
      <View style={{ opacity: fase === "lista" ? 1 : 0 }}><Dibujo trazos={trazos} vivo={fase === "lista" && lista.length > 0} ancho={width} /></View>
      {fase === "entrando" ? null : (
        <>
          {entro > 0 ? (
            <Aparece style={{ position: "absolute", left: 20 * s, top: 0 }}>
              <Text maxFontSizeMultiplier={1.15} style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>Entraron</Text>
              <Text maxFontSizeMultiplier={1.15} style={{ fontSize: s < 0.92 ? 13 : 15, lineHeight: 20, fontWeight: "600", color: colors.text }}>{money(entro)}</Text>
            </Aparece>
          ) : null}
          {partes !== null && lista.length === 0 ? (
            <Aparece style={{ position: "absolute", left: TEXTO_X * s - 40, right: 20, top: 96 * s }}>
              <Text maxFontSizeMultiplier={1.15} style={{ fontSize: 16, lineHeight: 24, color: colors.muted }}>Con tu primer movimiento, acá vas a ver en qué se fue.</Text>
            </Aparece>
          ) : null}
          {lista.map((parte, i) => {
            const color = parte.id === QUEDA ? colors.income : colors.text;
            const y = sitios.find((sitio) => sitio.tinta === parte.tinta)?.y ?? 0;
            return (
              <Aparece key={parte.id} demora={i * 60} style={{ position: "absolute", left: TEXTO_X * s, right: 20, top: y * s - 13, flexDirection: "row", gap: 8 }}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ flex: 1, fontSize: letra, lineHeight: 26, fontWeight: "600", letterSpacing: -0.17, color }}>{parte.nombre}</Text>
                <Text maxFontSizeMultiplier={1.15} style={{ fontSize: letra, lineHeight: 26, fontWeight: "600", fontVariant: ["tabular-nums"], color }}>{textoPorcentaje(parte)}</Text>
              </Aparece>
            );
          })}
        </>
      )}
    </View>
  );
}

const PACIENCIA = 4; // Segundos que espera los datos con el logo armado. Después se va y queda la carga normal de Inicio.
const DESPEDIDA = 0.35;
const TOPE = 4.5; // En un teléfono muy lento la entrada se corta acá, llegue o no al final.

// La entrada: entra la luz, se prende el prisma, salen los colores y cada uno llega a su gasto.
// Va una sola vez, en app/_layout, después del Stack: así tapa también la barra de abajo. Se saltea tocando.
export function Entrada() {
  const fase = useFase();
  const ruta = usePathname();
  useEffect(saltearSiQuieto, []);
  // Si la app abre en otra pantalla (tocando un aviso, por ejemplo), no hay dibujo donde terminar.
  useEffect(() => { if (ruta !== "/") despedirEntrada(); }, [ruta]);
  return fase === "lista" ? null : <Animacion />;
}

function Animacion() {
  const id = useIdSvg();
  const { width, height } = useWindowDimensions();
  const ancho = anchoDelDibujo(width);
  const { partes, arriba } = useEntrada();
  const s = ancho / LIENZO.ancho;
  const caja = useRef<ViewInstance>(null);
  const [{ t, sale }, setCuadro] = useState({ t: 0, sale: 0 });
  const [propio, setPropio] = useState(0); // Dónde empieza esta capa en la ventana: en Android no siempre es 0.
  const saltar = useRef(false);

  useEffect(() => {
    let previo = Date.now(), ahora = 0, espera = 0, adios = 0, andando = 0;
    let frame = requestAnimationFrame(function paso() {
      const real = (Date.now() - previo) / 1000;
      const pasaron = Math.min(0.1, real); // Si se traba un momento, la animación no salta.
      previo = Date.now();
      const { partes: datos, arriba: medido, aOtraPantalla, fase: actual } = leerEntrada();
      const esperando = ahora >= ESPERA && ahora < ESPERA + 0.05 && (aOtraPantalla || datos === null || medido === null);
      if (!esperando) andando += real;
      if (adios > 0 || (esperando && (aOtraPantalla || espera >= PACIENCIA))) adios += pasaron;
      else if (esperando) espera += pasaron;
      else ahora += pasaron;
      if (actual === "entrando" && ahora >= LLEGAN_NOMBRES) avanzarEntrada("nombres");
      if (saltar.current || ahora >= FIN || andando >= TOPE || adios >= DESPEDIDA) { avanzarEntrada("lista"); return; }
      setCuadro({ t: ahora, sale: adios / DESPEDIDA });
      frame = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const sitios = useMemo(() => lugares(partes ?? []), [partes]);
  const c = cuadro(t, sitios);
  const y0 = arriba === null ? 134 : (arriba - propio) / s;
  // El logo se arma siempre en el mismo lugar; recién al abrirse viaja hasta donde esté el dibujo de Inicio.
  const va = Math.max(0, Math.min(1, (t - 1.7) / 0.8));
  const y = 134 + (y0 - 134) * va, margen = (width - ancho) / 2 / s, x = margen * (1 - va);
  const extra = margen > 0 ? margen + 60 : 0;
  const p = c.prisma;
  const luz = luzDesdeElBorde(c.luz, extra);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Saltar la entrada" onPress={() => { saltar.current = true; }} style={[StyleSheet.absoluteFill, { opacity: 1 - sale }]}>
      <View ref={caja} onLayout={() => caja.current?.measureInWindow((_x, desde) => setPropio(desde))} style={[StyleSheet.absoluteFill, { backgroundColor: NOCHE, opacity: c.telon }]} />
      <Svg width={width} height={height} viewBox={`0 0 ${width / s} ${height / s}`} style={StyleSheet.absoluteFill}>
        <Degrades id={id} extra={extra} />
        <G transform={`translate(${x} ${y})`}>
          {c.luz.visible ? <><Line {...luz} stroke={`url(#${id}halo)`} strokeWidth={96} /><Line {...luz} stroke={`url(#${id}luz)`} strokeWidth={28.5} strokeLinecap="round" /></> : null}
          {c.cintas.map(({ tinta, d }) => (d ? <Path key={tinta} d={d} fill={`url(#${id}${tinta})`} /> : null))}
          <G transform={`translate(${p.x} ${p.y}) scale(${p.escala}) translate(178 300) scale(${p.golpe}) translate(-178 -300)`}>
            <Path d={TRAZO_PRISMA} fill="#123b2d" />
            <Path d={TRAZO_PRISMA} fill={`url(#${id}prisma)`} opacity={c.prendido} />
            <Path d={TRAZO_SIGNO} fill="none" stroke="#ffffff" strokeWidth={25} strokeLinecap="round" strokeLinejoin="round" opacity={c.signo} />
            <Path d={TRAZO_PRISMA} fill="#ffffff" opacity={c.destello} />
          </G>
        </G>
      </Svg>
      <Text allowFontScaling={false} style={{ position: "absolute", left: 0, right: 0, top: 470 * s, textAlign: "center", fontSize: 46, lineHeight: 52, fontWeight: "600", letterSpacing: -1.84, color: "#f1f4f0", opacity: c.marca, transform: [{ translateX: CORRE_NOMBRE * s }] }}>Prismy</Text>
    </Pressable>
  );
}
