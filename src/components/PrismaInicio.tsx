import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CORRE_NOMBRE, ESPERA, FIN, LIENZO, LLEGAN_NOMBRES, LUZ_ANCHO, LUZ_DESDE, LUZ_TOCA, PRISMA_EN_CASA, QUEDA, TEXTO_X, TINTAS, TRAZO_PRISMA, TRAZO_SIGNO, cintas, cuadro, lugares, luzDesdeElBorde, luzEn, textoPorcentaje, type Parte, type Tinta } from "../../shared/prisma";
import { avanzarEntrada, leerEntrada, publicarInicio, useFase, usePartesDeEntrada } from "../lib/entrada";
import { money } from "../lib/format";
import { useLuz, useViaje } from "../lib/movimiento";

const LUZ = "#fffbea";
const enX = (valor: number) => (valor / LIENZO.ancho) * 100 + "%";
const enY = (valor: number) => (valor / LIENZO.alto) * 100 + "%";

function Degrades({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={id + "prisma"} x1="120" y1="110" x2="260" y2="440" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#5cf0bd" /><stop offset="1" stopColor="#119a6f" /></linearGradient>
      {(Object.keys(TINTAS) as Tinta[]).map((tinta) => <linearGradient key={tinta} id={id + tinta} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={TINTAS[tinta][0]} /><stop offset="1" stopColor={TINTAS[tinta][1]} /></linearGradient>)}
    </>
  );
}

// Un brillo que se mueve: blanco en el centro y nada en los bordes.
const Brillo = ({ id, x, y = 0, ancho, fuerza }: { id: string; x: number; y?: number; ancho: number; fuerza: number }) => (
  <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x - ancho} y1={y} x2={x + ancho} y2={y + (y ? ancho : 0)}><stop offset="0" stopColor="#fff" stopOpacity={0} /><stop offset=".5" stopColor="#fff" stopOpacity={fuerza} /><stop offset="1" stopColor="#fff" stopOpacity={0} /></linearGradient>
);

// Las cintas y el prisma. Cada tanto los recorre una luz: entra por el prisma y sale por los colores.
function Dibujo({ trazos, vivo }: { trazos: { tinta: Tinta; d: string }[]; vivo: boolean }) {
  const id = useId();
  const t = useLuz(vivo);
  const luz = t === null ? null : luzEn(t);
  const visibles = trazos.map(({ tinta, d }, lugar) => ({ tinta, d, lugar })).filter(({ d }) => d);
  return (
    <svg viewBox={`0 0 ${LIENZO.ancho} ${LIENZO.alto}`} className="block w-full">
      <defs>
        <Degrades id={id} />
        {luz && <Brillo id={id + "bp"} x={luz.prisma} y={200} ancho={LUZ_ANCHO.prisma} fuerza={0.42} />}
        {luz && visibles.map(({ tinta, lugar }) => <Brillo key={tinta} id={id + "b" + lugar} x={luz.cintas[lugar]!} ancho={LUZ_ANCHO.cinta} fuerza={0.62} />)}
      </defs>
      {visibles.map(({ tinta, d }) => <path key={tinta} d={d} fill={`url(#${id}${tinta})`} />)}
      {luz && visibles.map(({ tinta, d, lugar }) => <path key={tinta} d={d} fill={`url(#${id}b${lugar})`} />)}
      <g transform={`translate(${PRISMA_EN_CASA.x} ${PRISMA_EN_CASA.y}) scale(${PRISMA_EN_CASA.escala})`}>
        <path d={TRAZO_PRISMA} fill={`url(#${id}prisma)`} />
        {luz && <path d={TRAZO_PRISMA} fill={`url(#${id}bp)`} />}
        <path d={TRAZO_SIGNO} fill="none" stroke="#fff" strokeWidth={25} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// El dibujo de Inicio, con cada nombre y su porcentaje al lado de su cinta. partes: null mientras cargan los datos.
// Tiene su propio margen de 20 a cada lado: el contenedor lo compensa por afuera.
export function PrismaInicio({ partes, entro }: { partes: Parte[] | null; entro: number }) {
  const fase = useFase();
  const caja = useRef<HTMLDivElement>(null);
  const lista = partes ?? [];
  const sitios = useMemo(() => lugares(partes ?? []), [partes]);
  // Al cambiar de mes, cada cinta viaja de un valor al otro.
  const viaje = useViaje(sitios.flatMap((sitio) => [sitio.y, sitio.grueso]), sitios.map((sitio) => Math.round(sitio.y) + "-" + sitio.grueso.toFixed(1)).join());
  const trazos = cintas(sitios.map((sitio, i) => ({ ...sitio, y: viaje[i * 2] ?? sitio.y, grueso: viaje[i * 2 + 1] ?? sitio.grueso })));
  const leido = lista.map((parte) => parte.nombre + " " + textoPorcentaje(parte)).join(", ");
  useLayoutEffect(() => { publicarInicio({ caja: caja.current }); return () => publicarInicio({ caja: null }); }, []);
  useEffect(() => { publicarInicio({ partes }); }, [partes]);

  return (
    <div ref={caja} className="prisma-inicio relative w-full" role="img" aria-label={partes === null ? "Cargando tu mes" : lista.length === 0 ? "Todavía no hay movimientos este mes" : (lista.some((parte) => parte.id === QUEDA) ? "De " + money(entro) + " que entraron: " : "De lo que gastaste: ") + leido}>
      <div style={{ opacity: fase === "lista" ? 1 : 0 }}><Dibujo trazos={trazos} vivo={fase === "lista" && lista.length > 0} /></div>
      {fase !== "entrando" && (
        <>
          {entro > 0 && <p className="asoma absolute top-0 text-sm leading-5 text-[var(--muted)]" style={{ left: enX(20) }}>Entraron<strong className="block text-[15px] tabular-nums text-[var(--text)] max-[360px]:text-[13px]">{money(entro)}</strong></p>}
          {partes !== null && lista.length === 0 && <p className="asoma absolute text-base leading-6 text-[var(--muted)]" style={{ left: enX(TEXTO_X - 40), right: enX(20), top: enY(96) }}>Con tu primer movimiento, acá vas a ver en qué se fue.</p>}
          {lista.map((parte, i) => (
            <p key={parte.id} className="asoma absolute -mt-[13px] flex gap-2 font-semibold leading-[26px]" style={{ left: enX(TEXTO_X), right: enX(20), top: enY(sitios.find((sitio) => sitio.tinta === parte.tinta)?.y ?? 0), color: parte.id === QUEDA ? "var(--income)" : undefined, animationDelay: i * 60 + "ms" } as CSSProperties}>
              <span className="min-w-0 flex-1 truncate">{parte.nombre}</span><span className="tabular-nums">{textoPorcentaje(parte)}</span>
            </p>
          ))}
        </>
      )}
    </div>
  );
}

const PACIENCIA = 4; // Segundos que espera los datos con el logo armado. Después se va y queda la carga normal de Inicio.
const DESPEDIDA = 0.35;
const TOPE = 4.5; // En un teléfono muy lento la entrada se corta acá, llegue o no al final.
// La entrada: entra la luz, se prende el prisma, salen los colores y cada uno llega a su gasto. Va una sola vez y se saltea tocando.
export function Entrada() {
  return useFase() === "lista" ? null : <Animacion />;
}

function Animacion() {
  const id = useId();
  const partes = usePartesDeEntrada();
  const [{ t, sale }, setCuadro] = useState({ t: 0, sale: 0 });
  const saltar = useRef(false);

  useEffect(() => {
    let previo = performance.now(), ahora = 0, espera = 0, adios = 0, andando = 0;
    let frame = requestAnimationFrame(function paso(instante) {
      const real = Math.max(0, instante - previo) / 1000;
      const pasaron = Math.min(0.1, real); // Si se traba un momento, la animación no salta.
      previo = instante;
      const { partes: datos, caja, aOtraPantalla, fase } = leerEntrada();
      const esperando = ahora >= ESPERA && ahora < ESPERA + 0.05 && (aOtraPantalla || datos === null || caja === null);
      if (!esperando) andando += real;
      if (adios > 0 || (esperando && (aOtraPantalla || espera >= PACIENCIA))) adios += pasaron;
      else if (esperando) espera += pasaron;
      else ahora += pasaron;
      if (fase === "entrando" && ahora >= LLEGAN_NOMBRES) avanzarEntrada("nombres");
      if (saltar.current || ahora >= FIN || andando >= TOPE || adios >= DESPEDIDA) { avanzarEntrada("lista"); return; }
      setCuadro({ t: ahora, sale: adios / DESPEDIDA });
      frame = requestAnimationFrame(paso);
    });
    const tecla = () => { saltar.current = true; };
    window.addEventListener("keydown", tecla);
    // Con la pestaña de fondo el navegador no dibuja: la entrada no se queda tapando la app.
    const oculta = () => { if (document.hidden) avanzarEntrada("lista"); };
    document.addEventListener("visibilitychange", oculta);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", tecla); document.removeEventListener("visibilitychange", oculta); };
  }, []);

  const sitios = useMemo(() => lugares(partes ?? []), [partes]);
  const c = cuadro(t, sitios);
  const { innerWidth: ancho, innerHeight: alto } = window;
  // El logo se arma en el medio de la pantalla; recién al abrirse viaja hasta donde esté el dibujo de Inicio.
  const s0 = Math.min(1.3, ancho / LIENZO.ancho);
  const portada = { x: (ancho - LIENZO.ancho * s0) / 2, y: ancho < 640 ? 134 * s0 : Math.max(0, (alto - 410 * s0) / 2), s: s0 };
  const medida = t > 1.7 ? leerEntrada().caja?.getBoundingClientRect() : undefined;
  const k = medida ? Math.max(0, Math.min(1, (t - 1.7) / 0.8)) : 0;
  const va = k * k * (3 - 2 * k);
  const x = portada.x + ((medida?.left ?? 0) - portada.x) * va, y = portada.y + ((medida?.top ?? 0) - portada.y) * va, s = portada.s + ((medida?.width ?? 0) / LIENZO.ancho - portada.s) * va;
  // En una pantalla ancha la luz viene desde el borde: se alarga hacia atrás todo lo que haga falta.
  const extra = portada.x > 1 ? portada.x / s0 + 60 : 0;
  const rayo = luzDesdeElBorde(c.luz, extra);
  const p = c.prisma;
  return (
    <button type="button" aria-label="Saltar la entrada" onClick={() => { saltar.current = true; }} className="fixed inset-0 z-[70] block w-full cursor-default overflow-hidden" style={{ opacity: 1 - sale }}>
      <span className="absolute inset-0 bg-[#070b0d]" style={{ opacity: c.telon }} />
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <Degrades id={id} />
          <linearGradient id={id + "luz"} gradientUnits="userSpaceOnUse" x1={LUZ_DESDE.x - extra} y1={LUZ_DESDE.y - extra * 0.72} x2={LUZ_TOCA.x} y2={LUZ_TOCA.y}><stop offset="0" stopColor={LUZ} stopOpacity={extra ? 0 : 0.3} /><stop offset=".4" stopColor={LUZ} stopOpacity={extra ? 0.55 : 0.9} /><stop offset="1" stopColor={LUZ} /></linearGradient>
          <linearGradient id={id + "halo"} gradientUnits="userSpaceOnUse" x1="67.4" y1="93" x2="11.6" y2="171"><stop offset="0" stopColor={LUZ} stopOpacity={0} /><stop offset=".5" stopColor={LUZ} stopOpacity={extra ? 0.26 : 0.42} /><stop offset="1" stopColor={LUZ} stopOpacity={0} /></linearGradient>
        </defs>
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          {c.luz.visible && <><line {...rayo} stroke={`url(#${id}halo)`} strokeWidth={96} /><line {...rayo} stroke={`url(#${id}luz)`} strokeWidth={28.5} strokeLinecap="round" /></>}
          {c.cintas.map(({ tinta, d }) => (d ? <path key={tinta} d={d} fill={`url(#${id}${tinta})`} /> : null))}
          <g transform={`translate(${p.x} ${p.y}) scale(${p.escala}) translate(178 300) scale(${p.golpe}) translate(-178 -300)`}>
            <path d={TRAZO_PRISMA} fill="#123b2d" />
            <path d={TRAZO_PRISMA} fill={`url(#${id}prisma)`} opacity={c.prendido} />
            <path d={TRAZO_SIGNO} fill="none" stroke="#fff" strokeWidth={25} strokeLinecap="round" strokeLinejoin="round" opacity={c.signo} />
            <path d={TRAZO_PRISMA} fill="#fff" opacity={c.destello} />
          </g>
        </g>
      </svg>
      <span className="absolute inset-x-0 text-center text-[46px] font-semibold leading-[52px] tracking-[-0.04em] text-[#f1f4f0]" style={{ top: portada.y + 336 * s0, opacity: c.marca, transform: `translateX(${CORRE_NOMBRE * s0}px)` }}>Prismy</span>
    </button>
  );
}
