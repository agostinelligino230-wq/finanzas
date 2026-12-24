import { useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { primerNombre } from "../../../shared/perfil";
import { createStore } from "./store";
import { supabase } from "./supabase";

// Nombre y foto, los mismos que en la web: lo que puso la persona o, si no puso nada, lo de su cuenta de Google.
type Guardado = { display_name: string | null; photo: string | null };
const VACIO: Guardado = { display_name: null, photo: null };
const LADO = 256;
const store = createStore<Guardado | undefined>(undefined);
const loading = new Set<string>();

async function load(userId: string) {
  if (!supabase || loading.has(userId)) return;
  loading.add(userId);
  try {
    // Base sin la migración 019: se sigue con lo de Google.
    const { data, error } = await supabase.from("user_settings").select("display_name, photo").maybeSingle();
    store.set(userId, () => (error ? VACIO : (data as Guardado | null) ?? VACIO));
  } catch {
    // Sin conexión: queda lo de Google y se vuelve a pedir la próxima vez que se abra una pantalla con la foto.
  }
  loading.delete(userId);
}

export function usePerfil(user: User) {
  const guardado = store.useValue(user.id);
  useEffect(() => { if (!store.has(user.id)) load(user.id); }, [user.id]);

  const google = user.user_metadata as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const guardar = async (cambio: Partial<Guardado>) => {
    if (!supabase) return false;
    const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, ...cambio, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return false;
    store.set(user.id, (current) => ({ ...VACIO, ...current, ...cambio }));
    return true;
  };
  const nombre = guardado?.display_name || google.full_name || google.name || "";
  return { nombre, saludo: primerNombre(nombre), foto: guardado?.photo || google.avatar_url || google.picture || null, fotoPropia: Boolean(guardado?.photo), guardar };
}

// La foto sale cuadrada y liviana: se recorta al centro y se achica antes de guardarla.
export async function achicarFoto(uri: string): Promise<string | null> {
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const lado = Math.min(original.width, original.height);
    const recorte = await ImageManipulator.manipulate(original)
      .crop({ originX: Math.floor((original.width - lado) / 2), originY: Math.floor((original.height - lado) / 2), width: lado, height: lado })
      .resize({ width: LADO, height: LADO })
      .renderAsync();
    const { base64 } = await recorte.saveAsync({ base64: true, compress: 0.82, format: SaveFormat.JPEG });
    return base64 ? "data:image/jpeg;base64," + base64 : null;
  } catch { return null; }
}
