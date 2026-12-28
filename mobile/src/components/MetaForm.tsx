import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Text } from "./Texto";
import type { Goal } from "../../../shared/ahorro";
import { conPuntos, money, parseAmount, shiftMonth } from "../../../shared/format";
import { IDEAS_DE_META, mesEnTexto, mesQueSigue, opcionesDePlan, textoDelPlan, type EstadoMeta, type Hoy } from "../../../shared/metas";
import type { NuevaMeta } from "../lib/savings";
import { radius, useColors } from "../lib/theme";
import { Button, ErrorBox, Field, Monto, MonthPicker, Segmented, T, styles } from "./ui";

// Armar una meta: qué, cuánto y para cuándo. Con eso propone cuánto separar por mes y se acepta el plan.
// inicial: para editar una que ya existe. Si no se toca el costo, lo juntado ni la fecha, se puede seguir con el mismo plan.
// otras: las demás metas en curso, para sumarlas y para poder arrancar cuando termine la última.
export function MetaForm({ hoy, ingreso, inicial, otras = [], onSave, onQuitar, boton = "Aceptar este plan" }: { hoy: Hoy; ingreso: number; inicial?: EstadoMeta; otras?: Goal[]; onSave: (meta: NuevaMeta) => Promise<boolean>; onQuitar?: () => Promise<boolean>; boton?: string }) {
  const goal = inicial?.goal;
  const actual = inicial?.nuevo ?? goal?.plan ?? null;
  const colors = useColors();
  const proximo = shiftMonth(hoy.month, 1);
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? conPuntos(String(Math.round(goal.target))) : "");
  const [saved, setSaved] = useState(goal ? conPuntos(String(Math.round(goal.saved))) : "");
  const [due, setDue] = useState<string | null>(actual && actual.due > hoy.month ? actual.due : null);
  const [elegida, setElegida] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const objetivo = parseAmount(target) || 0;
  const juntado = parseAmount(saved) || 0;
  const opciones = opcionesDePlan({ faltan: objetivo - juntado, hoy, due, ingreso, otras, desde: inicial ? mesQueSigue(inicial, hoy.month) : null, actual: goal && actual && due === actual.due && objetivo === Math.round(goal.target) && juntado === Math.round(goal.saved) ? actual : null });
  const plan = opciones[Math.min(elegida, opciones.length - 1)];
  const cambiarFecha = (value: string | null) => { setDue(value !== null && value < proximo ? proximo : value); setElegida(0); };

  const save = async () => {
    if (!plan && !(goal && objetivo > 0)) return;
    if (!name.trim()) { setError("Contame para qué querés ahorrar."); return; }
    setError("");
    setBusy(true);
    const ok = await onSave({ name: name.trim().slice(0, 80), target: objetivo, saved: juntado, plan: plan ? { due: plan.due, from: plan.from, monthly: plan.monthly } : null });
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Revisá tu conexión: lo que escribiste sigue acá.");
  };
  const quitar = () => Alert.alert("¿Eliminar la meta «" + goal?.name + "»?", "Tus movimientos quedan igual.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Eliminar", style: "destructive", onPress: async () => { setBusy(true); await onQuitar?.(); setBusy(false); } },
  ]);

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 8 }}>
        <Field label="¿Qué querés lograr?" value={name} onChangeText={setName} maxLength={80} placeholder="Ej.: irme de vacaciones" />
        {!name ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {IDEAS_DE_META.map((idea) => (
              <Pressable key={idea} accessibilityRole="button" onPress={() => setName(idea)} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>{idea}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}><Monto titulo="¿Cuánto sale?" value={target} onChange={setTarget} label="Cuánto sale" /></View>
        <View style={{ flex: 1 }}><Monto titulo="Ya tengo" value={saved} onChange={setSaved} label="Cuánto ya tenés juntado" /></View>
      </View>
      {goal && goal.auto > 0 ? <T variant="small" style={{ fontSize: 13, marginTop: -8 }}>{money(goal.auto)} se sumaron solos desde tus movimientos.</T> : null}
      <View style={{ gap: 8 }}>
        <T variant="label">¿Para cuándo?</T>
        <Segmented value={due === null ? "no" : "si"} onChange={(value) => cambiarFecha(value === "si" ? due ?? shiftMonth(hoy.month, 6) : null)} options={[{ value: "no", label: "No sé todavía" }, { value: "si", label: "Tengo fecha" }]} />
        {due !== null ? <MonthPicker month={due} onChange={cambiarFecha} /> : null}
      </View>
      {opciones.length > 0 ? (
        <View style={{ gap: 8 }}>
          <T variant="label">{opciones.length > 1 ? "Elegí tu plan" : "Tu plan"}</T>
          {opciones.map((opcion, index) => {
            const activa = opcion === plan;
            const cuesta = opcion.parte !== null && opcion.parte > 30;
            return (
              <Pressable key={opcion.titulo} accessibilityRole="radio" accessibilityState={{ selected: activa }} onPress={() => setElegida(index)}
                style={[styles.row, { alignItems: "flex-start", padding: 16, borderRadius: radius.field, borderWidth: 1, borderColor: activa ? colors.primary : colors.border, backgroundColor: activa ? colors.primarySoft : colors.surface }]}>
                <View style={{ width: 20, height: 20, marginTop: 1, borderRadius: 10, borderWidth: activa ? 6 : 2, borderColor: activa ? colors.primary : colors.muted }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="small" style={{ fontSize: 13 }}>{opcion.titulo} · llegás en {mesEnTexto(opcion.due)}</T>
                  <T style={{ fontSize: 18, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{money(opcion.monthly)} <Text style={{ fontSize: 14, fontWeight: "600" }}>por mes</Text></T>
                  {opcion.parte !== null ? <T variant="small" style={{ fontSize: 13 }} color={cuesta ? colors.expense : undefined}>{opcion.parte > 100 ? (opcion.total > opcion.monthly ? "Con tus otras metas es más de lo que te entra" : "Es más de lo que te entra por mes") : (opcion.total > opcion.monthly ? "Con tus otras metas son " + money(opcion.total) + ", el " : "Es el ") + Math.max(1, Math.round(opcion.parte)) + " % de lo que te entra" + (cuesta ? ": va a costar" : "")}</T> : null}
                </View>
              </Pressable>
            );
          })}
          {plan ? <T variant="small" style={{ fontSize: 13 }}>Separás {textoDelPlan(plan)}.</T> : null}
        </View>
      ) : null}
      {objetivo > 0 && juntado >= objetivo ? <T>Con lo que ya tenés, llegaste.</T> : null}
      <ErrorBox message={error} />
      {plan || (goal && objetivo > 0) ? <Button label={busy ? "Guardando…" : boton} onPress={save} busy={busy} /> : null}
      {goal && onQuitar ? <Button label="Eliminar la meta" variant="danger" onPress={quitar} disabled={busy} /> : null}
    </View>
  );
}
