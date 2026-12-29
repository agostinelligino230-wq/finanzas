import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { disponible, useLector } from "../lib/notificaciones";
import { supabase } from "../lib/supabase";
import { useColors } from "../lib/theme";
import { Button, IconButton, T, styles } from "./ui";

const CLAVE = "finanzas-carga-sola";
const cerrada = () => { try { return localStorage.getItem(CLAVE) === "cerrada"; } catch { return false; } };

// Lo primero para que todo entre solo. En Android, que este celular lea los avisos de los bancos; en iPhone (Apple no lo permite), conectar una cuenta.
// Con eso andando no se muestra más, y se puede cerrar. De a una cosa: lo que va adentro espera a que esto no esté.
export function CargaSola({ userId, children }: { userId: string; children?: ReactNode }) {
  const colors = useColors();
  const { estado, refresh } = useLector();
  const [oculta, setOculta] = useState(cerrada);
  const [conectado, setConectado] = useState<boolean | null>(null); // Hasta saberlo, no se ofrece nada.
  useFocusEffect(useCallback(() => {
    if (disponible) { refresh(); return; }
    if (!supabase) return;
    let active = true;
    Promise.all([supabase.from("gmail_links").select("email").limit(1), supabase.from("mp_links").select("email").limit(1)])
      .then((respuestas) => { if (active) setConectado(respuestas.some(({ data, error }) => Boolean(error) || (data ?? []).length > 0)); })
      .catch(() => { /* sin conexión: no se ofrece */ });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refresh]));

  const listo = disponible ? estado.activo && estado.vinculado && !estado.revocado : conectado;
  if (listo === null) return null;
  if (listo || oculta) return children;
  const cerrar = () => { try { localStorage.setItem(CLAVE, "cerrada"); } catch { /* dura hasta cerrar la app */ } setOculta(true); };
  return (
    <View style={[styles.row, { gap: 12, marginTop: 12, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <T style={{ fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2 }}>Que se cargue solo</T>
        <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{disponible ? "Activalo una vez: cada aviso de tus bancos entra apenas te llega." : "Conectá tus cuentas una vez y cada gasto entra apenas pasa."}</T>
      </View>
      <View style={[styles.row, { gap: 0, marginRight: -12 }]}>
        <Button variant="secondary" label={disponible ? "Activar" : "Conectar"} onPress={() => router.push(disponible ? "/notificaciones" : "/cuentas")} style={{ minHeight: 44, backgroundColor: "transparent", borderColor: colors.muted }} />
        <IconButton icon="X" label="Cerrar" onPress={cerrar} />
      </View>
    </View>
  );
}
