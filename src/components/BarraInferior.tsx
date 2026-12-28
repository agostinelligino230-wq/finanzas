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

// La barra de abajo tiene una pestaña en el medio y ahí vive Pris; a cada lado, dos secciones. Es parte de la barra: no tapa nada.
export default function BarraInferior({ avisos, gesto }: { avisos: number; gesto: Gesto }) {
  const lado = (items: (typeof LADOS)[number]) => (
    <div className="flex flex-1">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => "toca relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] " + (isActive ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--muted)]")}>
          {({ isActive }) => (
            <>
              <Icon size={23} strokeWidth={isActive ? 2.3 : 1.9} />{label}
            </>
          )}
        </NavLink>
      ))}
    </div>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label="Navegación principal">
      <div aria-hidden className="absolute inset-0 flex">
        <span className="-mr-px flex-1 border-t border-[var(--border)] bg-[var(--barra)]" />
        <svg viewBox="0 0 122 84" className="-mt-6 h-[84px] w-[122px] shrink-0 self-start">
          <path d="M0 24.5A14 14 0 0 0 14 10V9.5A8 8 0 0 1 22 1.5H100A8 8 0 0 1 108 9.5V10A14 14 0 0 0 122 24.5V84H0z" fill="var(--barra)" />
          <path d="M0 24.5A14 14 0 0 0 14 10V9.5A8 8 0 0 1 22 1.5H100A8 8 0 0 1 108 9.5V10A14 14 0 0 0 122 24.5" fill="none" stroke="var(--border)" />
        </svg>
        <span className="-ml-px flex-1 border-t border-[var(--border)] bg-[var(--barra)]" />
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-[59px] bg-[var(--barra)]" />
      <div className="relative flex pb-[env(safe-area-inset-bottom)]">
        {lado(LADOS[0])}
        <NavLink to="/asistente" className={({ isActive }) => "toca relative flex h-16 w-[92px] shrink-0 flex-col items-center justify-end pb-[9px] text-[11px] " + (isActive ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--muted)]")}>
          {({ isActive }) => (
            <>
              <span className="absolute -top-[16px]">
                <Cara size={50} gesto={gesto} festeja />
                {avisos > 0 && <span className="absolute -right-2 -top-0.5 rounded-full ring-2 ring-[var(--barra)]"><Avisos count={avisos} /></span>}
              </span>
              Pris
            </>
          )}
        </NavLink>
        {lado(LADOS[1])}
      </div>
    </nav>
  );
}
