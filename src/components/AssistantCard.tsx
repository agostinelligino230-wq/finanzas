import { AlertTriangle, ArrowRight, CheckCircle2, Info, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import Cara, { GESTO } from "./Cara";
import Seccion, { TituloSeccion } from "./Seccion";
import { Card, Numero } from "./ui";
import { money } from "../lib/format";
import { cortoDia, type Alerta, type Analisis, type Estado, type Tono } from "../lib/asistente";
import { mesEnTexto } from "../../shared/metas";

export const ESTADO_COLOR: Record<Estado, string> = { "sin-datos": "var(--muted)", poco: "var(--income)", bien: "var(--income)", atencion: "var(--warning-fill)", mucho: "var(--expense)" };
const TONO: Record<Tono, { icon: LucideIcon; color: string }> = {
  mal: { icon: AlertTriangle, color: "var(--expense)" }, ojo: { icon: AlertTriangle, color: "var(--warning)" }, info: { icon: Info, color: "var(--muted)" }, bien: { icon: CheckCircle2, color: "var(--income)" },
};

// «Te pasaste del límite» ya lo dice el título: no se repite abajo.
export const otrasAlertas = (analisis: Analisis) => analisis.alertas.filter((alerta) => alerta.clave !== "limite");

export function AlertRow({ alerta }: { alerta: Alerta }) {
  const { icon: Icon, color } = TONO[alerta.tono];
  const body = (
    <>
      <Icon size={18} className="mt-0.5 shrink-0" style={{ color }} />
      <span className="min-w-0 flex-1"><span className="block font-semibold">{alerta.titulo}</span><span className="block text-sm text-[var(--muted)]">{alerta.detalle}</span></span>
    </>
  );
  if (alerta.enlace === "/asistente") return <div className="flex items-start gap-3 py-3">{body}</div>;
  return <Link to={alerta.enlace} className="flex items-start gap-3 py-3">{body}<ArrowRight size={16} className="mt-1 shrink-0 text-[var(--muted)]" /></Link>;
}

const conPunto = (texto: string) => (/[.!?…]$/.test(texto) ? texto : texto + ".");

// En Inicio: cómo venís y los dos totales del mes, cuánto podés gastar y cuánto ahorrar. Es la única tarjeta de la pantalla.
export function PrisEnInicio({ analisis }: { analisis: Analisis }) {
  const { queda, ahorrado, faltaAhorrar } = analisis;
  const monto = (value: number) => <strong className="tabular-nums text-[var(--text)]">{money(value)}</strong>;
  return (
    <Link to="/asistente" className="toca block"><Card className="flex items-center gap-4 !py-5">
      <Cara size={80} gesto={GESTO[analisis.estado]} festeja={window.matchMedia("(min-width: 1024px)").matches} />
      <span className="min-w-0 flex-1">
        <span className="block text-[22px] font-semibold leading-7 tracking-[-0.02em]">{conPunto(analisis.titulo)}</span>
        {queda !== null && queda > 0 ? (
          <>
            <span className="mt-0.5 block">Podés gastar {monto(queda)} hasta el {cortoDia(analisis.to)}.</span>
            {faltaAhorrar > 0 ? <span className="mt-0.5 block text-sm text-[var(--muted)]">{analisis.conPlan ? "Tenés que ahorrar " : "Te conviene ahorrar "}{monto(faltaAhorrar)} este mes.</span>
              : ahorrado > 0 && <span className="mt-0.5 block text-sm text-[var(--muted)]">Ya ahorraste {monto(ahorrado)} este mes.</span>}
          </>
        ) : <span className="mt-0.5 block">{analisis.detalle}</span>}
      </span>
    </Card></Link>
  );
}

// La meta que está más cerca, con lo que falta.
export function MetaEnInicio({ analisis }: { analisis: Analisis }) {
  const meta = metaEnCurso(analisis);
  if (!meta) return null;
  const { name, saved, target, plan } = meta.goal;
  const parte = Math.floor((saved / target) * 100);
  return (
    <Seccion>
      <Link to="/ahorro" className="toca block">
        <TituloSeccion title={"Meta: " + name + (plan ? ", para " + mesEnTexto(plan.due) : "")}><span className="text-[22px] font-semibold tabular-nums tracking-[-0.02em]">{parte} %</span></TituloSeccion>
        <span className="mt-2.5 block h-3 overflow-hidden rounded-[4px] bg-[var(--border)]"><span className="crece-x block h-full rounded-[4px] bg-[var(--chart-expense)]" style={{ width: Math.max(0, Math.min(100, parte)) + "%" }} /></span>
        <span className="mt-2.5 flex flex-wrap justify-between gap-x-3 text-sm tabular-nums text-[var(--muted)]"><span>{money(saved)} de {money(target)}</span><span>Faltan {money(Math.max(0, target - saved))}</span></span>
        {meta.nuevo && <span className="mt-1 block text-sm font-semibold text-[var(--primary-text)]">Ajustá el plan de tu meta</span>}
      </Link>
    </Seccion>
  );
}

// Cuánto hay que ahorrar este mes en total. Va sobre el cuadro principal, en Pris y en Metas.
export function AhorroDelMes({ analisis: { ahorrado, faltaAhorrar, conPlan } }: { analisis: Analisis }) {
  const falta = faltaAhorrar > 0;
  return (
    <>
      <span className="block text-sm opacity-80">{falta ? (conPlan ? "Este mes tenés que ahorrar" : "Este mes te conviene ahorrar") : "Este mes ya ahorraste"}</span>
      <span className="text-3xl font-bold tracking-tight"><Numero value={falta ? faltaAhorrar : ahorrado} /></span>{falta && ahorrado > 0 && <span className="opacity-80"> más</span>}
      {falta && (
        <>
          <span className="mt-3 block h-3 overflow-hidden rounded-full bg-white/15"><span className="crece-x block h-full rounded-full bg-[#4be0ab]" style={{ width: (ahorrado / (ahorrado + faltaAhorrar)) * 100 + "%" }} /></span>
          <span className="mt-2 block text-sm opacity-90">Separaste <strong className="tabular-nums">{money(ahorrado)}</strong> de {money(ahorrado + faltaAhorrar)}</span>
        </>
      )}
    </>
  );
}

// La que tiene la fecha más cercana; si ninguna tiene plan, la primera sin completar.
export const metaEnCurso = ({ metas }: Analisis) => metas.filter((item) => !item.completa).sort((a, b) => (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"))[0];
