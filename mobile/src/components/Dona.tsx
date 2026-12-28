import { useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Texto";
import Svg, { Circle } from "react-native-svg";
import { MAX_ARCOS, arcos } from "../../../shared/anillo";
import { findCategory, type Category } from "../../../shared/categorias";
import { money, monthLabel, shortMonth } from "../../../shared/format";
import { useViaje } from "../lib/movimiento";
import { useColors, useTinte } from "../lib/theme";
import { Icon } from "./Icon";
import { Card, CategoryIcon, Numero, T, styles } from "./ui";

const R = 84;
const GROSOR = 20;
const VUELTA = 2 * Math.PI * R;
const LADO = 228;
const OTRAS = { id: "_otras", color: "#607D8B" };

export type Reparto = { month: string; gastos: Map<string, number> };

// En qué se fue la plata: un anillo con las puntas redondas. Al cambiar de mes (flechas o deslizando) cada categoría se estira o se achica.
// Tocando una categoría de la lista se destaca y el centro muestra lo suyo.
export function Dona({ meses, month, onMonth, categories }: { meses: Reparto[]; month: string; onMonth: (month: string) => void; categories: Category[] }) {
  const colors = useColors();
  const tinte = useTinte();
  const [elegida, setElegida] = useState<string | null>(null);
  const indice = Math.max(0, meses.findIndex((item) => item.month === month));
  const gastos = meses[indice].gastos;
  const filas = useMemo(() => [...gastos.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ category: findCategory(categories, "gasto", id), value })), [gastos, categories]);
  const total = filas.reduce((sum, row) => sum + row.value, 0);
  // Las más grandes tienen su arco; el resto va junto. El orden es el mismo todos los meses, para que nada salte de lugar.
  const conArco = useMemo(() => new Set(filas.slice(0, filas.length > MAX_ARCOS + 1 ? MAX_ARCOS : filas.length).map((row) => row.category.id)), [filas]);
  const todas = useMemo(() => [...new Set(meses.flatMap((item) => [...item.gastos.keys()]))].sort(), [meses]);
  const segmentos = arcos([...todas.map((id) => ({ id, value: conArco.has(id) ? gastos.get(id) ?? 0 : 0 })), { id: OTRAS.id, value: filas.filter((row) => !conArco.has(row.category.id)).reduce((sum, row) => sum + row.value, 0) }], VUELTA, GROSOR);
  const viaje = useViaje(segmentos.flatMap((arco) => [arco.largo, arco.desde]), segmentos.map((arco) => arco.id + Math.round(arco.largo) + "-" + Math.round(arco.desde)).join());
  const arcoDe = (id: string) => (conArco.has(id) ? id : OTRAS.id);
  const activa = filas.find((row) => row.category.id === elegida) ?? null;

  const mover = (paso: number) => { const next = meses[indice + paso]; if (next) { setElegida(null); onMonth(next.month); } };
  const alSoltar = useRef(mover);
  alSoltar.current = mover;
  // Deslizar de costado cambia de mes; para arriba o para abajo se sigue moviendo la pantalla.
  const gesto = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, { dx }) => { if (Math.abs(dx) > 40) alSoltar.current(dx < 0 ? 1 : -1); },
  }), []);
  const flecha = (icon: string, label: string, paso: number) => {
    const disabled = !meses[indice + paso];
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => mover(paso)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}><Icon name={icon} size={20} color={colors.muted} /></Pressable>;
  };
  const vecino = (paso: number) => <Text importantForAccessibility="no" style={{ width: 40, textAlign: paso < 0 ? "right" : "left", fontSize: 14, color: colors.muted, opacity: 0.7 }}>{meses[indice + paso] ? shortMonth(meses[indice + paso].month) : ""}</Text>;

  return (
    <Card>
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>En qué se fue</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
        {flecha("ChevronLeft", "Mes anterior", -1)}
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12 }}>
          {vecino(-1)}
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{monthLabel(meses[indice].month).replace(" de ", " ")}</Text>
          {vecino(1)}
        </View>
        {flecha("ChevronRight", "Mes siguiente", 1)}
      </View>

      <View {...gesto.panHandlers} accessible accessibilityRole="image" accessibilityLabel={"Gastos por categoría en " + monthLabel(meses[indice].month).toLowerCase() + ". Total " + money(total)} style={{ width: LADO, height: LADO, alignSelf: "center", marginTop: 8 }}>
        <Svg width={LADO} height={LADO} viewBox="0 0 210 210" style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle cx="105" cy="105" r={R} fill="none" stroke={colors.surface2} strokeWidth={GROSOR} />
          {segmentos.map((arco, index) => {
            const largo = viaje[index * 2] ?? arco.largo;
            const desde = viaje[index * 2 + 1] ?? arco.desde;
            // El que se va se achica hasta un punto antes de irse.
            if (!arco.visible && largo < 0.5) return null;
            const color = arco.id === OTRAS.id ? OTRAS.color : findCategory(categories, "gasto", arco.id).color;
            return <Circle key={arco.id} cx="105" cy="105" r={R} fill="none" stroke={tinte(color).arco} strokeWidth={GROSOR} strokeLinecap="round" strokeDasharray={[Math.max(0.01, largo), VUELTA]} strokeDashoffset={-desde} opacity={elegida && arcoDe(elegida) !== arco.id ? 0.25 : 1} />;
          })}
        </Svg>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingHorizontal: 50 }]}>
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.muted }}>{activa ? activa.category.name : "Total"}</Text>
          <Numero value={activa ? activa.value : total} style={{ fontSize: 22, letterSpacing: -0.4 }} />
          {activa ? <Text style={{ fontSize: 12, color: colors.muted }}>{Math.round((activa.value / total) * 100)} %</Text> : null}
        </View>
      </View>

      {filas.length === 0 ? <T variant="small" style={{ marginTop: 12, textAlign: "center", fontSize: 14 }}>No hay gastos cargados ese mes.</T> : (
        <View style={{ marginTop: 14 }}>
          {filas.map((row) => {
            const active = elegida === row.category.id;
            return (
              <Pressable key={row.category.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setElegida(active ? null : row.category.id)}
                style={[styles.row, { minHeight: 54, paddingHorizontal: 8, borderRadius: 12, backgroundColor: active ? colors.surface2 : "transparent" }]}>
                <CategoryIcon category={row.category} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T numberOfLines={1} style={{ fontWeight: "600" }}>{row.category.name}</T>
                  <T variant="small" style={{ fontVariant: ["tabular-nums"] }}>{Math.round((row.value / total) * 100)} %</T>
                </View>
                <T style={{ fontWeight: "700", fontVariant: ["tabular-nums"] }}>{money(row.value)}</T>
              </Pressable>
            );
          })}
        </View>
      )}
    </Card>
  );
}
