import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AbrirAviso } from "../components/AbrirAviso";
import { Entrada } from "../components/PrismaInicio";
import { Toaster } from "../components/Toast";
import { AuthProvider, useAuth } from "../lib/auth";
import { useListaDeApps } from "../lib/notificaciones";
import { useColors } from "../lib/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
      <Entrada />
    </SafeAreaProvider>
  );
}

// Cada pantalla decide a dónde mandar si falta (o sobra) la sesión: ver (tabs)/_layout y login.
function Root() {
  const { loading } = useAuth();
  const colors = useColors();
  useListaDeApps();
  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} /></View>;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="agregar" options={{ presentation: "modal" }} />
        <Stack.Screen name="pagar" options={{ presentation: "modal" }} />
        <Stack.Screen name="fijo" options={{ presentation: "modal" }} />
        <Stack.Screen name="movimiento" options={{ presentation: "modal" }} />
        <Stack.Screen name="tarjeta" options={{ presentation: "modal" }} />
        <Stack.Screen name="cuota" options={{ presentation: "modal" }} />
        <Stack.Screen name="categoria" options={{ presentation: "modal" }} />
        <Stack.Screen name="separar" options={{ presentation: "modal" }} />
        <Stack.Screen name="compartido" options={{ presentation: "modal" }} />
        <Stack.Screen name="cotizacion" options={{ presentation: "modal" }} />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="cambiar" />
        <Stack.Screen name="repaso" />
        <Stack.Screen name="reinicio" />
        <Stack.Screen name="cuentas" />
        <Stack.Screen name="avisos" />
        <Stack.Screen name="graficos" />
        <Stack.Screen name="saldos" />
        <Stack.Screen name="ahorro" />
        <Stack.Screen name="sugerencias" />
        <Stack.Screen name="login" />
        <Stack.Screen name="conectar" />
        <Stack.Screen name="notificaciones" />
        <Stack.Screen name="cobro" />
        <Stack.Screen name="auth" />
      </Stack>
      <AbrirAviso />
      <Toaster />
    </>
  );
}
