import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { Text, TextInput } from "./Texto";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { conPuntos, money, monthLabel, shiftMonth } from "../../../shared/format";
import type { Category } from "../../../shared/categorias";
import { useContador, useViaje } from "../lib/movimiento";
import { radius, useColors, useTinte } from "../lib/theme";
import { Aparece, Crece } from "./Fondo";
import { Icon, type IconName } from "./Icon";
import { ContextoLectura, anotar, nuevaLectura, useVista } from "./Seccion";

// margen: el de los costados.
export function Screen({ children, title, refreshing, onRefresh, footer, edges = ["top"], margen = 16 }: { children: ReactNode; margen?: number; title?: string; refreshing?: boolean; onRefresh?: () => void; footer?: ReactNode; edges?: ("top" | "bottom")[] }) {
  const colors = useColors();
  const [lectura] = useState(nuevaLectura);
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={[styles.screen, { paddingHorizontal: margen }]}
        onLayout={({ nativeEvent }) => anotar(lectura, { alto: nativeEvent.layout.height })}
        onScroll={({ nativeEvent }) => anotar(lectura, { y: nativeEvent.contentOffset.y })}
        scrollEventThrottle={50}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
      >
        <Aparece style={styles.lista}>
          {title ? <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
          <ContextoLectura.Provider value={lectura}>{children}</ContextoLectura.Provider>
        </Aparece>
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

// El título de una pantalla que se abre desde otra, con la flecha para volver.
export function Encabezado({ title, onBack }: { title: string; onBack: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.row, { gap: 4, marginLeft: -8 }]}>
      <IconButton icon="ChevronLeft" label="Volver" onPress={onBack} color={colors.text} />
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: colors.text, flex: 1 }]}>{title}</Text>
    </View>
  );
}

// Una sección que arranca cerrada: a la vista queda solo lo importante y el resto está a un toque.
export function Desplegable({ icon, title, detail, color, children }: { icon: IconName; title: string; detail?: string; color?: string; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ paddingVertical: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={[styles.row, { minHeight: 48 }]}>
        <Icon name={icon} size={20} color={color ?? colors.primaryText} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontWeight: "600" }}>{title}</T>
          {detail ? <T variant="small" style={{ fontSize: 13 }}>{detail}</T> : null}
        </View>
        <Icon name={open ? "ChevronDown" : "ChevronRight"} size={18} color={colors.muted} />
      </Pressable>
      {open ? <View style={{ paddingTop: 4, paddingBottom: 8 }}>{children}</View> : null}
    </Card>
  );
}

// Un renglón que lleva a otra pantalla (o abre algo), para armar listas cortas dentro de una tarjeta.
export function Renglon({ icon, title, detail, color, onPress, first, right }: { icon: IconName; title: string; detail?: string; color?: string; onPress?: () => void; first?: boolean; right?: ReactNode }) {
  const colors = useColors();
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} onPress={onPress}
      style={({ pressed }) => [styles.row, { minHeight: 64, paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={color ?? colors.primaryText} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontWeight: "600" }}>{title}</T>
        {detail ? <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{detail}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="ChevronRight" size={18} color={colors.muted} /> : null)}
    </Pressable>
  );
}

// fondo: para la que va sobre el cuadro principal. Las barras son rectas, con las puntas apenas redondeadas.
export function Barra({ parte, color, fondo, alto = 8 }: { parte: number; color: string; fondo?: string; alto?: number }) {
  const colors = useColors();
  const ancho = Math.max(0, Math.min(100, parte));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(ancho) }} style={{ height: alto, borderRadius: Math.min(4, alto / 2), overflow: "hidden", backgroundColor: fondo ?? colors.surface2 }}>
      <Crece eje="x" style={{ height: "100%", width: `${ancho}%`, borderTopRightRadius: Math.min(4, alto / 2), borderBottomRightRadius: Math.min(4, alto / 2), backgroundColor: color }} />
    </View>
  );
}

// Un monto que llega contando. A los lectores de pantalla les llega directo el valor.
export function Numero({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const colors = useColors();
  const vista = useVista();
  const shown = useContador(vista?.vez === 0 ? 0 : value);
  return <Text accessibilityLabel={money(value)} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ color: colors.text, fontWeight: "700", fontVariant: ["tabular-nums"] }, style]}>{money(shown)}</Text>;
}

// Un porcentaje en anillo.
export function Anillo({ parte, size = 72, children }: { parte: number; size?: number; children?: ReactNode }) {
  const colors = useColors();
  const valor = Math.max(0, Math.min(100, parte));
  const [largo] = useViaje([valor], String(valor), 900);
  const vuelta = 2 * Math.PI * 30;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 72 72" style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-90deg" }] }]}>
        <Circle cx="36" cy="36" r="30" fill="none" stroke={colors.surface2} strokeWidth={8} />
        {largo > 0 ? <Circle cx="36" cy="36" r="30" fill="none" stroke={colors.chartExpense} strokeWidth={8} strokeLinecap="round" strokeDasharray={[(largo / 100) * vuelta, vuelta]} /> : null}
      </Svg>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[{ backgroundColor: colors.tarjeta, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: 16 }, style]}>{children}</View>;
}

export function T({ children, variant = "body", color, style, numberOfLines }: { children: ReactNode; variant?: "title" | "subtitle" | "body" | "small" | "label"; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const colors = useColors();
  const base = variant === "title" ? styles.title : variant === "subtitle" ? styles.subtitle : variant === "small" ? styles.small : variant === "label" ? styles.label : styles.body;
  const tone = color ?? (variant === "small" || variant === "label" ? colors.muted : colors.text);
  return <Text numberOfLines={numberOfLines} style={[base, { color: tone }, style]}>{children}</Text>;
}

export function Button({ label, onPress, variant = "primary", icon, disabled, busy, accessibilityLabel, style }: { label: string; onPress: () => void; variant?: "primary" | "secondary" | "soft" | "ghost" | "danger"; icon?: IconName; disabled?: boolean; busy?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const palette = {
    primary: { bg: colors.accent, fg: colors.accentText, border: colors.accent },
    secondary: { bg: colors.tarjeta, fg: colors.text, border: colors.border },
    soft: { bg: colors.primarySoft, fg: colors.primaryText, border: "transparent" },
    ghost: { bg: "transparent", fg: colors.primaryText, border: "transparent" },
    danger: { bg: colors.expenseSoft, fg: colors.expense, border: "transparent" },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled || busy), busy: Boolean(busy) }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={palette.fg} /> : icon ? <Icon name={icon} size={18} color={palette.fg} /> : null}
      <Text style={[styles.buttonText, { color: palette.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, color, background, size = 40 }: { icon: IconName; onPress: () => void; label: string; color?: string; background?: string; size?: number }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={({ pressed }) => [{ width: Math.max(size, 44), height: Math.max(size, 44), borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: background ?? "transparent", opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={18} color={color ?? colors.muted} />
    </Pressable>
  );
}

// suave: para adentro de una tarjeta.
export function Segmented<V extends string>({ value, options, onChange, suave = false }: { value: V; options: { value: V; label: string }[]; onChange: (value: V) => void; suave?: boolean }) {
  const colors = useColors();
  return (
    <View accessibilityRole="tablist" style={[styles.segmented, { backgroundColor: suave ? colors.surface2 : colors.tarjeta, borderColor: suave ? "transparent" : colors.border }]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(option.value)} style={[styles.segment, active && { backgroundColor: colors.primary }]}>
            <Text style={[styles.segmentText, { color: active ? "#ffffff" : colors.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// detail: debajo del mes, por ejemplo «del 5/10 al 4/11» cuando el mes va de un cobro al siguiente.
export function MonthPicker({ month, onChange, detail }: { month: string; onChange: (month: string) => void; detail?: string }) {
  const colors = useColors();
  return (
    <View style={[styles.monthPicker, { backgroundColor: colors.tarjeta, borderColor: colors.border }]}>
      <IconButton icon="ChevronLeft" label="Mes anterior" onPress={() => onChange(shiftMonth(month, -1))} />
      <View style={{ alignItems: "center" }}>
        <Text style={[styles.subtitle, { color: colors.text }]}>{monthLabel(month)}</Text>
        {detail ? <Text style={[styles.small, { color: colors.muted }]}>{detail}</Text> : null}
      </View>
      <IconButton icon="ChevronRight" label="Mes siguiente" onPress={() => onChange(shiftMonth(month, 1))} />
    </View>
  );
}

// Error con ícono y texto (no solo color) y, si se puede, el botón para volver a intentar ahí mismo.
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const colors = useColors();
  if (!message) return null;
  return (
    <View accessibilityRole="alert" style={[styles.notice, styles.row, { gap: 10, backgroundColor: colors.expenseSoft, paddingVertical: onRetry ? 4 : 12, paddingRight: onRetry ? 4 : 16 }]}>
      <Icon name="CircleAlert" size={18} color={colors.expense} />
      <Text style={{ flex: 1, color: colors.expense, fontSize: 14 }}>{message}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: colors.expense, fontWeight: "700", fontSize: 14 }}>Reintentar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Mientras llegan los datos: nunca se muestra «no hay nada» (ni $ 0) antes de saberlo.
export function Loading({ label }: { label: string }) {
  const colors = useColors();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
      <ActivityIndicator color={colors.primary} />
      <T variant="small" style={{ fontSize: 14 }}>{label}</T>
    </Card>
  );
}

export function Notice({ message, ok = true }: { message: string; ok?: boolean }) {
  const colors = useColors();
  if (!message) return null;
  return <Text accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: ok ? colors.incomeSoft : colors.expenseSoft, color: ok ? colors.income : colors.expense }]}>{message}</Text>;
}

export function CategoryIcon({ category, size = 40 }: { category: Pick<Category, "icon" | "color">; size?: number }) {
  const { fondo, trazo } = useTinte()(category.color);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: fondo, alignItems: "center", justifyContent: "center" }}>
      <Icon name={category.icon} size={Math.round(size * 0.5)} strokeWidth={2.1} color={trazo} />
    </View>
  );
}

// El título de una sección suelta, sobre el fondo; a la derecha, un dato o un enlace.
export function TituloSeccion({ title, children }: { title: string; children?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.row, { justifyContent: "space-between", minHeight: 28 }]}>
      <Text accessibilityRole="header" numberOfLines={2} style={{ flexShrink: 1, fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2, color: colors.text }}>{title}</Text>
      {children}
    </View>
  );
}

// El título de una tarjeta con el enlace a la pantalla que tiene todo.
export function TituloConEnlace({ title, enlace, onPress }: { title: string; enlace: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.row, { justifyContent: "space-between", marginTop: -8 }]}>
      <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{title}</Text>
      <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 2, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>{enlace}</Text><Icon name="ChevronRight" size={16} color={colors.primaryText} />
      </Pressable>
    </View>
  );
}

// La categoría en palabras, con su color de fondo.
export function Etiqueta({ category }: { category: Pick<Category, "name" | "color"> }) {
  const { fondo, trazo } = useTinte()(category.color);
  return <View style={{ maxWidth: 112, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: fondo }}><Text numberOfLines={1} style={{ fontSize: 11, fontWeight: "600", color: trazo }}>{category.name}</Text></View>;
}

export function Field(props: TextInputProps & { label?: string }) {
  const colors = useColors();
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? <T variant="label">{label}</T> : null}
      <TextInput placeholderTextColor={colors.muted} {...rest} style={[styles.field, { backgroundColor: colors.surface2, borderColor: colors.border, color: colors.text }, style]} />
    </View>
  );
}

// Un monto en pesos: pone los puntos mientras se escribe.
export function Monto({ value, onChange, label, titulo, autoFocus }: { value: string; onChange: (value: string) => void; label: string; titulo?: string; autoFocus?: boolean }) {
  return <Field label={titulo} autoFocus={autoFocus} value={value} onChangeText={(text) => onChange(conPuntos(text))} keyboardType="number-pad" placeholder="$ 0" accessibilityLabel={label} style={{ fontSize: 18, fontWeight: "600" }} />;
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 120, gap: 12 },
  lista: { gap: 12 },
  title: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4 },
  subtitle: { fontSize: 16, fontWeight: "600" },
  body: { fontSize: 15 },
  small: { fontSize: 12 },
  label: { fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  button: { minHeight: 48, borderRadius: radius.field, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1 },
  buttonText: { fontSize: 15, fontWeight: "600" },
  segmented: { flexDirection: "row", borderRadius: radius.field, borderWidth: 1, padding: 3 },
  segment: { flex: 1, minWidth: 48, minHeight: 40, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  segmentText: { fontSize: 14, fontWeight: "600" },
  monthPicker: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: radius.field, borderWidth: 1, padding: 3 },
  notice: { borderRadius: radius.field, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, overflow: "hidden" },
  field: { minHeight: 48, borderRadius: radius.field, borderWidth: 1, paddingHorizontal: 16, fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
