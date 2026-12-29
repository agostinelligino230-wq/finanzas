import { useEffect, useLayoutEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { ArrowLeftRight, BarChart3, Bell, CalendarClock, CreditCard, Home, Landmark, ListOrdered, Menu, Percent, Smartphone, Target, Wallet, X } from "lucide-react";
import { useAuth } from "./AuthGate";
import { prefetchAll } from "../lib/cache";
import { useUltimoAnalisis } from "../lib/asistente";
import { despedirEntrada } from "../lib/entrada";
import { usePerfil } from "../lib/perfil";
import BarraInferior, { Avisos } from "./BarraInferior";
import Cara, { GESTO } from "./Cara";
import PerfilSheet, { Avatar } from "./Perfil";

// Lo de todos los días va en la barra de abajo (BarraInferior.tsx); lo demás, solo en el menú de la izquierda.
const mainItems = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/movimientos", label: "Movimientos", icon: ListOrdered },
  { to: "/asistente", label: "Pris", icon: null },
  { to: "/gastos-fijos", label: "Fijos y tarjetas", icon: CalendarClock },
  { to: "/tarjetas", label: "Tarjetas", icon: CreditCard },
];
const menuItems = [
  { to: "/saldos", label: "Saldos y ahorro", icon: Wallet },
  { to: "/cambiar", label: "Dónde conviene cambiar", icon: ArrowLeftRight },
  { to: "/ahorro", label: "Metas", icon: Target },
  { to: "/graficos", label: "Gráficos", icon: BarChart3 },
  { to: "/sugerencias", label: "Guía de presupuesto", icon: Percent },
  { to: "/conectar", label: "Conectar cuentas", icon: Landmark },
  { to: "/avisos", label: "Notificaciones", icon: Bell },
];
const items = [...mainItems, ...menuItems, { to: "/importar", label: "Importar movimientos" }, { to: "/repaso", label: "Repaso del día" }, { to: "/reinicio", label: "Empezar de cero" }];
// Aviso para pasar a la app: aparece solo cuando hay enlace de la tienda (en el celular, solo el de su sistema).
const stores = [
  { label: "Android", url: import.meta.env.VITE_APP_ANDROID_URL as string | undefined, device: /android/i },
  { label: "iPhone", url: import.meta.env.VITE_APP_IOS_URL as string | undefined, device: /iphone|ipad|ipod/i },
];
const phone = stores.find((store) => store.device.test(navigator.userAgent));
const appLinks = stores.filter((store) => store.url && (!phone || store === phone));

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const { user, signOut } = useAuth();
  const perfil = usePerfil(user);
  const [dark, setDark] = useState(() => {
    try {
      const stored = localStorage.getItem("finanzas-theme");
      return stored !== "light";
    } catch { return true; }
  });
  const [appNotice, setAppNotice] = useState(() => {
    try { return localStorage.getItem("finanzas-aviso-app") !== "cerrado"; } catch { return true; }
  });
  const location = useLocation();
  const analisis = useUltimoAnalisis(user.id);
  const gesto = GESTO[analisis?.estado ?? "sin-datos"];
  const avisos = analisis?.alertas.filter((alerta) => alerta.tono === "mal" || alerta.tono === "ojo").length ?? 0;
  const active = items.find((item) => (item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to)));

  useEffect(() => { prefetchAll(user.id); }, [user.id]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("finanzas-theme", dark ? "dark" : "light"); } catch { /* sin almacenamiento */ }
  }, [dark]);
  // Cada pantalla se abre desde arriba, aunque el botón estuviera abajo. Al volver atrás, el navegador la deja donde estaba.
  const vuelve = useNavigationType() === "POP";
  useLayoutEffect(() => { if (!vuelve) window.scrollTo({ top: 0, behavior: "instant" }); }, [location.pathname]);
  useEffect(() => { setOpen(false); }, [location.pathname]);
  // Si se abre en otra sección no hay dibujo donde terminar la entrada.
  useEffect(() => { if (location.pathname !== "/") despedirEntrada(); }, [location.pathname]);

  const linkClass = ({ isActive }: { isActive: boolean }) => "flex min-h-11 items-center gap-3 rounded-2xl px-3 text-base transition " + (isActive ? "bg-[var(--primary-soft)] font-semibold text-[var(--primary-text)]" : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]");

  return (
    <div className="min-h-screen text-[var(--text)]">
      {open && <button aria-label="Cerrar menú" className="hoja-fondo fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={"fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[var(--border)] bg-[var(--surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] transition-transform duration-300 lg:translate-x-0 " + (open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
            <div><p className="font-bold">Prismy</p><p className="text-sm text-[var(--muted)]">tu mes, más claro</p></div>
          </div>
          <button className="rounded-xl p-2 text-[var(--muted)] lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X size={20} /></button>
        </div>
        <nav className="mt-8 space-y-1" aria-label="Secciones">
          {mainItems.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"} className={linkClass}>{Icon ? <Icon size={19} /> : <Cara size={23} gesto={gesto} className="-mx-0.5" />}<span className="flex-1">{label}</span>{to === "/asistente" && <Avisos count={avisos} />}</NavLink>)}
          <hr className="!my-3 border-[var(--border)]" />
          {menuItems.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={linkClass}><Icon size={19} />{label}</NavLink>)}
        </nav>
        <button type="button" onClick={() => { setOpen(false); setPerfilAbierto(true); }} className="toca mt-auto flex items-center gap-3 rounded-2xl border border-[var(--border)] p-3 text-left text-sm">
          <Avatar foto={perfil.foto} texto={perfil.nombre || user.email || ""} />
          <span className="min-w-0"><span className="block truncate font-semibold">{perfil.nombre || "Tu perfil"}</span><span className="block truncate text-[var(--muted)]">{user.email}</span></span>
        </button>
      </aside>

      <div className="min-h-screen pb-32 lg:pb-0 lg:pl-72">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 bg-[var(--bg)]/75 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:px-8">
          <button className="toca -ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu size={22} /></button>
          {active?.to === "/" ? <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight">{perfil.saludo ? "Hola, " + perfil.saludo : "Hola"}</h1>
            : <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight">{active?.label ?? "Prismy"}</h1>}
          <button type="button" onClick={() => setPerfilAbierto(true)} className="toca flex h-11 w-11 items-center justify-center rounded-full" aria-label="Tu perfil"><Avatar foto={perfil.foto} texto={perfil.nombre || user.email || ""} /></button>
        </header>
        <main className="px-4 pt-2 pb-6 sm:px-6 lg:px-8">
          {appNotice && appLinks.length > 0 && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[var(--primary-soft)] p-4 text-sm">
              <Smartphone size={20} className="shrink-0 text-[var(--primary-text)]" />
              <p className="min-w-0 flex-1">
                <span className="font-semibold">Bajá la app.</span> Los movimientos llegan al instante, sin abrir la web.{" "}
                {appLinks.map((link, index) => <span key={link.label}>{index > 0 && " · "}<a href={link.url} target="_blank" rel="noreferrer" className="font-semibold text-[var(--primary-text)] underline">{link.label}</a></span>)}
              </p>
              <button type="button" onClick={() => { setAppNotice(false); try { localStorage.setItem("finanzas-aviso-app", "cerrado"); } catch { /* sin almacenamiento */ } }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface)]" aria-label="Cerrar aviso"><X size={18} /></button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      <BarraInferior avisos={avisos} gesto={gesto} />
      {perfilAbierto && <PerfilSheet perfil={perfil} email={user.email ?? ""} dark={dark} onTheme={setDark} onSignOut={signOut} onClose={() => setPerfilAbierto(false)} />}
    </div>
  );
}
