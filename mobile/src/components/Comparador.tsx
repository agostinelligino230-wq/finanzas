import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { money } from "../../../shared/format";
import { CREDITO_REFERENCIA, explicacion, laMejor, laQueUsa, type OpcionDeCambio } from "../../../shared/cambio";
import { cambioEnPesos, monedaDe, MONEDAS, montoEn, type Currency, type Extranjera } from "../../../shared/monedas";
import { useCambios } from "../lib/cambio";
import { radius, useColors } from "../lib/theme";
import { ProviderIcon } from "./ProviderIcon";
import { Text } from "./Texto";
import { toast } from "./Toast";
import { Button, Loading, T, styles } from "./ui";

const A_LA_VISTA = 5;
const abrir = (url: string) => Linking.openURL(url).catch(() => toast("No se pudo abrir el enlace."));

// En qué moneda. Se desliza para el costado: primero las que más se usan.
export function SelectorDeMoneda<V extends Currency>({ value, onChange, conPesos = false }: { value: V; onChange: (value: V) => void; conPesos?: boolean }) {
  const colors = useColors();
  const opciones = [...(conPesos ? [{ id: "ARS" as Currency, nombre: "Pesos", simbolo: "$" }] : []), ...MONEDAS];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} accessibilityLabel="Moneda">
      {opciones.map(({ id, nombre, simbolo }) => {
        const active = id === value;
        return (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: active }} accessibilityLabel={nombre} onPress={() => onChange(id as V)}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : "transparent", opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontSize: 14, color: colors.muted }}>{simbolo}</Text><Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{nombre}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function CreditoReferencia() {
  const colors = useColors();
  return <Text accessibilityRole="link" onPress={() => abrir(CREDITO_REFERENCIA.url)} style={{ fontSize: 14, lineHeight: 20, color: colors.muted, textDecorationLine: "underline" }}>{CREDITO_REFERENCIA.texto}</Text>;
}

// Qué billetera, banco o plataforma da más pesos por esa moneda, de mayor a menor (shared/cambio.ts). Igual que en la web.
// monto en 0: se muestra cuánto dan por cada unidad. usa: las que ya usa la persona. onElegir: para tomar ese cambio al cargar un ingreso.
export function Comparador({ moneda, monto, usa, onElegir }: { moneda: Extranjera; monto: number; usa: string[]; onElegir?: (opcion: OpcionDeCambio) => void }) {
  const colors = useColors();
  const { cambios, listo, reintentar } = useCambios(moneda);
  const [todas, setTodas] = useState(false);
  const { plural, una } = monedaDe(moneda)!;
  const chico = { fontSize: 14, lineHeight: 20 };
  if (!listo) return <Loading label="Buscando las cotizaciones…" />;
  if (!cambios) return <View style={{ alignItems: "center", paddingVertical: 12 }}><T color={colors.muted}>No pude traer las cotizaciones.</T><Button variant="ghost" label="Probar de nuevo" onPress={reintentar} /></View>;

  const { opciones, referencia, via } = cambios;
  const mejor = laMejor(opciones);
  const suya = laQueUsa(opciones, usa);
  const recibe = (cambio: number) => (monto > 0 ? money(Math.round(monto * cambio)) : cambioEnPesos(cambio));
  const demas = mejor && suya ? Math.round(monto * (mejor.cambio - suya.cambio)) : 0;
  const resto = opciones.filter((item) => item !== mejor);
  const fila = (item: OpcionDeCambio, primera: boolean) => {
    const detalle = [item === suya ? "La usás" : "", item.condicion ?? "", item.abierto ? "" : "Ahora cerrado", item.horario ?? ""].filter(Boolean).join(" · ");
    const tocar = onElegir ? () => onElegir(item) : item.url ? () => abrir(item.url!) : undefined;
    return (
      <Pressable key={item.id} disabled={!tocar} onPress={tocar} accessibilityRole={onElegir ? "button" : item.url ? "link" : "text"} accessibilityLabel={item.nombre + ", " + recibe(item.cambio) + (detalle ? ", " + detalle : "")}
        style={({ pressed }) => [styles.row, { minHeight: 64, paddingVertical: 8, borderTopWidth: primera ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
        <ProviderIcon name={item.nombre} color="#6B7280" provider={item.provider} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T numberOfLines={1} style={{ fontSize: 16, fontWeight: "500" }}>{item.nombre}</T>
          {detalle ? <T style={{ fontSize: 14, lineHeight: 18 }} color={colors.muted}>{detalle}</T> : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{recibe(item.cambio)}</T>
          {monto > 0 ? <T style={[chico, { fontVariant: ["tabular-nums"] }]} color={colors.muted}>a {cambioEnPesos(item.cambio)}</T> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View>
      {mejor ? (
        <View style={{ borderRadius: 16, backgroundColor: colors.incomeSoft, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }}>
          <Text accessibilityRole="header" style={{ fontSize: 14, fontWeight: "600", color: colors.income }}>{mejor === suya ? "La que más te paga es una que ya usás" : via === "directo" ? "La que más te paga ahora" : "La que más te pagaría ahora"}</Text>
          {fila(mejor, true)}
          {suya && suya !== mejor && demas > 0 ? <T style={[chico, { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 10 }]}>Son <Text style={{ fontWeight: "600", color: colors.text }}>{money(demas)}</Text> más que con {suya.nombre}, que ya usás.</T> : null}
        </View>
      ) : <T color={colors.muted}>Ninguna publica a cuánto toma {plural} ahora.{referencia !== null ? " De referencia, " + una + " = " + cambioEnPesos(referencia) + "." : ""}</T>}
      <View style={{ marginTop: 8 }}>{(todas ? resto : resto.slice(0, A_LA_VISTA)).map((item, index) => fila(item, index === 0))}</View>
      {resto.length > A_LA_VISTA ? <Button variant="ghost" label={todas ? "Ver menos" : "Ver todas (" + opciones.length + ")"} onPress={() => setTodas(!todas)} /> : null}
      <T style={[chico, { marginTop: 12 }]} color={colors.muted}>{explicacion(cambios, plural)} {onElegir ? "Tocá una para usar ese cambio." : "Antes de cambiar" + (monto > 0 ? " " + montoEn(monto, moneda) : "") + ", mirá el monto final en la plataforma."}{via !== "directo" ? <> <CreditoReferencia />.</> : null}</T>
    </View>
  );
}
