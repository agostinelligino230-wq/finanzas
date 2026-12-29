import { useMemo, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { daysAgoISO, parseAmount } from "../../../shared/format";
import { aExtranjera, monedaDe, type Extranjera } from "../../../shared/monedas";
import { cuentasParaSeparar, montoParaEditar } from "../../../shared/saldos";
import { useAuth } from "../lib/auth";
import { useMiCobro } from "../lib/cobro";
import { useCuentas } from "../lib/cuentas";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { Comparador, SelectorDeMoneda } from "../components/Comparador";
import { Encabezado, Field, Screen, T } from "../components/ui";

export default function CambiarScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Cambiar userId={session.user.id} />;
}

// Cobraste en otra moneda: dónde te dan más pesos. Se puede llegar con la moneda y el monto puestos.
function Cambiar({ userId }: { userId: string }) {
  const colors = useColors();
  const datos = useLocalSearchParams<{ moneda?: string; monto?: string }>();
  const { all } = useMovements(userId);
  const { cuentas } = useCuentas(userId, all, useMiCobro(userId));
  const [moneda, setMoneda] = useState<Extranjera>(aExtranjera(datos.moneda));
  const [monto, setMonto] = useState(() => montoParaEditar(Number(datos.monto) || 0));
  const usa = useMemo(() => cuentasParaSeparar(all, cuentas, daysAgoISO(60)), [all, cuentas]);
  const { simbolo, plural } = monedaDe(moneda)!;
  return (
    <Screen edges={["top", "bottom"]}>
      <Encabezado title="Dónde conviene cambiar" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <T style={{ fontSize: 16, lineHeight: 24 }} color={colors.muted}>Poné cuánto cobraste y te digo en qué billetera, banco o plataforma te dan más pesos.</T>
      <SelectorDeMoneda value={moneda} onChange={setMoneda} />
      <Field value={monto} onChangeText={(text) => setMonto(text.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" placeholder={simbolo + " 0"} accessibilityLabel={"Cuánto cobraste, en " + plural} style={{ fontSize: 20, fontWeight: "600" }} />
      <Comparador key={moneda} moneda={moneda} monto={parseAmount(monto) || 0} usa={usa} />
    </Screen>
  );
}
