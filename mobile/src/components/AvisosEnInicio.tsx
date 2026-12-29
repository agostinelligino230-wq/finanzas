import "expo-sqlite/localStorage/install";
import { useState } from "react";
import { View } from "react-native";
import { PRENDER_AVISOS } from "../../../shared/avisos-ejemplos";
import { activarAvisos, avisosDisponibles, useAvisos } from "../lib/avisos";
import { useColors } from "../lib/theme";
import { toast } from "./Toast";
import { Button, IconButton, T, styles } from "./ui";

const CLAVE = "finanzas-avisos-inicio";
const cerrada = () => { try { return localStorage.getItem(CLAVE) === "cerrada"; } catch { return false; } };

// Inicio ofrece prender las notificaciones de este celular hasta que se prenden o se cierra.
export function AvisosEnInicio() {
  const colors = useColors();
  const { activos, refresh } = useAvisos();
  const [oculta, setOculta] = useState(cerrada);
  const [busy, setBusy] = useState(false);
  if (!avisosDisponibles || oculta || activos !== false) return null;
  const prender = async () => {
    setBusy(true);
    const problema = await activarAvisos();
    await refresh();
    setBusy(false);
    toast(problema ?? "Listo. Te avisamos en este celular.", { ok: !problema });
  };
  const cerrar = () => { try { localStorage.setItem(CLAVE, "cerrada"); } catch { /* dura hasta cerrar la app */ } setOculta(true); };
  return (
    <View style={[styles.row, { gap: 12, marginTop: 12, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <T style={{ fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2 }}>{PRENDER_AVISOS.titulo}</T>
        <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{PRENDER_AVISOS.detalle}</T>
      </View>
      <View style={[styles.row, { gap: 0, marginRight: -12 }]}>
        <Button variant="secondary" label="Prender" busy={busy} onPress={() => { void prender(); }} style={{ minHeight: 44, backgroundColor: "transparent", borderColor: colors.muted }} />
        <IconButton icon="X" label="Cerrar" onPress={cerrar} />
      </View>
    </View>
  );
}
