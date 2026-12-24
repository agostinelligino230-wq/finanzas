import { Pressable, Switch, View } from "react-native";
import { router, type Href } from "expo-router";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "../../lib/auth";
import { useMovements } from "../../lib/movements";
import { pedirPermiso, tienePermiso, useUbicacion } from "../../lib/ubicacion";
import { WEB_URL } from "../../lib/supabase";
import { useColors } from "../../lib/theme";
import { Icon } from "../../components/Icon";
import { Cabecera } from "../../components/Perfil";
import { toast } from "../../components/Toast";
import { confirmAction } from "../../components/fixedUi";
import { Button, Card, Screen, T, styles } from "../../components/ui";

// Las secciones de la web que no tienen pestaña propia.
const LINKS: { href: Href; icon: string; title: string; detail: string }[] = [
  { href: "/perfil", icon: "UserRound", title: "Tu perfil", detail: "Tu foto, tu nombre y cómo se ve" },
  { href: "/fijos", icon: "CalendarClock", title: "Fijos y tarjetas", detail: "Lo que pagás todos los meses" },
  { href: "/ahorro", icon: "Target", title: "Metas", detail: "Para qué ahorrás y cuánto separar por mes" },
  { href: "/graficos", icon: "ChartColumn", title: "Gráficos", detail: "Mes a mes y en qué se fue la plata" },
  { href: "/cobro", icon: "Banknote", title: "Día de cobro", detail: "Desde qué día cuenta «tu mes»" },
];

function Ubicacion({ userId }: { userId: string }) {
  const colors = useColors();
  const { prendida, setPrendida, borrarTodo } = useUbicacion(userId);
  const { reload } = useMovements(userId);
  const change = async (value: boolean) => {
    if (!(await setPrendida(value))) { toast("No se pudo guardar. Revisá tu conexión."); return; }
    if (value && !(await tienePermiso())) await pedirPermiso();
  };
  const forget = () => confirmAction("¿Borrar todas las ubicaciones?", "Se borran de todos tus movimientos. No se puede deshacer.", "Borrar", async () => {
    if (await borrarTodo()) { await reload(); toast("Listo: se borraron las ubicaciones.", { ok: true }); }
    else toast("No se pudieron borrar. Revisá tu conexión.");
  });
  return (
    <Card style={{ gap: 8 }}>
      <View style={[styles.row, { minHeight: 48 }]}>
        <View style={{ flex: 1 }}><T style={{ fontWeight: "600" }}>Guardar dónde hice cada gasto</T><T variant="small">Queda solo en el movimiento y lo ves solamente vos.</T></View>
        <Switch value={prendida} onValueChange={change} trackColor={{ true: colors.income, false: colors.border }} accessibilityLabel="Guardar dónde hice cada gasto" />
      </View>
      <Button label="Borrar todas las ubicaciones" variant="secondary" onPress={forget} />
    </Card>
  );
}

export default function More() {
  const { session } = useAuth();
  const colors = useColors();
  return (
    <Screen>
      <Cabecera title="Más" />
      <Card style={{ paddingVertical: 4 }}>
        {LINKS.map((link, index) => (
          <Pressable key={link.title} accessibilityRole="button" accessibilityLabel={link.title} accessibilityHint={link.detail} onPress={() => router.push(link.href)}
            style={({ pressed }) => [styles.row, { minHeight: 64, opacity: pressed ? 0.7 : 1, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border }]}>
            <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}><Icon name={link.icon} size={20} color={colors.primaryText} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontWeight: "600" }}>{link.title}</T>
              <T variant="small" numberOfLines={1}>{link.detail}</T>
            </View>
            <Icon name="ChevronRight" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </Card>
      {session ? <Ubicacion userId={session.user.id} /> : null}
      <Button label="Política de privacidad" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(WEB_URL + "/privacidad.html")} />
      <T variant="small" style={{ textAlign: "center" }}>Finanzas Personales {Constants.expoConfig?.version ?? ""}</T>
    </Screen>
  );
}
