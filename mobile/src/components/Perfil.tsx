import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Texto";
import { router } from "expo-router";
import { inicial } from "../../../shared/perfil";
import { useAuth } from "../lib/auth";
import { usePerfil } from "../lib/perfil";
import { useColors } from "../lib/theme";
import { BotonMenu } from "./Menu";
import { styles } from "./ui";

// Tu foto; sin foto (o si no carga), tu inicial.
export function Avatar({ foto, texto, size = 40 }: { foto: string | null; texto: string; size?: number }) {
  const colors = useColors();
  const [rota, setRota] = useState<string | null>(null);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}>
      <Text allowFontScaling={false} style={{ color: colors.text, fontWeight: "600", fontSize: Math.round(size * 0.42) }}>{inicial(texto)}</Text>
      {foto && foto !== rota ? <Image source={{ uri: foto }} onError={() => setRota(foto)} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}

// El encabezado de las pestañas: el menú, el título (en Inicio, el saludo) y tu foto arriba a la derecha.
export function Cabecera({ title, saludo = false }: { title: string; saludo?: boolean }) {
  const colors = useColors();
  const user = useAuth().session!.user;
  const perfil = usePerfil(user);
  return (
    <View style={[styles.row, { minHeight: 48, gap: 4 }]}>
      <BotonMenu />
      <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2, color: colors.text }}>{saludo ? (perfil.saludo ? "Hola, " + perfil.saludo : "Hola") : title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Tu perfil" hitSlop={4} onPress={() => router.push("/perfil")} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "flex-end", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
        <Avatar foto={perfil.foto} texto={perfil.nombre || user.email || ""} size={36} />
      </Pressable>
    </View>
  );
}
