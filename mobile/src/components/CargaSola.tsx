import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { disponible, useLector } from "../lib/notificaciones";
import { supabase } from "../lib/supabase";
import { radius, useColors } from "../lib/theme";
import { Icon } from "./Icon";
import { Card, IconButton, T, styles } from "./ui";

const CLAVE = "finanzas-carga-sola";
const cerrada = () => { try { return localStorage.getItem(CLAVE) === "cerrada"; } catch { return false; } };

// Lo primero para que todo entre solo. En Android, que este celular lea los avisos de los bancos; en iPhone (Apple no lo permite), conectar una cuenta.
// Con eso andando no se muestra más, y se puede cerrar.
export function CargaSola({ userId }: { userId: string }) {
  const colors = useColors();
  const { estado, refresh } = useLector();
  const [oculta, setOculta] = useState(cerrada);
  const [conectado, setConectado] = useState(true); // Hasta saberlo, no se ofrece nada.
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
  if (listo || oculta) return null;
  const cerrar = () => { try { localStorage.setItem(CLAVE, "cerrada"); } catch { /* dura hasta cerrar la app */ } setOculta(true); };
  return (
    <Card style={{ paddingVertical: 12, paddingRight: 6 }}>
      <View style={[styles.row, { gap: 4 }]}>
        <Pressable accessibilityRole="button" onPress={() => router.push(disponible ? "/notificaciones" : "/cuentas")} style={({ pressed }) => [styles.row, { flex: 1, minWidth: 0, opacity: pressed ? 0.7 : 1 }]}>
          <View style={{ width: 44, height: 44, borderRadius: radius.field, alignItems: "center", justifyContent: "center", backgroundColor: colors.incomeSoft }}><Icon name="Zap" size={21} color={colors.income} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ fontWeight: "600" }}>Que se cargue solo</T>
            <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{disponible ? "Activalo una vez: cada aviso de tus bancos entra apenas te llega." : "Conectá tus cuentas una vez y cada gasto entra apenas pasa."}</T>
          </View>
        </Pressable>
        <IconButton icon="X" label="Cerrar" onPress={cerrar} />
      </View>
    </Card>
  );
}
