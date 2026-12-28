import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Text } from "../components/Texto";
import { Redirect, router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import type { User } from "@supabase/supabase-js";
import { MAX_NOMBRE } from "../../../shared/perfil";
import { useAuth } from "../lib/auth";
import { useMovimiento } from "../lib/movimiento";
import { achicarFoto, usePerfil } from "../lib/perfil";
import { WEB_URL } from "../lib/supabase";
import { elegirTema, useColors, useTema } from "../lib/theme";
import { Avatar } from "../components/Perfil";
import { Icon } from "../components/Icon";
import { AjustesDeUbicacion } from "../components/ubicacion";
import { Button, Card, Encabezado, ErrorBox, Field, Renglon, Screen, Segmented, T, styles } from "../components/ui";

export default function PerfilScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Perfil user={session.user} />;
}

function Perfil({ user }: { user: User }) {
  const { signOut } = useAuth();
  const colors = useColors();
  const tema = useTema();
  const [animaciones, elegirAnimaciones] = useMovimiento();
  const perfil = usePerfil(user);
  const [escrito, setEscrito] = useState<string | null>(null); // null: todavía no lo tocó.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nombre = escrito ?? perfil.nombre.slice(0, MAX_NOMBRE);
  const cambio = escrito !== null && escrito.trim() !== perfil.nombre;

  const guardar = async (datos: Parameters<typeof perfil.guardar>[0]) => {
    setBusy(true);
    setError("");
    const ok = await perfil.guardar(datos);
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Probá de nuevo.");
    return ok;
  };
  const elegir = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 1 });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      const photo = await achicarFoto(asset.uri);
      if (photo) await guardar({ photo }); else setError("No pudimos abrir esa imagen. Probá con otra.");
    } catch { setError("No se pudieron abrir tus fotos."); }
  };
  const salir = () => Alert.alert("¿Cerrar sesión?", undefined, [
    { text: "Cancelar", style: "cancel" },
    { text: "Cerrar sesión", style: "destructive", onPress: () => signOut() },
  ]);

  return (
    <Screen edges={["top", "bottom"]}>
      <Encabezado title="Tu perfil" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Card style={{ gap: 16 }}>
        <View style={[styles.row, { gap: 16 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cambiar tu foto" disabled={busy} onPress={elegir} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Avatar foto={perfil.foto} texto={perfil.nombre || user.email || ""} size={76} />
            <View style={{ position: "absolute", right: -4, bottom: -4, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}><Icon name="Camera" size={16} color={colors.accentText} /></View>
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>{perfil.nombre || "Poné tu nombre"}</Text>
            <T variant="small" numberOfLines={1} style={{ fontSize: 13 }}>{user.email ?? ""}</T>
            {perfil.fotoPropia ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => guardar({ photo: null })} style={{ minHeight: 40, justifyContent: "center" }}><Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>Quitar la foto</Text></Pressable> : null}
          </View>
        </View>
        <Field label="Cómo te llamamos" value={nombre} onChangeText={setEscrito} maxLength={MAX_NOMBRE} autoComplete="given-name" placeholder="Tu nombre" returnKeyType="done" />
        {cambio ? <Button label="Guardar" busy={busy} onPress={async () => { if (await guardar({ display_name: nombre.trim() || null })) setEscrito(null); }} /> : null}
        <ErrorBox message={error} />
      </Card>
      <Card style={{ gap: 10 }}>
        <T variant="label">Cómo se ve</T>
        <Segmented suave value={tema} onChange={elegirTema} options={[{ value: "oscuro", label: "Oscuro" }, { value: "claro", label: "Claro" }]} />
        <T variant="label" style={{ marginTop: 6 }}>Animaciones</T>
        <Segmented suave value={animaciones} onChange={elegirAnimaciones} options={[{ value: "completo", label: "Completas" }, { value: "suave", label: "Suaves" }, { value: "sin", label: "Ninguna" }]} />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <Renglon first icon="Landmark" title="Conectar cuentas" detail="Para que tus movimientos se carguen solos" onPress={() => router.push("/cuentas")} />
        <Renglon icon="Banknote" title="Día de cobro" detail="Desde qué día cuenta «tu mes»" onPress={() => router.push("/cobro")} />
        <Renglon icon="Bell" title="Notificaciones" detail="Qué te avisamos y cómo prenderlas" onPress={() => router.push("/avisos")} />
        <Renglon icon="ShieldCheck" title="Política de privacidad" onPress={() => WebBrowser.openBrowserAsync(WEB_URL + "/privacidad.html")} />
      </Card>
      <AjustesDeUbicacion userId={user.id} />
      <Button label="Cerrar sesión" icon="LogOut" variant="danger" onPress={salir} />
      <T variant="small" style={{ textAlign: "center" }}>Prismy {Constants.expoConfig?.version ?? ""}</T>
    </Screen>
  );
}
