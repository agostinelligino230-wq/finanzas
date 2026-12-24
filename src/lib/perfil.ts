import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { readCache, writeCache } from "./cache";
import { primerNombre } from "../../shared/perfil";

// Nombre y foto: lo que puso la persona o, si no puso nada, lo de su cuenta de Google.
type Guardado = { display_name: string | null; photo: string | null };
const LADO = 256;

export function usePerfil(user: User) {
  const [guardado, setGuardado] = useState<Guardado | null>(() => readCache<Guardado>("perfil", user.id) ?? null);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    // Base sin la migración 019: se sigue con lo de Google.
    supabase.from("user_settings").select("display_name, photo").maybeSingle().then(({ data, error }) => {
      if (!active || error) return;
      const next = (data as Guardado | null) ?? { display_name: null, photo: null };
      writeCache("perfil", user.id, next);
      setGuardado(next);
    });
    return () => { active = false; };
  }, [user.id]);

  const google = user.user_metadata as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const guardar = async (cambio: Partial<Guardado>) => {
    if (!supabase) return false;
    const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, ...cambio, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return false;
    const next = { display_name: null, photo: null, ...guardado, ...cambio };
    writeCache("perfil", user.id, next);
    setGuardado(next);
    return true;
  };
  const nombre = guardado?.display_name || google.full_name || google.name || "";
  return { nombre, saludo: primerNombre(nombre), foto: guardado?.photo || google.avatar_url || google.picture || null, fotoPropia: Boolean(guardado?.photo), guardar };
}
export type Perfil = ReturnType<typeof usePerfil>;

// La foto sale cuadrada y liviana: se recorta al centro y se achica antes de guardarla.
export async function achicarFoto(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const lado = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = LADO;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, LADO, LADO);
    context.drawImage(image, (image.width - lado) / 2, (image.height - lado) / 2, lado, lado, 0, 0, LADO, LADO);
    image.close();
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch { return null; }
}
