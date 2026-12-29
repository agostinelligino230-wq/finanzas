import { useEffect, useState } from "react";
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, View, useAnimatedValue, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { quieto, suave } from "../lib/movimiento";
import { useColors } from "../lib/theme";
import { Icon } from "./Icon";
import { Text } from "./Texto";
import { IconButton, T, styles } from "./ui";

// Lo que no está en la barra de abajo. El orden es el mismo que en la web.
const SECCIONES: { href: Href; icon: string; title: string }[] = [
  { href: "/saldos", icon: "Wallet", title: "Saldos y ahorro" },
  { href: "/cambiar", icon: "ArrowLeftRight", title: "Dónde conviene cambiar" },
  { href: "/ahorro", icon: "Target", title: "Metas" },
  { href: "/graficos", icon: "ChartColumn", title: "Gráficos" },
  { href: "/sugerencias", icon: "Percent", title: "Guía de presupuesto" },
  { href: "/cuentas", icon: "Landmark", title: "Conectar cuentas" },
  { href: "/avisos", icon: "Bell", title: "Notificaciones" },
];

// El botón de arriba a la izquierda y el menú que abre.
export function BotonMenu() {
  const colors = useColors();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <View style={{ marginLeft: -12 }}><IconButton icon="Menu" size={44} label="Abrir menú: Metas, Gráficos, Conectar cuentas y más" color={colors.text} onPress={() => setAbierto(true)} /></View>
      <Modal visible={abierto} transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={() => setAbierto(false)}>
        {abierto ? <Panel cerrar={() => setAbierto(false)} /> : null}
      </Modal>
    </>
  );
}

function Panel({ cerrar }: { cerrar: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancho = Math.min(304, width - 56);
  const parte = useAnimatedValue(quieto() ? 1 : 0);
  const mover = (toValue: number, duration: number, despues?: () => void) => {
    if (quieto()) { parte.setValue(toValue); despues?.(); return; }
    Animated.timing(parte, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => despues?.());
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { mover(1, 260); }, []);
  const salir = () => mover(0, 180, cerrar);
  const ir = (href: Href) => { cerrar(); router.push(href); };
  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(5,9,10,0.6)", opacity: parte }]}><Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú" onPress={salir} style={{ flex: 1 }} /></Animated.View>
      <Animated.View accessibilityViewIsModal style={{ width: ancho, height: "100%", paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: 16, borderRightWidth: 1, borderRightColor: colors.border, backgroundColor: colors.surface, ...(suave() ? { opacity: parte } : { transform: [{ translateX: parte.interpolate({ inputRange: [0, 1], outputRange: [-ancho, 0] }) }] }) }}>
        <View style={[styles.row, { marginBottom: 16 }]}>
          <Image source={require("../../assets/icon.png")} style={{ width: 40, height: 40, borderRadius: 10 }} accessibilityIgnoresInvertColors />
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 22, fontWeight: "600", letterSpacing: -0.2, color: colors.text }}>Prismy</Text>
            <T variant="small" style={{ fontSize: 13 }}>tu mes, más claro</T>
          </View>
          <IconButton icon="X" label="Cerrar menú" onPress={salir} />
        </View>
        {SECCIONES.map(({ href, icon, title }) => (
          <Pressable key={title} accessibilityRole="button" onPress={() => ir(href)} style={({ pressed }) => [styles.row, { minHeight: 52, gap: 14, paddingHorizontal: 8, borderRadius: 12, backgroundColor: pressed ? colors.surface2 : "transparent" }]}>
            <Icon name={icon} size={21} color={colors.muted} />
            <Text style={{ flex: 1, fontSize: 16, fontWeight: "500", color: colors.text }}>{title}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}
