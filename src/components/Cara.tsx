import { useId } from "react";
import { BORDE, CAJA, CARA, FILO, FORMA, NUBES, REFLEJO, TINTE, type Gesto, type Trazo } from "../../shared/pris";
import type { Estado } from "../lib/asistente";

// Pris. Cambia de gesto según cómo venís, y mira a los costados mientras piensa. Los movimientos están en styles.css (.cara).
export type { Gesto };
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const trazo = ({ d, relleno, linea }: Trazo) => <path key={d} d={d} fill={relleno ?? "none"} stroke={linea ? "#fff" : undefined} strokeWidth={linea} strokeLinecap="round" strokeLinejoin="round" />;

export default function Cara({ size = 40, gesto = "tranquilo", className = "" }: { size?: number; gesto?: Gesto; className?: string }) {
  const id = useId();
  const nube = (nombre: string, x: number, y: number, r: number, color: string, fuerza: number) => (
    <radialGradient key={nombre} id={id + nombre} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={r}><stop offset="0" stopColor={color} stopOpacity={fuerza} /><stop offset=".5" stopColor={color} stopOpacity={fuerza * 0.45} /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
  );
  return (
    <svg viewBox={CAJA} width={size} height={size} className={"cara shrink-0 " + className} data-estado={gesto} data-grande={size >= 56 || undefined} aria-hidden>
      <defs>
        <linearGradient id={id + "tinte"} gradientUnits="userSpaceOnUse" x1="180" y1="90" x2="180" y2="404"><stop offset="0" stopColor={TINTE.arriba} /><stop offset=".5" stopColor={TINTE.medio} /><stop offset="1" stopColor={TINTE.abajo} /></linearGradient>
        <linearGradient id={id + "borde"} gradientUnits="userSpaceOnUse" x1="70" y1="120" x2="300" y2="400"><stop offset="0" stopColor={BORDE[0]} /><stop offset=".35" stopColor={BORDE[1]} /><stop offset=".65" stopColor={BORDE[2]} /><stop offset="1" stopColor={BORDE[3]} /></linearGradient>
        <linearGradient id={id + "brillo"} gradientUnits="userSpaceOnUse" x1="90" y1="130" x2="190" y2="250"><stop offset="0" stopColor="#fff" stopOpacity=".26" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        {NUBES.map(({ id: nombre, x, y, r, color, fuerza }) => nube(nombre, x, y, r, color, fuerza))}
        {nube("reflejo", REFLEJO.x, REFLEJO.y, REFLEJO.r, "#dfe6ff", REFLEJO.fuerza)}
        <clipPath id={id + "forma"}><path d={FORMA} /></clipPath>
      </defs>
      <path d={FORMA} fill={`url(#${id}tinte)`} />
      <g clipPath={`url(#${id}forma)`}>
        <g className="colores">{NUBES.map(({ id: nombre, x, y, r }) => <circle key={nombre} cx={x} cy={y} r={r} fill={`url(#${id}${nombre})`} />)}</g>
        <circle cx={REFLEJO.x} cy={REFLEJO.y} r={REFLEJO.r} fill={`url(#${id}reflejo)`} />
        <path d={FORMA} fill="none" stroke={`url(#${id}brillo)`} strokeWidth={FILO * 2} />
      </g>
      <path d={FORMA} fill="none" stroke={`url(#${id}borde)`} strokeWidth={FILO / 2} />
      {CARA[gesto].quieto.map(trazo)}
      <g className="ojos">{CARA[gesto].ojos.map(trazo)}</g>
    </svg>
  );
}
