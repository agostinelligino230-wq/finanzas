import { useEffect, useId, useRef } from "react";
import { BORDE, BORDE_VERDE, CON_PLATA, DURA, FILO, FORMA, NUBES, PISO, REFLEJO, ROSTROS, SIGNO, SIGNO_COLOR, TE, TE_DURA, TINTE, VISTA, ZETA, ZETAS_DURA, acomodar, cuadros, medida, sorbos, suenos, type Cuadro, type Gesto, type Sorbo, type Trazo } from "../../shared/pris";
import type { Estado } from "../lib/asistente";
import { quieto } from "../lib/movimiento";
import { useFestejo } from "../lib/plata";

// Pris, el asistente. Cambia de gesto según cómo venís; con «festeja», se le ponen los ojos en $ cuando entra plata; y cuando piensa, toma té. Dormida, le salen ZZZ.
export type { Gesto };
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const trazo = ({ d, relleno, linea, color }: Trazo, i: number) => <path key={i} d={d} fill={relleno ?? "none"} stroke={color} strokeWidth={linea} strokeLinecap="round" strokeLinejoin="round" />;
const en = ([x, y]: readonly [number, number], escala = 1) => `translate(${x} ${y}) scale(${escala})`;

export default function Cara({ size = 40, gesto = "tranquilo", festeja = false, className = "" }: { size?: number; gesto?: Gesto; festeja?: boolean; className?: string }) {
  const id = useId();
  const raiz = useRef<SVGSVGElement>(null);
  const festejo = useFestejo();
  const ultimo = useRef(festejo.vez); // Lo que pasó antes de que esta Pris apareciera no se festeja.
  const m = medida(size), rostro = ROSTROS[gesto];
  const conTe = gesto === "piensa" && m.extras, conZetas = gesto === "duerme" && m.extras;

  useEffect(() => {
    const el = raiz.current;
    if (!festeja || festejo.vez === ultimo.current || !el) return;
    ultimo.current = festejo.vez;
    const lista = cuadros(festejo.tipo), duration = DURA[festejo.tipo] * 1000, conSigno = medida(size).signo !== null;
    const quieta = quieto() ? lista[30]! : null; // Con menos movimiento, los signos aparecen quietos y se van.
    const animar = (que: string, leer: (cuadro: Cuadro) => Keyframe) => el.querySelectorAll(que).forEach((nodo) => nodo.animate(quieta ? [leer(quieta), leer(quieta)] : lista.map(leer), { duration }));
    animar("[data-cuerpo]", (c) => ({ transform: `translateY(${c.salto + PISO * (1 - c.alto)}px) scaleY(${c.alto})` }));
    animar("[data-verde]", (c) => ({ opacity: c.verde }));
    ([0, 1] as const).forEach((i) => {
      animar(`[data-ojo="${i}"]`, (c) => ({ opacity: conSigno ? 1 - c.ojos[i].signo : 1, transform: `scaleY(${c.ojos[i].abierto})` }));
      animar(`[data-signo="${i}"]`, (c) => ({ opacity: c.ojos[i].signo, transform: `scaleX(${c.ojos[i].ancho})` }));
    });
    if (conSigno) animar("[data-boca]", (c) => ({ opacity: 1 - c.signo }));
    animar("[data-boca-plata]", (c) => ({ opacity: c.signo }));
  }, [festeja, festejo, size]);

  // La escena del té se repite mientras piensa.
  useEffect(() => {
    const el = raiz.current;
    if (!conTe || !el || quieto()) return;
    const vivas: Animation[] = [];
    const animar = (que: string, leer: (s: Sorbo) => Keyframe) => el.querySelectorAll(que).forEach((nodo) => vivas.push(nodo.animate(sorbos.map(leer), { duration: TE_DURA * 1000, iterations: Infinity })));
    animar("[data-cuerpo]", (s) => ({ transform: `translate(180px, 404px) rotate(${s.inclina}deg) translate(-180px, -404px)` }));
    animar("[data-ojo]", (s) => ({ transform: `translate(${s.ojos.x}px, ${s.ojos.y}px) scaleY(${s.ojos.abierto})` }));
    animar("[data-taza]", (s) => ({ transform: `translate(${s.taza.x}px, ${s.taza.y}px) rotate(${s.taza.giro}deg)` }));
    animar("[data-mano]", (s) => ({ transform: `translate(${s.mano.x}px, ${s.mano.y}px)` }));
    ([0, 1] as const).forEach((i) => {
      animar(`[data-ceja="${i}"]`, (s) => ({ transform: `translateY(${s.cejas[i]}px)` }));
      animar(`[data-vapor="${i}"]`, (s) => ({ opacity: s.vapor[i].opacidad, transform: `translateY(${s.vapor[i].y}px)` }));
    });
    return () => vivas.forEach((animacion) => animacion.cancel());
  }, [conTe]);

  useEffect(() => {
    const el = raiz.current;
    if (!conZetas || !el || quieto()) return;
    const vivas = [...el.querySelectorAll("[data-zeta]")].map((nodo, i) => nodo.animate(suenos.map((s) => ({ opacity: s[i]!.opacidad, transform: `translate(${s[i]!.x}px, ${s[i]!.y}px) scale(${s[i]!.escala})` })), { duration: ZETAS_DURA * 1000, iterations: Infinity }));
    return () => vivas.forEach((animacion) => animacion.cancel());
  }, [conZetas]);

  const nube = (nombre: string, x: number, y: number, r: number, color: string, fuerza: number) => (
    <radialGradient key={nombre} id={id + nombre} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={r}><stop offset="0" stopColor={color} stopOpacity={fuerza} /><stop offset=".5" stopColor={color} stopOpacity={fuerza * 0.45} /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
  );
  const filo = (nombre: string, colores: readonly string[]) => <linearGradient id={id + nombre} gradientUnits="userSpaceOnUse" x1="70" y1="120" x2="300" y2="400">{colores.map((color, i) => <stop key={i} offset={[0, 0.35, 0.65, 1][i]} stopColor={color} />)}</linearGradient>;
  return (
    <svg ref={raiz} viewBox={`${VISTA.x} ${VISTA.y} ${VISTA.lado} ${VISTA.lado}`} width={size} height={size} className={"cara shrink-0 overflow-visible " + className} data-estado={gesto} data-grande={size >= 56 || undefined} data-te={conTe || undefined} aria-hidden>
      <defs>
        <linearGradient id={id + "tinte"} gradientUnits="userSpaceOnUse" x1="180" y1="90" x2="180" y2="404">{TINTE.map((color, i) => <stop key={i} offset={i / 2} stopColor={color} />)}</linearGradient>
        {filo("borde", BORDE)}{filo("bordev", BORDE_VERDE)}
        <linearGradient id={id + "brillo"} gradientUnits="userSpaceOnUse" x1="90" y1="130" x2="190" y2="250"><stop offset="0" stopColor="#fff" stopOpacity=".26" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        {NUBES.map(({ id: nombre, x, y, r, color, fuerza }) => nube(nombre, x, y, r, color, fuerza))}
        {nube("reflejo", REFLEJO.x, REFLEJO.y, REFLEJO.r, "#dfe6ff", REFLEJO.fuerza)}
        <clipPath id={id + "forma"}><path d={FORMA} /></clipPath>
      </defs>
      <g data-cuerpo>
        <path d={FORMA} fill={`url(#${id}tinte)`} />
        <g clipPath={`url(#${id}forma)`}>
          <g className="colores">{NUBES.map(({ id: nombre, x, y, r }) => <circle key={nombre} cx={x} cy={y} r={r} fill={`url(#${id}${nombre})`} />)}</g>
          <circle cx={REFLEJO.x} cy={REFLEJO.y} r={REFLEJO.r} fill={`url(#${id}reflejo)`} />
          <path d={FORMA} fill="none" stroke={`url(#${id}brillo)`} strokeWidth={FILO * 2} />
        </g>
        <path d={FORMA} fill="none" stroke={`url(#${id}borde)`} strokeWidth={FILO / 2} />
        {festeja && <path data-verde opacity={0} d={FORMA} fill="none" stroke={`url(#${id}bordev)`} strokeWidth={FILO} />}

        {([0, 1] as const).map((i) => <g key={i} transform={en(acomodar(rostro.ojos[i], m.escala), m.escala)}><g data-ojo={i}><g className="ojos">{rostro.ojo.map(trazo)}</g></g></g>)}
        {m.boca && <g transform={`translate(180 308) scale(${m.escala}) translate(-180 -308)`}><g data-boca>{rostro.boca.map(trazo)}{rostro.cejas.map(trazo)}</g></g>}
        {festeja && m.signo && (
          <>
            {([0, 1] as const).map((i) => <g key={i} transform={en(CON_PLATA.ojos[i])}><g data-signo={i} opacity={0}><path transform={`scale(${m.signo!.escala})`} d={SIGNO} fill="none" stroke={SIGNO_COLOR} strokeWidth={m.signo!.trazo / m.signo!.escala} strokeLinecap="round" strokeLinejoin="round" /></g></g>)}
            {m.signo.boca && <g data-boca-plata opacity={0}>{trazo(CON_PLATA.boca, 0)}</g>}
          </>
        )}
        {conZetas && suenos[0]!.map((z, i) => <g key={i} transform={en([ZETA.x, ZETA.y])}><g data-zeta opacity={z.opacidad} transform={en([z.x, z.y], z.escala)}>{ZETA.trazos.map(trazo)}</g></g>)}
        {conTe && (
          <>
            {TE.cejas.map(({ x, y, trazos }, i) => <g key={i} transform={en([x, y])}><g data-ceja={i}>{trazos.map(trazo)}</g></g>)}
            <g transform={en([TE.mano.x, TE.mano.y])}><g data-mano>{TE.mano.trazos.map(trazo)}</g></g>
            {TE.vapor.map(({ x, y, trazos }, i) => <g key={i} transform={en([x, y])}><g data-vapor={i} opacity={0.5}>{trazos.map(trazo)}</g></g>)}
            <g transform={en([TE.plato.x, TE.plato.y])}>{TE.plato.trazos.map(trazo)}</g>
            <g transform={en([TE.taza.x, TE.taza.y])}><g data-taza>{TE.taza.trazos.map(trazo)}</g></g>
          </>
        )}
      </g>
    </svg>
  );
}
