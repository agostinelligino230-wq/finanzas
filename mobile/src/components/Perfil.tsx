import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { inicial } from "../../../shared/perfil";
import { useAuth } from "../lib/auth";
import { usePerfil } from "../lib/perfil";
import { useColors } from "../lib/theme";
import { useIdSvg } from "./Fondo";
import { T, styles } from "./ui";

// Tu foto; sin foto (o si no carga), tu inicial sobre los colores de la app.
export function Avatar({ foto, texto, size = 40 }: { foto: string | null; texto: string; size?: number }) {
  const colors = useColors();
  const id = useIdSvg();
  const [rota, setRota] = useState<string | null>(null);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.border, backgroundColor: "#3f64b0" }}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#14805f" /><Stop offset="1" stopColor="#6a48e0" /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Text allowFontScaling={false} style={{ color: "#ffffff", fontWeight: "700", fontSize: Math.round(size * 0.42) }}>{inicial(texto)}</Text>
      {foto && foto !== rota ? <Image source={{ uri: foto }} onError={() => setRota(foto)} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}

// El encabezado de las pestañas: el título (en Inicio, el saludo) y tu foto arriba a la derecha.
export function Cabecera({ title, saludo = false }: { title: string; saludo?: boolean }) {
  const colors = useColors();
  const user = useAuth().session!.user;
  const perfil = usePerfil(user);
  return (
    <View style={[styles.row, { minHeight: 48 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: colors.text }]}>{saludo ? (perfil.saludo ? "Hola, " + perfil.saludo : "Hola") : title}</Text>
        {saludo ? <T variant="small" style={{ fontSize: 13 }}>{title}</T> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Tu perfil" hitSlop={4} onPress={() => router.push("/perfil")} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <Avatar foto={perfil.foto} texto={perfil.nombre || user.email || ""} size={44} />
      </Pressable>
    </View>
  );
}
