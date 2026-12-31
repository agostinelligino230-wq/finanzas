import { useEffect, useMemo, useState } from "react";
import { detectGoalIcon, goalFromRow, metasConMovimientos, planToRow, type Goal, type GoalRow } from "../../shared/ahorro";
import type { Cobro } from "../../shared/cobro";
import type { Plan } from "../../shared/metas";
import { readCache, writeCache } from "./cache";
import type { Movement } from "./movements";
import { supabase } from "./supabase";
import { useVuelta } from "./vuelta";

export type NuevaMeta = { name: string; target: number; saved: number; plan: Plan | null };
// saved solo si se corrigió a mano: lo que se escribe pasa a ser el punto de partida y desde ahí se sigue sumando solo.
export type CambioMeta = { name: string; target: number; saved?: number; plan: Plan | null };

// Crear una meta también se usa en la bienvenida, antes de entrar a la app.
export async function crearMeta(userId: string, { name, target, saved, plan }: NuevaMeta) {
  if (!supabase) return null;
  const { data, error } = await supabase.from("savings_goals").insert({ user_id: userId, name, target, saved, icon: detectGoalIcon(name), ...(plan ? planToRow(plan) : {}) }).select().single();
  return error || !data ? null : goalFromRow(data as GoalRow);
}

// Las metas de ahorro, con lo que entra en la categoría Ahorro ya sumado. movements: todos los de la persona.
export function useMetas(userId: string, movements: Movement[], cobro: Cobro | null) {
  const [goals, setGoals] = useState<Goal[]>(() => readCache<Goal[]>("savings_goals", userId) ?? (readCache<GoalRow[]>("raw:savings_goals", userId) ?? []).map(goalFromRow));
  const [error, setError] = useState("");
  const vuelta = useVuelta();
  useEffect(() => { writeCache("savings_goals", userId, goals); }, [goals, userId]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from("savings_goals").select("*").order("created_at", { ascending: false }).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError("No se pudieron cargar las metas."); else setGoals(((data ?? []) as GoalRow[]).map(goalFromRow));
    });
    return () => { active = false; };
  }, [userId, vuelta]);
  const { metas, sinMeta } = useMemo(() => metasConMovimientos(goals, movements, cobro), [goals, movements, cobro]);

  const crear = async (nueva: NuevaMeta) => {
    const goal = await crearMeta(userId, nueva);
    if (!goal) { setError("No se pudo guardar la meta. Probá de nuevo."); return false; }
    setError("");
    setGoals((current) => [goal, ...current]);
    return true;
  };

  const cambiar = async (id: string, cambio: Record<string, unknown>) => {
    if (!supabase) return false;
    const { data, error: saveError } = await supabase.from("savings_goals").update(cambio).eq("id", id).select().single();
    if (saveError || !data) { setError("No se pudo guardar el cambio. Probá de nuevo."); return false; }
    setError("");
    setGoals((current) => current.map((goal) => (goal.id === id ? goalFromRow(data as GoalRow) : goal)));
    return true;
  };

  const quitar = async (id: string) => {
    if (!supabase) return false;
    const { error: saveError } = await supabase.from("savings_goals").delete().eq("id", id);
    if (saveError) { setError("No se pudo eliminar la meta."); return false; }
    setError("");
    setGoals((current) => current.filter((goal) => goal.id !== id));
    return true;
  };

  return {
    metas, sinMeta, error, crear, quitar,
    aceptarPlan: (id: string, plan: Plan) => cambiar(id, planToRow(plan)),
    editar: (id: string, { name, target, saved, plan }: CambioMeta) => cambiar(id, { name, target, icon: detectGoalIcon(name), ...(saved !== undefined ? { saved } : {}), ...(plan ? planToRow(plan) : {}) }),
  };
}
