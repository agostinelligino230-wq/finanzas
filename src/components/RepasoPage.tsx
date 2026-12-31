import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthGate";
import Cara from "./Cara";
import CompartidoSheet from "./CompartidoSheet";
import MovementDetail from "./MovementDetail";
import MovementRow from "./MovementRow";
import { ProviderIcon } from "./sheets";
import Seccion, { TituloSeccion, VerMas } from "./Seccion";
import { CategoryIcon, ErrorBox } from "./ui";
import { findCategory, useCategories } from "../lib/categories";
import { money, todayISO } from "../lib/format";
import { useMovements, type Movement } from "../lib/movements";
import { usePayees } from "../lib/payees";
import { findProvider } from "../lib/providers";
import { COMPARTIDO, gastosDe } from "../../shared/compartidos";
import type { CambioDeMovimiento } from "../../shared/preguntas";
import { categoriasPara, desordenar, detalleDelRepaso, esUnPase, ordenadosSolos, ordenarEn, porOrdenar, tituloDelRepaso } from "../../shared/repaso";

const A_MANO = 6; // Cuántas categorías se ven sin abrir la lista.

// Para qué fue cada movimiento que llegó sin categoría, de a uno. Acá trae el aviso de las 22 (shared/repaso.ts).
export default function RepasoPage() {
  const { user, cobro } = useAuth();
  const data = useMovements(user.id);
  const { all, loaded, error, responder } = data;
  const { categories } = useCategories(user.id);
  const payees = usePayees(user.id);
  const [ultimo, setUltimo] = useState<{ item: Movement; texto: string } | null>(null);
  const [todas, setTodas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [compartido, setCompartido] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const today = todayISO();
  const { lista } = useMemo(() => porOrdenar(all, today, cobro), [all, today, cobro]);
  const solos = useMemo(() => ordenadosSolos(all, today), [all, today]);
  const item = lista[0];
  const opciones = useMemo(() => (item ? categoriasPara(item, all, categories) : null), [item, all, categories]);
  const abierto = all.find((entry) => entry.id === detail) ?? null;

  const hacer = async (cambio: CambioDeMovimiento, hecho: { item: Movement; texto: string } | null) => {
    setBusy(true);
    const ok = await responder([cambio]);
    setBusy(false);
    setFallo(!ok);
    if (ok) { setUltimo(hecho); setTodas(false); }
  };
  const elegir = (category: string | null) => hacer(ordenarEn(item, category), { item, texto: category ? money(item.amount) + " quedaron en " + findCategory(categories, item.type, category).name + "." : "Lo dejé como estaba." });
  const pase = () => hacer(esUnPase(item), { item, texto: "Ya no suma: es un pase entre tus cuentas." });

  const provider = item ? findProvider(item.source) : null;
  const visibles = opciones ? (todas ? opciones.lista : opciones.lista.slice(0, A_MANO)) : [];
  return (
    <div className="mx-auto max-w-[540px] px-1 pb-4 sm:px-0">
      <ErrorBox message={error} />
      {!loaded && all.length === 0 ? <div role="status" aria-label="Cargando tus movimientos" className="space-y-3 pt-6"><span className="cargando block h-24" /><span className="cargando block h-40" /></div>
        : item && opciones ? (
          <section key={item.id} aria-live="polite" className="aparecen pt-2 text-center">
            <span className="mx-auto flex w-fit">{provider && <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={56} />}</span>
            <h2 className="mx-auto mt-4 max-w-sm text-[26px] font-semibold leading-8 tracking-[-0.02em]">{tituloDelRepaso(item)}</h2>
            <p className="mt-1.5 text-[var(--muted)]">{detalleDelRepaso(item)}</p>
            <div className="mt-6 grid grid-cols-2 gap-2.5 text-left">
              {visibles.map((entry) => (
                <button key={entry.id} type="button" disabled={busy} onClick={() => elegir(entry.id)} className={"toca flex min-h-[60px] items-center gap-3 rounded-2xl border px-3 py-2 text-left font-semibold disabled:opacity-60 " + (entry.id === opciones.sugerida ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)]")}>
                  <CategoryIcon category={entry} size={36} /><span className="min-w-0 leading-5">{entry.name}{entry.id === opciones.sugerida && <span className="block text-xs font-normal text-[var(--muted)]">Parece esta</span>}</span>
                </button>
              ))}
            </div>
            {opciones.lista.length > A_MANO && <button type="button" onClick={() => setTodas(!todas)} className={VerMas}>{todas ? "Ver menos" : "Ver todas las categorías"}</button>}
            <div className="mt-2 grid grid-cols-2 gap-2.5 text-sm font-semibold">
              <button type="button" disabled={busy} onClick={() => elegir(null)} className="toca min-h-12 rounded-xl border border-[var(--border)] px-3 py-2 leading-5">Dejarlo así</button>
              <button type="button" disabled={busy} onClick={pase} className="toca min-h-12 rounded-xl border border-[var(--border)] px-3 py-2 leading-5">Es un pase entre mis cuentas</button>
              {item.type === "ingreso" && gastosDe(item, all).length > 0 && <button type="button" disabled={busy} onClick={() => setCompartido(true)} className="toca col-span-2 min-h-12 rounded-xl border border-[var(--border)] px-3 py-2 leading-5">{COMPARTIDO.botonIngreso}</button>}
            </div>
            <p className="mt-4 text-sm text-[var(--muted)]">{lista.length === 1 ? "Es el último." : lista.length === 2 ? "Queda 1 más." : "Quedan " + (lista.length - 1) + " más."}</p>
          </section>
        ) : (
          <section className="aparecen py-8 text-center">
            <Cara size={96} gesto="contento" className="mx-auto" />
            <h2 className="mt-4 text-[26px] font-semibold tracking-[-0.02em]">Está todo ordenado</h2>
            <p className="mx-auto mt-1 max-w-xs text-[var(--muted)]">Si mañana queda algo sin categoría, te aviso a las 22.</p>
            <Link to="/" className="toca mt-5 inline-flex min-h-12 items-center rounded-xl bg-[var(--primary-soft)] px-5 font-semibold text-[var(--primary-text)]">Ir a Inicio</Link>
          </section>
        )}
      {fallo && <p role="alert" className="mt-3 text-center text-sm text-[var(--expense)]">No se pudo guardar. Probá de nuevo.</p>}
      {ultimo && <p role="status" className="mt-4 flex items-center justify-center gap-1 text-sm">{ultimo.texto}<button type="button" disabled={busy} onClick={() => hacer(desordenar(ultimo.item), null)} className="toca min-h-11 px-2 font-semibold text-[var(--primary-text)]">Deshacer</button></p>}
      {solos.length > 0 && (
        <Seccion className="mt-9">
          <TituloSeccion title="Hoy se ordenaron solos" />
          <p className="mt-0.5 text-sm text-[var(--muted)]">Porque ya me habías dicho para qué eran. Si alguno está mal, tocalo.</p>
          <div className="mt-2 divide-y divide-[var(--border)] border-t border-[var(--border)]">{solos.map((entry) => <MovementRow key={entry.id} item={entry} categories={categories} payees={payees.payees} onOpen={() => setDetail(entry.id)} />)}</div>
        </Seccion>
      )}
      {compartido && item && <CompartidoSheet item={item} data={data} onClose={() => setCompartido(false)} />}
      {abierto && <MovementDetail key={abierto.id + abierto.type} item={abierto} categories={categories} data={data} payees={payees} onClose={() => setDetail(null)} />}
    </div>
  );
}
