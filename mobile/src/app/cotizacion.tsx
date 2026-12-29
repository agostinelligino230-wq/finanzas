import { useMemo, useState } from "react";
import { View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { corregirCambio, ingresosEnOtraMoneda, type EnOtraMoneda } from "../../../shared/cambio";
import { inCycle } from "../../../shared/cobro";
import { diaCorto, money, parseAmount } from "../../../shared/format";
import { cambioEnPesos, cambioParaEditar, monedaDe, montoEn } from "../../../shared/monedas";
import type { Movement } from "../../../shared/movimientos";
import type { CambioDeMovimiento } from "../../../shared/preguntas";
import { useAuth } from "../lib/auth";
import { useCambioSugerido } from "../lib/cambio";
import { useMiCobro } from "../lib/cobro";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { CreditoReferencia } from "../components/Comparador";
import { SheetPending, SheetScreen } from "../components/fixedUi";
import { Text } from "../components/Texto";
import { Button, Field, T, styles } from "../components/ui";

export default function CotizacionScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Cotizacion userId={session.user.id} />;
}

type Corregido = (cambios: CambioDeMovimiento[]) => Promise<boolean>;

// A cuánto se tomó cada ingreso en otra moneda: el de id, o todos los del mes. Si te lo cambiaron a otro valor, se corrige acá y el total queda exacto.
function Cotizacion({ userId }: { userId: string }) {
  const { id, mes } = useLocalSearchParams<{ id?: string; mes?: string }>();
  const { movements, loaded, responder } = useMovements(userId);
  const cobro = useMiCobro(userId);
  const grupos = useMemo(() => ingresosEnOtraMoneda(movements.filter((item) => (id ? item.id === id : mes ? inCycle(item.date, mes, cobro) : false))), [movements, id, mes, cobro]);
  if (grupos.length === 0) return <SheetPending title="A cuánto se tomó" loaded={loaded} missing="Acá no hay ingresos en otra moneda." />;
  return <SheetScreen title="A cuánto se tomó"><View style={{ gap: 28 }}>{grupos.map((grupo) => <Grupo key={grupo.moneda} grupo={grupo} onCorregir={responder} />)}</View></SheetScreen>;
}

function Grupo({ grupo, onCorregir }: { grupo: EnOtraMoneda; onCorregir: Corregido }) {
  const colors = useColors();
  const { moneda, original, pesos, items } = grupo;
  const { una } = monedaDe(moneda)!;
  const { cambio } = useCambioSugerido(moneda);
  const [editando, setEditando] = useState<string | null>(null);
  const chico = { fontSize: 14, lineHeight: 20 };
  return (
    <View>
      <Text style={{ fontSize: 24, lineHeight: 32, fontWeight: "600", letterSpacing: -0.5, color: colors.text, fontVariant: ["tabular-nums"] }}>{montoEn(original, moneda)} <Text style={{ color: colors.muted }}>≈</Text> {money(pesos)}</Text>
      {cambio ? <T style={[chico, { marginTop: 4 }]} color={colors.muted}>Hoy {una} = {cambioEnPesos(cambio.compra)}, {cambio.referencia ? <CreditoReferencia /> : cambio.fuente}. Con ese cambio serían {money(Math.round(original * cambio.compra))}.</T> : null}
      <View style={{ marginTop: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {items.map((item) => (
          <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 10 }}>
            <View style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontSize: 16, fontWeight: "500" }}>{item.description || "Ingreso"}</T>
                <T style={chico} color={colors.muted}>{diaCorto(item.date)} · {montoEn(item.original ?? 0, moneda)} a <Text style={{ fontWeight: "600", color: colors.text }}>{cambioEnPesos(item.rate ?? 0)}</Text></T>
              </View>
              {editando === item.id ? null : <Button variant="soft" label="Corregir" accessibilityLabel={"Corregir a cuánto se tomó " + (item.description || "este ingreso")} onPress={() => setEditando(item.id)} style={{ minHeight: 44, paddingHorizontal: 12 }} />}
            </View>
            {editando === item.id ? <Corregir item={item} una={una} onGuardar={async (rate) => { const ok = await onCorregir([corregirCambio(item, rate)]); if (ok) setEditando(null); return ok; }} onCancelar={() => setEditando(null)} /> : null}
          </View>
        ))}
      </View>
      <Button variant="soft" label="Ver dónde conviene cambiar" onPress={() => { router.back(); router.push({ pathname: "/cambiar", params: { moneda, monto: String(original) } }); }} style={{ marginTop: 16 }} />
    </View>
  );
}

function Corregir({ item, una, onGuardar, onCancelar }: { item: Movement; una: string; onGuardar: (rate: number) => Promise<boolean>; onCancelar: () => void }) {
  const colors = useColors();
  const [texto, setTexto] = useState(cambioParaEditar(item.rate ?? 0));
  const [busy, setBusy] = useState(false);
  const rate = parseAmount(texto);
  // Si no se pudo guardar, el motivo ya sale arriba de la pantalla.
  const guardar = async () => { setBusy(true); if (!(await onGuardar(rate))) setBusy(false); };
  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <Field autoFocus label={una + " ="} accessibilityLabel="A cuántos pesos" value={texto} onChangeText={(text) => setTexto(text.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" placeholder="$ 0" style={{ fontSize: 18, fontWeight: "600" }} />
      {rate > 0 ? <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>Este ingreso queda en <Text style={{ fontWeight: "600", color: colors.text }}>{money(Math.round((item.original ?? 0) * rate))}</Text>.</T> : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button variant="secondary" label="Cancelar" onPress={onCancelar} style={{ flex: 1 }} />
        <Button label="Guardar" disabled={!(rate > 0)} busy={busy} onPress={guardar} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
