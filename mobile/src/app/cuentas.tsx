import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, Switch, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { OTRA_CUENTA, ultimaLectura, VENCIDO } from "../../../shared/conexion";
import { loQueSeLee, rereadText } from "../../../shared/movimientos";
import { AUTO_PROVIDERS } from "../../../shared/providers";
import { useAuth } from "../lib/auth";
import { isInstant, useGmail, type ConnectResult } from "../lib/gmail";
import { disponible as lectorDisponible, useLector } from "../lib/notificaciones";
import { useColors } from "../lib/theme";
import { Icon } from "../components/Icon";
import { StatementSources } from "../components/statements";
import { Button, Card, Encabezado, ErrorBox, Loading, Notice, Renglon, Screen, T, styles } from "../components/ui";

const RESULTS: Record<ConnectResult, { text: string; ok: boolean }> = {
  ok: { text: "¡Listo! Tu Gmail quedó conectado y ya trajimos tus últimos movimientos.", ok: true },
  cancelado: { text: "No se conectó: cancelaste en la pantalla de Google.", ok: false },
  "sin-permiso": { text: "Falta un permiso: en la pantalla de Google tildá «Ver tus mensajes de correo electrónico» y probá de nuevo.", ok: false },
  "otra-cuenta": { text: OTRA_CUENTA, ok: false },
  vencido: { text: VENCIDO, ok: false },
  "sin-configurar": { text: "Algo falló al conectar. Probá de nuevo.", ok: false },
  error: { text: "Algo falló al conectar. Probá de nuevo.", ok: false },
};

export default function AccountsScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Accounts userId={session.user.id} />;
}

function Accounts({ userId }: { userId: string }) {
  const colors = useColors();
  const gmail = useGmail(userId);
  const params = useLocalSearchParams<{ gmail?: string; codigo?: string }>();
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [rereading, setRereading] = useState(false);

  // Vuelta de Google como enlace a la app (finanzas://conectar?gmail=…).
  useEffect(() => {
    if (!params.gmail) return;
    const { gmail: status, codigo } = params;
    router.setParams({ gmail: undefined, codigo: undefined });
    if (status === "confirmar") { gmail.confirm(codigo).then((result) => setNotice(RESULTS[result])); return; }
    setNotice(RESULTS[status as ConnectResult] ?? RESULTS.error);
    gmail.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.gmail]);

  const lector = useLector();
  const lectorActivo = lector.estado.activo && lector.estado.vinculado && !lector.estado.revocado;
  const link = gmail.link;
  const leido = link && ultimaLectura(link);
  const providers = link?.providers ?? AUTO_PROVIDERS.map((provider) => provider.id);
  const toggle = (id: string) => gmail.setProviders(providers.includes(id) ? providers.filter((entry) => entry !== id) : [...providers, id]);

  const connect = async () => {
    const result = await gmail.connect();
    if (result && result !== "cancelado") setNotice(RESULTS[result]);
  };
  const refresh = async () => {
    const result = await gmail.refresh();
    if (result) setNotice({ text: result.movimientos ? "Actualizado: " + result.movimientos + (result.movimientos === 1 ? " movimiento nuevo." : " movimientos nuevos.") : "Actualizado: no había movimientos nuevos.", ok: true });
  };
  const rereadAll = async () => {
    setRereading(true);
    const result = await gmail.refresh(true);
    setRereading(false);
    if (result) setNotice({ text: rereadText(result), ok: true });
  };
  const disconnect = () => Alert.alert("¿Desconectar tu Gmail?", "Los movimientos que ya se cargaron quedan.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Desconectar", style: "destructive", onPress: () => gmail.disconnect() },
  ]);

  return (
    <Screen refreshing={false} onRefresh={gmail.reload}>
      <Encabezado title="Conectar cuentas" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <ErrorBox message={gmail.error} onRetry={gmail.reload} />
      {notice ? <Notice message={notice.text} ok={notice.ok} /> : null}

      {/* En Android esto va primero: con el celular leyendo los avisos de los bancos, todo entra solo. */}
      {lectorDisponible ? (
        <Card style={{ gap: 10 }}>
          <View style={styles.row}>
            <Icon name="BellRing" size={20} color={lectorActivo ? colors.income : colors.muted} />
            <T variant="subtitle" style={{ flex: 1 }}>Notificaciones de tus bancos</T>
          </View>
          <T variant="small">{lectorActivo ? (lector.estado.escuchando ? "Activadas: cada aviso de tus bancos entra al instante." : "Activadas, esperando que Android conecte el lector.") : "Con las notificaciones activadas, lo que te avisa la app de tu banco se carga solo, en segundos."}</T>
          <Button label={lectorActivo ? "Ver estado" : "Activar"} variant={lectorActivo ? "secondary" : "primary"} onPress={() => router.push("/notificaciones")} />
        </Card>
      ) : null}

      {!gmail.loaded ? (gmail.error ? null : <Loading label="Buscando tu conexión con Gmail…" />) : <Card style={{ gap: 12 }}>
        {link ? (
          <>
            <View style={styles.row}>
              <View style={{ width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name="Check" size={22} color={colors.income} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontWeight: "600" }}>Gmail conectado</T>
                <T variant="small" numberOfLines={1}>{link.email ?? "Tu cuenta de Google"}</T>
              </View>
            </View>
            <T variant="small">{isInstant(link) ? "Al instante: cada aviso entra apenas llega el mail." : "Se lee una vez por día y cuando tocás «Actualizar ahora»."}</T>
            <T variant="small">{leido ? "Última lectura: " + new Date(leido).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Todavía no se leyó"}</T>
            <Button label={gmail.busy && !rereading ? "Leyendo…" : "Actualizar ahora"} icon="RefreshCw" variant="soft" onPress={refresh} busy={gmail.busy && !rereading} disabled={gmail.busy} />
            <View style={{ gap: 2 }}>
              <Button label={rereading ? "Leyendo todo tu Gmail…" : "Volver a leer todo Gmail"} icon="RefreshCw" variant="ghost" onPress={rereadAll} busy={rereading} disabled={gmail.busy} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />
              <T variant="small">Lee de nuevo tus avisos {loQueSeLee()} con los lectores de hoy: corrige lo que ya entró (menos lo que confirmaste o corregiste vos) y suma lo que falte. Puede tardar un minuto.</T>
            </View>
            <Renglon icon="Bell" title="Avisarme en el celular" detail="Cuando entra un movimiento te llega «Entró $…» o «Gastaste $…»." onPress={() => router.push("/avisos")} />
          </>
        ) : (
          <>
            <T variant="subtitle">Conectá tu Gmail</T>
            <T variant="small">Entrás con tu cuenta de Google, aceptás y listo. Los avisos de tus bancos y billeteras se cargan solos.</T>
            <Button label={gmail.busy ? "Abriendo Google…" : "Conectar con Google"} icon="Mail" onPress={connect} busy={gmail.busy} disabled={!gmail.loaded} />
            <T variant="small">Como la app es nueva, Google avisa que todavía no la verificó. Para seguir, tocá el enlace «Ir a … supabase.co» y después «Continuar». Si no ves el enlace, tocá antes «Configuración avanzada».</T>
          </>
        )}
        <T variant="label">{link ? "Qué se carga solo" : "Qué se va a cargar solo"}</T>
        {AUTO_PROVIDERS.map((provider) => (
          <View key={provider.id} style={[styles.row, { minHeight: 48 }]}>
            <View style={{ flex: 1 }}><T style={{ fontWeight: "600" }}>{provider.name}</T><T variant="small">{provider.auto}{provider.falta ? ". " + provider.falta : ""}</T></View>
            {link ? <Switch value={providers.includes(provider.id)} onValueChange={() => toggle(provider.id)} accessibilityLabel={"Leer " + provider.name} trackColor={{ true: colors.primary, false: colors.border }} /> : null}
          </View>
        ))}
        <View style={[styles.row, { gap: 8 }]}>
          <Icon name="ShieldCheck" size={16} color={colors.income} />
          <T variant="small" style={{ flex: 1 }}>Solo pedimos permiso para leer: nunca enviamos, borramos ni tocamos tus mails, y solo miramos los avisos de estas cuentas.</T>
        </View>
        {link ? <Button label="Desconectar Gmail" variant="ghost" onPress={disconnect} disabled={gmail.busy} /> : null}
      </Card>}
      {Platform.OS === "ios" ? (
        <Card style={{ gap: 8 }}>
          <T variant="subtitle">Avisos por mail de tus bancos</T>
          <T variant="small">En iPhone la app no puede leer las notificaciones de otras apps. Para que todo entre solo: conectá tu Gmail acá arriba y, en la app de cada banco, prendé los avisos por mail de compras, transferencias y plata recibida. Con iOS 27, desde la web también podés sumar sus notificaciones con un atajo.</T>
        </Card>
      ) : null}
      {link ? <StatementSources userId={userId} /> : null}
    </Screen>
  );
}
