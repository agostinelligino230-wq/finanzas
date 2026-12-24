import { CalendarClock, CreditCard, Home, ListOrdered, type LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";
import Cara, { type Gesto } from "./Cara";

const LADOS: { to: string; label: string; icon: LucideIcon }[][] = [
  [{ to: "/", label: "Inicio", icon: Home }, { to: "/movimientos", label: "Movim.", icon: ListOrdered }],
  [{ to: "/gastos-fijos", label: "Fijos", icon: CalendarClock }, { to: "/tarjetas", label: "Tarjetas", icon: CreditCard }],
];

export function Avisos({ count }: { count: number }) {
  if (count === 0) return null;
  return <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d92c4e] px-1 text-[11px] font-bold leading-none text-white" aria-label={count + (count === 1 ? " aviso" : " avisos")}>{count}</span>;
}

// La barra de abajo sube en el medio y ahí vive el asistente; a cada lado, dos secciones. Es parte de la barra: no tapa nada.
export default function BarraInferior({ avisos, gesto }: { avisos: number; gesto: Gesto }) {
  const lado = (items: (typeof LADOS)[number]) => (
    <div className="flex flex-1">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => "toca relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] " + (isActive ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--muted)]")}>
          {({ isActive }) => (
            <>
              {isActive && <span aria-hidden className="crece-x absolute top-0 h-[3px] w-8 !origin-center rounded-b-full bg-[var(--accent)]" />}
              <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} className={isActive ? "text-[var(--accent)]" : ""} />{label}
            </>
          )}
        </NavLink>
      ))}
    </div>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 lg:hidden" style={{ filter: "drop-shadow(0 -8px 22px rgba(10, 8, 40, .22))" }} aria-label="Navegación principal">
      <div aria-hidden className="absolute inset-0 flex">
        <span className="-mr-px flex-1 rounded-tl-[26px] border-l border-t border-[var(--border)] bg-[var(--barra)]" />
        <svg viewBox="0 0 116 90" className="-mt-[26px] h-[90px] w-[116px] shrink-0 self-start">
          <path d="M0 26C24 26 25 1 58 1s34 25 58 25v64H0z" fill="var(--barra)" />
          <path d="M0 26.5C24 26.5 25 1.5 58 1.5s34 25 58 25" fill="none" stroke="var(--border)" />
        </svg>
        <span className="-ml-px flex-1 rounded-tr-[26px] border-r border-t border-[var(--border)] bg-[var(--barra)]" />
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-16 bg-[var(--barra)]" />
      <div className="relative flex pb-[env(safe-area-inset-bottom)]">
        {lado(LADOS[0])}
        <NavLink to="/asistente" className={({ isActive }) => "toca relative flex h-16 w-[92px] shrink-0 flex-col items-center justify-end pb-[9px] text-[11px] " + (isActive ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--muted)]")}>
          {({ isActive }) => (
            <>
              <span className="absolute -top-[19px] rounded-full transition-shadow" style={{ boxShadow: isActive ? "0 0 0 3px var(--barra), 0 0 0 5px var(--accent)" : "0 8px 20px -8px rgba(116, 82, 232, .9)" }}>
                <Cara size={60} gesto={gesto} className="-m-[5px]" />
                {avisos > 0 && <span className="absolute -right-1.5 -top-1 rounded-full ring-2 ring-[var(--barra)]"><Avisos count={avisos} /></span>}
              </span>
              Asistente
            </>
          )}
        </NavLink>
        {lado(LADOS[1])}
      </div>
    </nav>
  );
}
