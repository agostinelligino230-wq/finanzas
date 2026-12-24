import { AlertTriangle, ArrowRight, CheckCircle2, ChevronRight, Info, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import Cara, { GESTO } from "./Cara";
import { Anillo, Barra, Card, Numero } from "./ui";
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

// En Inicio: cómo venís y los dos totales del mes (gastar y ahorrar) en una tarjeta; la meta que está más cerca, en otra.
export default function AssistantCard({ analisis }: { analisis: Analisis }) {
  const meta = metaEnCurso(analisis);
  const { queda, limite, ahorrado, faltaAhorrar } = analisis;
  const hayTotales = queda !== null && queda > 0;
  const usado = limite && queda !== null ? 100 - (queda / limite) * 100 : 0;
  const parte = meta ? Math.floor((meta.goal.saved / meta.goal.target) * 100) : 0;
  return (
    <>
      <Card className="!p-3.5">
        <Link to="/asistente" className="flex min-h-12 items-center gap-3 px-0.5">
          <Cara size={42} gesto={GESTO[analisis.estado]} />
          <span className="min-w-0 flex-1"><span className="block font-bold">{analisis.titulo}</span>{!hayTotales && <span className="block text-sm text-[var(--muted)]">{analisis.detalle}</span>}</span>
          <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
        </Link>
        {hayTotales && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Total to="/asistente" titulo="Podés gastar" monto={queda} detalle={"hasta el " + cortoDia(analisis.to)} parte={usado} color={ESTADO_COLOR[analisis.estado]} />
            {faltaAhorrar > 0 ? <Total to="/ahorro" titulo={analisis.conPlan ? "Tenés que ahorrar" : "Te conviene ahorrar"} monto={faltaAhorrar} detalle="este mes" parte={(ahorrado / (ahorrado + faltaAhorrar)) * 100} color="var(--primary-text)" />
              : ahorrado > 0 ? <Total to="/ahorro" titulo="Ya ahorraste" monto={ahorrado} detalle="este mes" parte={100} color="var(--income)" /> : null}
          </div>
        )}
      </Card>
      {meta && (
        <Link to="/ahorro" className="tarjeta toca flex items-center gap-4 rounded-3xl p-4">
          <Anillo parte={parte}><span className="text-sm font-bold tabular-nums">{parte} %</span></Anillo>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-[var(--muted)]">{meta.nuevo ? "Ajustá el plan de tu meta" : meta.goal.plan ? "Tu meta para " + mesEnTexto(meta.goal.plan.due) : "Tu meta"}</span>
            <span className="block truncate text-lg font-bold">{meta.goal.name}</span>
            <span className="block text-sm tabular-nums text-[var(--muted)]"><strong className="text-[var(--text)]">{money(meta.goal.saved)}</strong> de {money(meta.goal.target)}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
        </Link>
      )}
    </>
  );
}

const Total = ({ to, titulo, monto, detalle, parte, color }: { to: string; titulo: string; monto: number; detalle: string; parte: number; color: string }) => (
  <Link to={to} className="toca min-w-0 rounded-2xl bg-[var(--surface-2)] p-3">
    <span className="block truncate text-[13px] text-[var(--muted)]">{titulo}</span>
    <strong className="block truncate text-xl tracking-tight"><Numero value={monto} /></strong>
    <span className="mb-2 block text-xs text-[var(--muted)]">{detalle}</span>
    <Barra parte={parte} color={color} />
  </Link>
);

// Cuánto hay que ahorrar este mes en total. Va sobre el cuadro violeta, en el Asistente y en Metas.
export function AhorroDelMes({ analisis: { ahorrado, faltaAhorrar, conPlan } }: { analisis: Analisis }) {
  const falta = faltaAhorrar > 0;
  return (
    <>
      <span className="block text-sm opacity-80">{falta ? (conPlan ? "Este mes tenés que ahorrar" : "Este mes te conviene ahorrar") : "Este mes ya ahorraste"}</span>
      <span className="text-3xl font-bold tracking-tight"><Numero value={falta ? faltaAhorrar : ahorrado} /></span>{falta && ahorrado > 0 && <span className="opacity-80"> más</span>}
      {falta && (
        <>
          <span className="mt-3 block h-3 overflow-hidden rounded-full bg-white/15"><span className="crece-x block h-full rounded-full bg-[#3fe0a6]" style={{ width: (ahorrado / (ahorrado + faltaAhorrar)) * 100 + "%" }} /></span>
          <span className="mt-2 block text-sm opacity-90">Separaste <strong className="tabular-nums">{money(ahorrado)}</strong> de {money(ahorrado + faltaAhorrar)}</span>
        </>
      )}
    </>
  );
}

// La que tiene la fecha más cercana; si ninguna tiene plan, la primera sin completar.
export const metaEnCurso = ({ metas }: Analisis) => metas.filter((item) => !item.completa).sort((a, b) => (a.goal.plan?.due ?? "9999").localeCompare(b.goal.plan?.due ?? "9999"))[0];
