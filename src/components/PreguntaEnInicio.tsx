import { useState } from "react";
import type { Pregunta, Respuesta } from "../../shared/preguntas";

// Lo que la app no puede saber sola. Se pregunta de a una cosa y se contesta con un toque (shared/preguntas.ts).
export default function PreguntaEnInicio({ preguntas, onResponder }: { preguntas: Pregunta[]; onResponder: (respuesta: Respuesta) => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [fallo, setFallo] = useState("");
  const pregunta = preguntas[0];
  if (!pregunta) return null;
  const responder = async (respuesta: Respuesta) => {
    setBusy(true);
    const ok = await onResponder(respuesta);
    setBusy(false);
    setFallo(ok ? "" : pregunta.clave);
  };
  const { opciones, no } = pregunta;
  const unica = opciones.length === 1;
  return (
    <section aria-label="Una pregunta de Prismy" aria-live="polite" className="border-y border-[var(--border)] py-[18px]">
      <h2 className="text-lg font-semibold leading-6">{pregunta.titulo}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{pregunta.detalle}</p>
      <div className={"mt-3 grid gap-2.5 " + (unica ? "grid-cols-2" : "")}>
        {opciones.map((opcion) => (
          <button key={opcion.id} type="button" disabled={busy} onClick={() => responder(opcion.respuesta)} className={"toca min-h-12 rounded-xl bg-[var(--primary-soft)] px-3 py-2 font-semibold leading-5 text-[var(--primary-text)] disabled:opacity-60 " + (unica ? "" : "text-left")}>
            {opcion.label}{opcion.detalle && <span className="block text-sm font-normal">{opcion.detalle}</span>}
          </button>
        ))}
        <button type="button" disabled={busy} onClick={() => responder(no.respuesta)} className="toca min-h-12 rounded-xl border border-[var(--border)] px-3 py-2 font-semibold leading-5 disabled:opacity-60">{no.label}</button>
      </div>
      {fallo === pregunta.clave && <p role="alert" className="mt-2 text-sm text-[var(--expense)]">No se pudo guardar. Probá de nuevo.</p>}
      {preguntas.length > 1 && <p className="mt-2 text-sm text-[var(--muted)]">{preguntas.length === 2 ? "Después de esta queda una más." : "Después de esta quedan " + (preguntas.length - 1) + " más."}</p>}
    </section>
  );
}
