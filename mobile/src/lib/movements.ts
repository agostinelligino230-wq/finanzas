import { useCallback, useEffect, useMemo, useState } from "react";
import { MOVEMENT_COLUMNS, counts, fromRow, isListed, loadAllRows, needsReview, rereadErrorMessage, sortMovements, type Movement, type MovementRow, type NewMovement } from "../../../shared/movimientos";
import { conCambio, type CambioDeMovimiento } from "../../../shared/preguntas";
import { conDestino } from "../../../shared/saldos";
import { cardFromRow, statementFromRow, type CardRow, type CardStatementRow, type CardsState } from "../../../shared/tarjetas";
import { ordenarPagos } from "../../../shared/un-pago";
import { toast } from "../components/Toast";
import { useMiCobro } from "./cobro";
import { supabase } from "./supabase";
import { reintentar, useVuelta, volvio } from "./vuelta";

// Memoria entre pestañas: cada pantalla abre con lo último que se cargó y se actualiza sola.
const cache = new Map<string, Movement[]>();
const tarjetas = new Map<string, Pick<CardsState, "cards" | "statements">>();
const VACIO: Movement[] = [];
const SIN_TARJETAS: Pick<CardsState, "cards" | "statements"> = { cards: [], statements: [] };
const listeners = new Set<() => void>();
const publish = (userId: string, list: Movement[]) => { cache.set(userId, list); listeners.forEach((listener) => listener()); };

async function loadRows() {
  if (!supabase) return { data: [] as MovementRow[], error: null };
  const query = (columns: string) => loadAllRows<MovementRow, { message: string }>((from, to) => supabase!.from("movements").select(columns).order("movement_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, to));
  const first = await query(MOVEMENT_COLUMNS);
  return first.error ? query("*") : first; // Base sin el registro de avisos: se cargan igual, sin las vías.
}

export function useMovements(userId: string) {
  const [, setTick] = useState(0);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const crudos = cache.get(userId) ?? VACIO;
  const cobro = useMiCobro(userId);
  const { cards, statements } = tarjetas.get(userId) ?? SIN_TARJETAS;
  // Cada pago suma una sola vez: el del resumen, solo lo que no había entrado compra por compra; el de un fijo, sin repetir la transferencia.
  const all = useMemo(() => conDestino(ordenarPagos(crudos, cards, statements, cobro)), [crudos, cards, statements, cobro]);
  const loaded = cache.has(userId);
  const set = (update: (current: Movement[]) => Movement[]) => publish(userId, update(cache.get(userId) ?? []));

  useEffect(() => {
    const listener = () => setTick((value) => value + 1);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  // callado: al volver a la app se actualiza sin mostrar que está cargando.
  const cargar = useCallback(async (callado: boolean) => {
    if (!callado) setRefreshing(true);
    const [{ data, error: loadError }, credit, resumenes] = await Promise.all([loadRows(), supabase ? supabase.from("credit_cards").select("*") : null, supabase ? supabase.from("card_statements").select("*") : null]);
    setRefreshing(false);
    if (credit && resumenes && !credit.error && !resumenes.error) tarjetas.set(userId, { cards: ((credit.data ?? []) as CardRow[]).map(cardFromRow), statements: ((resumenes.data ?? []) as CardStatementRow[]).map(statementFromRow) });
    if (loadError) { if (!callado || !reintentar()) setError("No se pudieron cargar los movimientos. Revisá tu conexión."); return; }
    setError("");
    publish(userId, data.map(fromRow));
  }, [userId]);

  const reload = useCallback(() => cargar(false), [cargar]);
  const vuelta = useVuelta();
  useEffect(() => { cargar(vuelta > 0); }, [cargar, vuelta]);

  // Al instante: lo que entra por mail o por notificación aparece sin recargar.
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let conectado = false;
    const channel = client.channel("movimientos:" + userId + ":" + Math.random().toString(36).slice(2))
      .on("postgres_changes", { event: "*", schema: "public", table: "movements", filter: "user_id=eq." + userId }, (payload) => {
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (id) set((current) => current.filter((item) => item.id !== id));
          return;
        }
        const id = (payload.new as { id: string }).id;
        client.from("movements").select(MOVEMENT_COLUMNS).eq("id", id).maybeSingle().then(({ data }) => {
          if (!data) return;
          const item = fromRow(data as MovementRow);
          set((current) => sortMovements([item, ...current.filter((entry) => entry.id !== item.id)]));
        });
      })
      // Si se cortó y se volvió a conectar solo, lo que pasó en el medio no llega: se carga de nuevo.
      .subscribe((estado) => { if (estado === "SUBSCRIBED") { if (conectado) volvio(); conectado = true; } });
    return () => { client.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const movements = useMemo(() => all.filter(counts), [all]);
  const toReview = useMemo(() => all.filter(needsReview), [all]);
  const listed = useMemo(() => all.filter(isListed), [all]);

  const add = async (input: NewMovement) => {
    if (!supabase) return false;
    const { data, error: saveError } = await supabase.from("movements").insert({ user_id: userId, description: input.description, amount: input.amount, category: input.category, movement_type: input.type, movement_date: input.date, paid: input.paid, ...(input.currency && input.currency !== "ARS" ? { currency: input.currency, original_amount: input.original, exchange_rate: input.rate } : {}), ...(input.source ? { source: input.source, account: input.account } : {}), ...(input.excluded ? { excluded: true } : {}), ...(input.pagoCon ? { paid_via: input.pagoCon } : {}) }).select().single();
    if (saveError || !data) { setError("No se pudo guardar. Probá de nuevo."); return false; }
    setError("");
    const item = fromRow(data as MovementRow);
    set((current) => sortMovements([item, ...current.filter((entry) => entry.id !== item.id)]));
    return true;
  };

  // Se ve al instante; si no se guarda, vuelve como estaba y avisa.
  const togglePaid = async (item: Movement) => {
    if (!supabase) return;
    const flip = (paid: boolean) => set((current) => current.map((entry) => (entry.id === item.id ? { ...entry, paid } : entry)));
    flip(!item.paid);
    const { error: saveError } = await supabase.from("movements").update({ paid: !item.paid }).eq("id", item.id);
    if (saveError) { flip(item.paid); toast("No se pudo marcar como " + (item.paid ? "pendiente" : "pagado") + ". Revisá tu conexión.", { action: { label: "Reintentar", onPress: () => togglePaid(item) } }); }
  };

  // Confirmar un dudoso: desde ahora suma.
  const confirm = async (item: Movement) => {
    if (!supabase) return;
    const confirmedAt = new Date().toISOString();
    const { error: saveError } = await supabase.from("movements").update({ confirmed_at: confirmedAt }).eq("id", item.id);
    if (saveError) { toast("No se pudo confirmar «" + item.description + "». Revisá tu conexión.", { action: { label: "Reintentar", onPress: () => confirm(item) } }); return; }
    set((current) => current.map((entry) => (entry.id === item.id ? { ...entry, confirmedAt } : entry)));
    toast("Listo: ya suma a tus " + (item.type === "gasto" ? "gastos." : "ingresos."), { ok: true });
  };

  // Corregir un movimiento que llegó solo (por ejemplo, la IA leyó mal el monto). Queda confirmado.
  const update = async (item: Movement, input: NewMovement) => {
    if (!supabase) return false;
    const confirmedAt = item.confirmedAt ?? new Date().toISOString();
    const moneda = input.currency ?? "ARS";
    const cambio = moneda === "ARS" ? { original: null, rate: null } : { original: input.original ?? null, rate: input.rate ?? null };
    const { error: saveError } = await supabase.from("movements").update({
      description: input.description, amount: input.amount, category: input.category, movement_type: input.type, movement_date: input.date, paid: input.paid,
      currency: moneda, original_amount: cambio.original, exchange_rate: cambio.rate, confirmed_at: confirmedAt,
    }).eq("id", item.id);
    if (saveError) return false;
    set((current) => sortMovements(current.map((entry) => (entry.id === item.id ? {
      ...entry, description: input.description, amount: input.amount, category: input.category, type: input.type, date: input.date, paid: input.paid,
      currency: moneda, ...cambio, confirmedAt,
    } : entry))));
    return true;
  };

  // Volver a leer el mail del que salió, con los lectores de hoy: el servidor corrige monto y descripción.
  // Devuelve el problema para mostrarlo, o "" si salió bien.
  const reread = async (item: Movement) => {
    if (!supabase) return rereadErrorMessage();
    const { data, error: callError } = await supabase.functions.invoke("gmail", { body: { accion: "releer", movimiento: item.id } });
    if (callError || data?.error) return rereadErrorMessage(data?.error);
    const { data: row } = await supabase.from("movements").select(MOVEMENT_COLUMNS).eq("id", item.id).maybeSingle();
    if (row) {
      const next = fromRow(row as unknown as MovementRow);
      set((current) => sortMovements(current.map((entry) => (entry.id === item.id ? next : entry))));
    }
    return "";
  };

  const patch = (item: Movement, changes: Partial<Movement>) => set((current) => current.map((entry) => (entry.id === item.id ? { ...entry, ...changes } : entry)));

  // Lo que se edita en el detalle: categoría y nota.
  const saveDetail = async (item: Movement, input: { category: string; note: string | null }) => {
    if (!supabase) return false;
    // Si eligió otra categoría, ya dijo para qué fue: el repaso no se lo pregunta y sirve para ordenar el próximo.
    const cambio = input.category !== item.category;
    const { error: saveError } = await supabase.from("movements").update({ category: input.category, note: input.note, ...(cambio ? { reviewed_at: new Date().toISOString() } : {}) }).eq("id", item.id);
    if (saveError) { toast("No se pudo guardar. Revisá tu conexión."); return false; }
    patch(item, { ...input, revisado: item.revisado || cambio });
    return true;
  };

  // Lo que contestó la persona sobre uno o más movimientos (shared/preguntas.ts).
  const responder = async (cambios: CambioDeMovimiento[]) => {
    const client = supabase;
    if (!client) return false;
    const guardados = await Promise.all(cambios.map(({ id, values }) => client.from("movements").update(values).eq("id", id)));
    if (guardados.some(({ error: saveError }) => saveError)) { toast("No se pudo guardar. Revisá tu conexión."); return false; }
    set((current) => sortMovements(current.map((entry) => { const cambio = cambios.find(({ id }) => id === entry.id); return cambio ? conCambio(entry, cambio) : entry; })));
    return true;
  };

  // «No es un gasto» (pase entre cuentas propias): sigue en la lista, pero no suma.
  const setExcluded = async (item: Movement, excluded: boolean) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("movements").update({ excluded }).eq("id", item.id);
    if (saveError) { toast("No se pudo guardar. Revisá tu conexión."); return false; }
    patch(item, { excluded });
    return true;
  };

  const setPlace = async (item: Movement, input: { lat: number | null; lng: number | null; name: string; address: string }) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.rpc("set_movement_place", { p_id: item.id, p_lat: input.lat, p_lng: input.lng, p_place_name: input.name, p_place_address: input.address });
    if (saveError) { toast("No se pudo guardar el lugar. Revisá tu conexión."); return false; }
    patch(item, { place: { ...item.place, lat: input.lat, lng: input.lng, name: input.name || null, address: input.address || null, at: item.place.at ?? new Date().toISOString() } });
    return true;
  };

  const split = async (item: Movement, amount: number, category: string) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.rpc("split_movement", { p_id: item.id, p_amount: amount, p_category: category });
    if (saveError) { toast("No se pudo dividir. Revisá tu conexión."); return false; }
    await reload();
    return true;
  };

  // Foto del ticket: bucket privado, una carpeta por persona.
  const attachPhoto = async (item: Movement, uri: string, contentType: string) => {
    if (!supabase) return false;
    try {
      const body = await fetch(uri).then((response) => response.arrayBuffer());
      const path = userId + "/" + item.id + "-" + Date.now() + "." + (contentType.split("/")[1] ?? "jpeg");
      const { error: uploadError } = await supabase.storage.from("tickets").upload(path, body, { contentType });
      if (uploadError) throw uploadError;
      const { error: saveError } = await supabase.from("movements").update({ photo_path: path }).eq("id", item.id);
      if (saveError) { await supabase.storage.from("tickets").remove([path]); throw saveError; }
      if (item.photoPath) await supabase.storage.from("tickets").remove([item.photoPath]);
      patch(item, { photoPath: path });
      return true;
    } catch {
      toast("No se pudo subir la foto. Revisá tu conexión.");
      return false;
    }
  };

  const removePhoto = async (item: Movement) => {
    if (!supabase || !item.photoPath) return;
    const { error: saveError } = await supabase.from("movements").update({ photo_path: null }).eq("id", item.id);
    if (saveError) { toast("No se pudo quitar la foto. Revisá tu conexión."); return; }
    await supabase.storage.from("tickets").remove([item.photoPath]);
    patch(item, { photoPath: null });
  };

  // El bucket es privado: la foto se ve con un enlace que dura una hora.
  const photoLink = async (path: string) => {
    if (!supabase) return null;
    const { data } = await supabase.storage.from("tickets").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  };

  const remove = async (item: Movement) => {
    if (!supabase) return;
    const { error: saveError } = await supabase.from("movements").delete().eq("id", item.id);
    if (saveError) { toast("No se pudo borrar «" + item.description + "». Revisá tu conexión.", { action: { label: "Reintentar", onPress: () => remove(item) } }); return; }
    if (item.photoPath) await supabase.storage.from("tickets").remove([item.photoPath]);
    set((current) => current.filter((entry) => entry.id !== item.id));
  };

  return { all, loaded, movements, toReview, listed, responder, saveDetail, setExcluded, setPlace, split, attachPhoto, removePhoto, photoLink, error, refreshing, add, update, reread, togglePaid, confirm, remove, reload };
}
