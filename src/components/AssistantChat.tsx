import { useEffect, useRef, useState, type FormEvent } from "react";
import { SendHorizontal } from "lucide-react";
import Cara from "./Cara";
import { Card, sheetField as field } from "./ui";
import { MAX_PREGUNTA, preguntar, type Mensaje } from "../lib/asistente";

// La charla sigue si cambiás de pantalla y volvés. No se guarda en ningún lado: al recargar la página se borra.
const charlas = new Map<string, Mensaje[]>();

export default function AssistantChat({ userId, preguntas, activo, disponible, onToggle }: { userId: string; preguntas: string[]; activo: boolean; disponible: boolean; onToggle: (ia: boolean) => Promise<boolean> }) {
  const [mensajes, setMensajes] = useState<Mensaje[]>(() => charlas.get(userId) ?? []);
  useEffect(() => { charlas.set(userId, mensajes); }, [mensajes, userId]);
  const [text, setText] = useState("");
  const [detalle, setDetalle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (mensajes.length > 0) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [mensajes, busy]);

  const send = async (question: string) => {
    const texto = question.trim();
    if (!texto || busy) return;
    const charla: Mensaje[] = [...mensajes, { rol: "persona", texto }];
    setMensajes(charla);
    setText("");
    setError("");
    setBusy(true);
    const result = await preguntar(charla);
    setBusy(false);
    if (result.respuesta) setMensajes([...charla, { rol: "asistente", texto: result.respuesta }]);
    else { setMensajes(mensajes); setText(texto); setError(result.error ?? ""); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); send(text); };

  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-bold"><Cara size={30} gesto={busy ? "piensa" : "tranquilo"} />{activo ? "¿En qué te ayudo?" : "Permití que la IA te asista"}</h2>
      {!activo ? (
        <div className="mt-2 text-sm">
          <p className="text-[var(--muted)]">Te ayuda a organizar tus gastos, llegar a fin de mes y cumplir tus metas, a partir de tus propios números.</p>
          {detalle && <p className="mt-3 rounded-2xl bg-[var(--surface-2)] p-4 text-[var(--muted)]"><strong className="text-[var(--text)]">Qué se manda:</strong> tu pregunta, los totales del mes, cuánto te entra, tus categorías, los gastos fijos, las metas y los diez gastos más grandes con su descripción. No van tu nombre, tu email, los nombres de a quién le transferiste, ni CBU, notas, fotos o lugares. Lo procesa Gemini, de Google, en su plan gratis: Google puede usar esos datos para mejorar sus productos.</p>}
          {disponible ? <button type="button" onClick={() => detalle ? onToggle(true) : setDetalle(true)} className="mt-3 min-h-11 w-full rounded-2xl bg-[var(--accent)] px-5 font-semibold text-[var(--accent-text)]">{detalle ? "Aceptar y permitir" : "Permitir"}</button>
            : <p className="mt-3 rounded-2xl bg-[var(--surface-2)] px-3 py-2">Todavía no está disponible: falta actualizar la base de datos.</p>}
        </div>
      ) : (
        <>
          <div className="mt-3 space-y-3" aria-live="polite">
            {mensajes.map((item, index) => (
              <div key={index} className={"hoja w-fit max-w-[88%] rounded-3xl px-4 py-3 text-[15px] leading-6 " + (item.rol === "persona" ? "ml-auto rounded-br-lg bg-[var(--primary)] text-white" : "rounded-bl-lg bg-[var(--surface-2)]")}><Texto value={item.texto} /></div>
            ))}
            {busy && <p className="flex items-center gap-2 text-sm text-[var(--muted)]"><Cara size={34} gesto="piensa" />Mirando tus números…</p>}
            <div ref={endRef} />
          </div>
          {mensajes.length === 0 && <div className="flex flex-wrap gap-2">{preguntas.map((question) => <button key={question} type="button" onClick={() => send(question)} className="min-h-11 rounded-full bg-[var(--primary-soft)] px-4 text-sm font-semibold text-[var(--primary-text)]">{question}</button>)}</div>}
          {error && <p role="alert" className="mt-3 text-sm text-[var(--expense)]">{error}</p>}
          <form onSubmit={submit} className="mt-3 flex gap-2">
            <input value={text} onChange={(event) => setText(event.target.value)} maxLength={MAX_PREGUNTA} placeholder="Escribí tu pregunta" aria-label="Tu pregunta" className={field} />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Preguntar" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-text)] disabled:opacity-50"><SendHorizontal size={20} /></button>
          </form>
          <p className="mt-2 text-xs text-[var(--muted)]">La IA se puede equivocar. No es asesoramiento financiero. <button type="button" onClick={() => onToggle(false)} className="font-semibold underline">Desactivar la IA</button></p>
        </>
      )}
    </Card>
  );
}

// Texto simple: renglones y puntos con «- ». Sin HTML de la IA.
function Texto({ value }: { value: string }) {
  return <>{value.replace(/\*\*/g, "").split(/\n+/).filter((line) => line.trim()).map((line, index) => {
    const punto = /^\s*[-*•]\s+/.test(line);
    return <p key={index} className={(index > 0 ? "mt-1.5 " : "") + (punto ? "flex gap-2" : "")}>{punto && <span aria-hidden>•</span>}<span>{line.replace(/^\s*[-*•]\s+/, "")}</span></p>;
  })}</>;
}
