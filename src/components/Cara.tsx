import { useId } from "react";
import type { Estado } from "../lib/asistente";

// La marca del asistente: una moneda con ojos. Cambia de gesto según cómo venís, y mira a los costados mientras piensa.
export type Gesto = "tranquilo" | "contento" | "atento" | "piensa";
export const GESTO: Record<Estado, Gesto> = { "sin-datos": "tranquilo", poco: "contento", bien: "contento", atencion: "atento", mucho: "atento" };

export default function Cara({ size = 40, gesto = "tranquilo", className = "" }: { size?: number; gesto?: Gesto; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={"cara shrink-0 " + className} data-estado={gesto} aria-hidden>
      <defs>
        <linearGradient id={id + "f"} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#3cf0ab" /><stop offset=".48" stopColor="#2f8fae" /><stop offset="1" stopColor="#7a4ff2" /></linearGradient>
        <radialGradient id={id + "b"} cx=".32" cy=".22" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill={`url(#${id}f)`} />
      <circle cx="32" cy="32" r="26" fill={`url(#${id}b)`} />
      <circle cx="32" cy="32" r="21.5" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" />
      <g className="ojos" fill="#fff">
        {gesto === "contento" ? (
          <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"><path d="M19.5 34.5q4.5-8 9 0" /><path d="M35.5 34.5q4.5-8 9 0" /></g>
        ) : <><rect x="20.5" y="24" width="7.5" height="15" rx="3.75" /><rect x="36" y="24" width="7.5" height="15" rx="3.75" /></>}
      </g>
      <circle className="orbita" cx="32" cy="32" r="30" fill="none" stroke="#3cf0ab" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="44 145" />
    </svg>
  );
}
