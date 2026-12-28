import { View } from "react-native";
import { Text } from "./Texto";
import { money } from "../../../shared/format";
import type { Analisis } from "../lib/asistente";
import { useColors } from "../lib/theme";
import { Barra, Numero } from "./ui";

// Cuánto hay que ahorrar este mes en total. Va sobre el cuadro principal, en Pris y en Metas.
export function AhorroDelMes({ analisis: { ahorrado, faltaAhorrar, conPlan } }: { analisis: Analisis }) {
  const colors = useColors();
  const falta = faltaAhorrar > 0;
  return (
    <View style={{ gap: 8 }}>
      <View>
        <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 14 }}>{falta ? (conPlan ? "Este mes tenés que ahorrar" : "Este mes te conviene ahorrar") : "Este mes ya ahorraste"}</Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Numero value={falta ? faltaAhorrar : ahorrado} style={{ color: colors.heroText, fontSize: 30, letterSpacing: -0.6, flexShrink: 1 }} />
          {falta && ahorrado > 0 ? <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 16 }}>más</Text> : null}
        </View>
      </View>
      {falta ? (
        <>
          <Barra alto={10} fondo="rgba(255,255,255,0.15)" parte={(ahorrado / (ahorrado + faltaAhorrar)) * 100} color="#4be0ab" />
          <Text style={{ color: colors.heroText, opacity: 0.9, fontSize: 14, fontVariant: ["tabular-nums"] }}>Separaste {money(ahorrado)} de {money(ahorrado + faltaAhorrar)}</Text>
        </>
      ) : null}
    </View>
  );
}
