import { useId } from "react";
import type { Estado } from "../lib/asistente";

// Pris: el prisma negro con cara, igual que en la app del celular. Cambia de gesto según cómo venís, y mira a los costados mientras piensa.
// Es el único prisma con cara, y no le entra ni le sale luz. El del logo y el de Inicio llevan el $.
export type Gesto = "tranquilo" | "contento" | "atento" | "piensa";
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

const FORMA = "M169.2 133.4Q180 112 190.8 133.4L313.2 376.6Q324 398 300 398L60 398Q36 398 46.8 376.6Z";
const BOCA: Record<Gesto, string> = { tranquilo: "M166 337q14 10 28 0", contento: "M160 328q20.5 23 41 0", atento: "M168 340h24", piensa: "M182 335h19" };

export default function Cara({ size = 40, gesto = "tranquilo", className = "" }: { size?: number; gesto?: Gesto; className?: string }) {
  const id = useId();
  const nube = (nombre: string, color: string, fuerza: number) => <radialGradient id={id + nombre}><stop offset="0" stopColor={color} stopOpacity={fuerza} /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>;
  return (
    <svg viewBox="8 90 344 330" width={size} height={size} className={"cara shrink-0 " + className} data-estado={gesto} aria-hidden>
      <defs>
        <linearGradient id={id + "borde"} x1="120" y1="110" x2="260" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#b8f5e2" /><stop offset=".8" stopColor="#d9d0ff" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <linearGradient id={id + "canto"} x1="180" y1="120" x2="300" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity=".03" /></linearGradient>
        {nube("verde", "#35dba0", 0.5)}{nube("violeta", "#8a5bff", 0.62)}{nube("rosa", "#ff8fc8", 0.32)}
        <clipPath id={id + "forma"}><path d={FORMA} /></clipPath>
      </defs>
      <path d={FORMA} fill="#05090a" />
      <g clipPath={`url(#${id}forma)`}>
        <path d="M180 122L262 392H310Z" fill={`url(#${id}canto)`} />
        <g className="colores"><circle cx="106" cy="321" r="93" fill={`url(#${id}verde)`} /><circle cx="254" cy="330" r="98" fill={`url(#${id}violeta)`} /><circle cx="189" cy="219" r="60" fill={`url(#${id}rosa)`} /></g>
      </g>
      <path d={FORMA} fill="none" stroke={`url(#${id}borde)`} strokeWidth="15" strokeLinejoin="round" />
      <path d={BOCA[gesto]} fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
      <g className="ojos" fill="#fff">
        {gesto === "contento" ? <path d="M128 303q19.5-37 39 0M193 303q19.5-37 39 0" fill="none" stroke="#fff" strokeWidth="20" strokeLinecap="round" />
          : gesto === "atento" ? [148, 213].map((x) => <g key={x}><circle cx={x} cy="288" r="24" /><circle cx={x} cy="288" r="11" fill="#05090a" /></g>)
          : gesto === "piensa" ? <><rect x="145" y="256" width="30" height="49" rx="15" /><rect x="208" y="256" width="30" height="49" rx="15" /></>
          : <><rect x="133" y="261" width="31" height="56" rx="15.5" /><rect x="196" y="261" width="31" height="56" rx="15.5" /></>}
      </g>
    </svg>
  );
}
