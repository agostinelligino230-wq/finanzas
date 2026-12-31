import { useCallback, useEffect, useState } from "react";
import { detectGoalIcon, goalFromRow, planToRow, type Goal, type GoalRow } from "../../../shared/ahorro";
import type { Plan } from "../../../shared/metas";
import { createStore } from "./store";
import { toast } from "../components/Toast";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";

// Metas de ahorro (las mismas que en la web).
const store = createStore<Goal[]>([]);
export type NuevaMeta = { name: string; target: number; saved: number; plan: Plan | null };
// saved solo si se corrigió a mano: lo que se escribe pasa a ser el punto de partida y desde ahí se sigue sumando solo.
export type CambioMeta = { name: string; target: number; saved?: number; plan: Plan | null };

export function useSavings(userId: string) {
  const goals = store.useValue(userId);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!supabase) return;
    const { data, error: loadError } = await supabase.from("savings_goals").select("*").order("created_at", { ascending: false });
    if (loadError) { setError("No se pudieron cargar las metas."); return; }
    setError("");
    store.set(userId, () => ((data ?? []) as GoalRow[]).map(goalFromRow));
  }, [userId]);

  const vuelta = useVuelta();
  useEffect(() => { reload(); }, [reload, vuelta]);

  const crear = async ({ name, target, saved, plan }: NuevaMeta) => {
    if (!supabase) return false;
    const { data, error: saveError } = await supabase.from("savings_goals").insert({ user_id: userId, name, target, saved, icon: detectGoalIcon(name), ...(plan ? planToRow(plan) : {}) }).select().single();
    if (saveError || !data) return false;
    store.set(userId, (current) => [goalFromRow(data as GoalRow), ...current]);
    return true;
  };

  const cambiar = async (id: string, cambio: Record<string, unknown>) => {
    if (!supabase) return false;
    const { data, error: saveError } = await supabase.from("savings_goals").update(cambio).eq("id", id).select().single();
    if (saveError || !data) { toast("No se pudo guardar el cambio. Revisá tu conexión."); return false; }
    store.set(userId, (current) => current.map((item) => (item.id === id ? goalFromRow(data as GoalRow) : item)));
    return true;
  };

  const quitar = async (id: string) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("savings_goals").delete().eq("id", id);
    if (saveError) { toast("No se pudo eliminar la meta. Revisá tu conexión."); return false; }
    store.set(userId, (current) => current.filter((item) => item.id !== id));
    return true;
  };

  return {
    goals, error, reload, crear, quitar,
    aceptarPlan: (id: string, plan: Plan) => cambiar(id, planToRow(plan)),
    editar: (id: string, { name, target, saved, plan }: CambioMeta) => cambiar(id, { name, target, icon: detectGoalIcon(name), ...(saved !== undefined ? { saved } : {}), ...(plan ? planToRow(plan) : {}) }),
  };
}
