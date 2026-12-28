import { useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { Text } from "../../components/Texto";
import { router } from "expo-router";
import { conPuntos, money, parseAmount } from "../../../../shared/format";
import type { EstadoMeta } from "../../../../shared/metas";
import { MAX_PREGUNTA, cortoDia, pasosParaLlegar, preguntar, preguntasPara, useAsistente, useCharla, type Alerta, type Analisis, type Mensaje, type Tono } from "../../lib/asistente";
import { useAuth } from "../../lib/auth";
import { activarAvisos, avisosDisponibles, useAvisos } from "../../lib/avisos";
import { destinoDe } from "../../lib/destinos";
import { radius, useColors } from "../../lib/theme";
import { AhorroDelMes } from "../../components/AhorroDelMes";
import { metaEnCurso } from "../../components/AsistenteEnInicio";
import { Cara, GESTO } from "../../components/Cara";
import { Hero } from "../../components/Fondo";
import { Icon } from "../../components/Icon";
import { Cabecera } from "../../components/Perfil";
import { toast } from "../../components/Toast";
import { Barra, Button, Card, CategoryIcon, Desplegable, ErrorBox, Field, IconButton, Loading, Monto, Numero, Renglon, Screen, T, styles } from "../../components/ui";

const TONO: Record<Tono, string> = { mal: "CircleAlert", ojo: "CircleAlert", info: "Info", bien: "Check" };
const A_LA_VISTA = 2; // Cuántos avisos se ven sin tocar «Ver todos».

export default function AssistantScreen() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const colors = useColors();
  const { analisis, loaded, error, refreshing, reload, ia, setIa, ingreso, guardarIngreso, avisos, setAvisos } = useAsistente(userId);
  const celular = useAvisos();
  const [todos, setTodos] = useState(false);
  const [editando, setEditando] = useState(false);
  const [guia, setGuia] = useState(false);
  // «Te pasaste del límite» ya lo dice el título: no se repite abajo.
  const alertas = analisis.alertas.filter((alerta) => alerta.clave !== "limite");
  const conLimite = analisis.categorias.filter((entry) => entry.limite !== null);
  const meta = metaEnCurso(analisis);

  // Para que lleguen hacen falta las dos cosas: el permiso de este celular y que el asistente avise.
  const cambiarAvisos = async (on: boolean) => {
    if (on && !celular.activos) {
      const problema = await activarAvisos();
      await celular.refresh();
      if (problema) { toast(problema); return; }
    }
    await setAvisos(on);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Cabecera title="Pris" />
      <ErrorBox message={error} onRetry={reload} />
      {!loaded ? (error ? null : <Loading label="Mirando tus movimientos…" />) : (
        <>
          <Resumen analisis={analisis} onIngreso={() => setEditando(true)} />
          {editando && analisis.limite === null ? <Card style={{ paddingVertical: 4 }}><EditarIngreso actual={ingreso} onSave={guardarIngreso} onClose={() => setEditando(false)} /></Card> : null}

          {alertas.length > 0 ? (
            <Card style={{ paddingVertical: 4 }}>
              {(todos ? alertas : alertas.slice(0, A_LA_VISTA)).map((alerta, index) => <AlertRow key={alerta.clave} alerta={alerta} first={index === 0} />)}
              {alertas.length > A_LA_VISTA ? <Button label={todos ? "Ver menos" : "Ver los " + alertas.length + " avisos"} variant="ghost" onPress={() => setTodos(!todos)} /> : null}
            </Card>
          ) : null}

          <Chat userId={userId} preguntas={preguntasPara(analisis)} ia={ia} onToggle={setIa} />

          <Card style={{ paddingVertical: 4 }}>
            {meta ? (
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1, minWidth: 0 }}><Renglon first icon="Target" title={meta.goal.name} detail={money(meta.goal.saved) + " de " + money(meta.goal.target)} onPress={() => router.push("/ahorro")} right={<View />} /></View>
                <IconButton icon="Lightbulb" label={"Cómo llegar a " + meta.goal.name} color={guia ? "#ffffff" : colors.primaryText} background={guia ? colors.primary : colors.primarySoft} onPress={() => setGuia(!guia)} />
                <Pressable accessible={false} hitSlop={8} onPress={() => router.push("/ahorro")} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 12 }}><Icon name="ChevronRight" size={18} color={colors.muted} /></Pressable>
              </View>
            ) : <Renglon first icon="Target" title="Ponete una meta" detail="Te digo cuánto separar por mes para llegar" onPress={() => router.push("/ahorro")} />}
            {meta && guia ? <ComoLlegar analisis={analisis} meta={meta} /> : null}
          </Card>

          {analisis.limite !== null || conLimite.length > 0 ? (
            <Desplegable icon="Wallet" title="Cómo repartir tu dinero" detail="Cuánto destinar a cada categoría">
              <View style={{ gap: 14 }}>
                <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{conLimite.length > 0 ? "Según tus gastos de los últimos meses" + (analisis.ajustado ? ", a precios de hoy" : "") + "." : "Cuando tengas un mes completo de gastos, acá vas a ver cuánto destinar a cada categoría."}</T>
                {conLimite.map((entry) => {
                  const parte = entry.limite ? entry.gastado / entry.limite : 0;
                  return (
                    <View key={entry.category.id} style={styles.row}>
                      <CategoryIcon category={entry.category} size={36} />
                      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                        <View style={[styles.row, { justifyContent: "space-between" }]}>
                          <T numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>{entry.category.name}</T>
                          <T variant="small" style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}>{money(entry.gastado)} de {money(entry.limite ?? 0)}</T>
                        </View>
                        <Barra parte={parte * 100} color={parte > 1 ? colors.expense : parte >= 0.8 ? colors.warningFill : colors.income} />
                      </View>
                    </View>
                  );
                })}
                <View>
                  {editando ? <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}><EditarIngreso actual={ingreso} onSave={guardarIngreso} onClose={() => setEditando(false)} /></View>
                    : <Renglon icon="Banknote" title="Ingreso mensual" detail={ingreso ? money(ingreso) : analisis.ingresoHabitual > 0 ? money(analisis.ingresoHabitual) + ", según tus meses anteriores" : "Sin definir"} onPress={() => setEditando(true)} right={<Icon name="Pencil" size={16} color={colors.muted} />} />}
                  <Renglon icon="ChartColumn" title="Guía de presupuesto" detail="Compará tus gastos con lo recomendado" onPress={() => router.push("/sugerencias")} />
                </View>
              </View>
            </Desplegable>
          ) : null}

          {avisosDisponibles ? (
            <Card style={{ paddingVertical: 4 }}>
              <Renglon first icon="BellRing" title="Avisarme en el celular" detail="Si gastás de más, si entra algo extra y para cumplir tu meta. Uno por día como mucho."
                right={<Switch value={avisos && Boolean(celular.activos)} onValueChange={cambiarAvisos} trackColor={{ true: colors.income, false: colors.border }} accessibilityLabel="Avisarme en el celular" />} />
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

// Lo que abre el foco: los pasos para llegar a la meta, sin salir de la pantalla.
function ComoLlegar({ analisis, meta }: { analisis: Analisis; meta: EstadoMeta }) {
  const colors = useColors();
  return (
    <View style={{ gap: 14, paddingTop: 14, paddingBottom: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
      <T style={{ fontSize: 16, fontWeight: "700" }}>Cómo llegar a tu meta</T>
      {pasosParaLlegar(analisis, meta).map((paso, index) => (
        <View key={paso.titulo} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}><Text allowFontScaling={false} style={{ fontSize: 13, fontWeight: "700", color: colors.primaryText }}>{index + 1}</Text></View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <T style={{ fontWeight: "600", lineHeight: 21 }}>{paso.titulo}</T>
            <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{paso.detalle}</T>
          </View>
        </View>
      ))}
      <Button label="Ver la guía completa" variant="soft" onPress={() => router.push("/sugerencias")} />
    </View>
  );
}

function Resumen({ analisis, onIngreso }: { analisis: Analisis; onIngreso: () => void }) {
  const colors = useColors();
  const { limite, gastado, agendado, queda } = analisis;
  const parte = limite ? Math.min(100, ((gastado + agendado) / limite) * 100) : 0;
  const barra = analisis.estado === "mucho" ? "#ff8c9b" : analisis.estado === "atencion" ? "#ffc24d" : "#4be0ab";
  return (
    <Hero style={{ gap: 10 }}>
      <View style={[styles.row, { marginLeft: -4 }]}>
        <Cara size={58} gesto={GESTO[analisis.estado]} />
        <Text accessibilityRole="header" style={{ flex: 1, color: colors.heroText, fontSize: 22, lineHeight: 27, fontWeight: "700", letterSpacing: -0.4 }}>{analisis.titulo}</Text>
      </View>
      {limite !== null && (queda ?? 0) > 0 ? (
        <View>
          <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 14 }}>Este mes podés gastar</Text>
          <Numero value={queda ?? 0} style={{ color: colors.heroText, fontSize: 36, letterSpacing: -0.8 }} />
          <Text style={{ color: colors.heroText, opacity: 0.8, fontSize: 14 }}>hasta el {cortoDia(analisis.to)}</Text>
        </View>
      ) : <Text style={{ color: colors.heroText, opacity: 0.9, fontSize: 15, lineHeight: 21 }}>{analisis.detalle}</Text>}
      {limite !== null ? (
        <>
          <Barra alto={10} fondo="rgba(255,255,255,0.15)" parte={parte} color={barra} />
          <Text style={{ color: colors.heroText, opacity: 0.9, fontSize: 14, fontVariant: ["tabular-nums"] }}>Llevás {money(gastado + agendado)} de {money(limite)}</Text>
          {analisis.faltaAhorrar > 0 || analisis.ahorrado > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push("/ahorro")} style={{ marginTop: 6, paddingTop: 16, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)" }}><AhorroDelMes analisis={analisis} /></Pressable>
          ) : null}
        </>
      ) : <Button label="Indicar mi ingreso mensual" onPress={onIngreso} />}
    </Hero>
  );
}

function EditarIngreso({ actual, onSave, onClose }: { actual: number | null; onSave: (value: number | null) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState(actual ? conPuntos(String(Math.round(actual))) : "");
  const [busy, setBusy] = useState(false);
  const value = parseAmount(text) || 0;
  const run = async (amount: number | null) => { setBusy(true); const ok = await onSave(amount); setBusy(false); if (ok) onClose(); };
  return (
    <View style={{ gap: 10, paddingVertical: 12 }}>
      <Monto autoFocus titulo="Ingreso mensual" value={text} onChange={setText} label="Ingreso mensual" />
      <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>Un monto aproximado alcanza. Se usa hasta que cobrás y para avisarte si entró algo extra.</T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar" busy={busy} disabled={!(value > 0)} onPress={() => run(value)} style={{ flex: 1 }} />
      </View>
      {actual !== null ? <Button label="Usar mis meses anteriores" variant="ghost" onPress={() => run(null)} disabled={busy} /> : null}
    </View>
  );
}

function AlertRow({ alerta, first }: { alerta: Alerta; first: boolean }) {
  const colors = useColors();
  const color = { mal: colors.expense, ojo: colors.warning, info: colors.muted, bien: colors.income }[alerta.tono];
  const destino = alerta.enlace === "/asistente" ? null : destinoDe(alerta.enlace);
  return (
    <Pressable disabled={!destino} accessibilityRole={destino ? "button" : undefined} onPress={() => { if (destino) router.push(destino); }}
      style={({ pressed }) => [styles.row, { alignItems: "flex-start", paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={TONO[alerta.tono]} size={18} color={color} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontWeight: "600" }}>{alerta.titulo}</T>
        <T variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{alerta.detalle}</T>
      </View>
      {destino ? <Icon name="ChevronRight" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

function Chat({ userId, preguntas, ia, onToggle }: { userId: string; preguntas: string[]; ia: boolean | null; onToggle: (ia: boolean) => void }) {
  const colors = useColors();
  const [mensajes, setMensajes] = useCharla(userId);
  const [text, setText] = useState("");
  const [detalle, setDetalle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (question: string) => {
    const texto = question.trim();
    if (!texto || busy) return;
    const charla: Mensaje[] = [...mensajes, { rol: "persona", texto }];
    setMensajes(charla);
    setText("");
    setError("");
    setBusy(true);
    const result = await preguntar(charla);
    setBusy(false);
    if (result.respuesta) setMensajes([...charla, { rol: "asistente", texto: result.respuesta }]);
    else { setMensajes(mensajes); setText(texto); setError(result.error ?? ""); }
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={[styles.row, { gap: 10 }]}><Cara size={36} gesto={busy ? "piensa" : "tranquilo"} /><T variant="subtitle" style={{ flex: 1 }}>{ia ? "¿En qué te ayudo?" : "Permití que la IA te asista"}</T></View>
      {!ia ? (
        <>
          <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>Te ayuda a organizar tus gastos, llegar a fin de mes y cumplir tus metas, a partir de tus propios números.</T>
          {detalle ? <T variant="small" style={{ fontSize: 13, lineHeight: 19 }}>Qué se manda: tu pregunta, los totales del mes, cuánto te entra, tus categorías, los gastos fijos, las metas y los diez gastos más grandes con su descripción. No van tu nombre, tu email, los nombres de a quién le transferiste, ni CBU, notas, fotos o lugares. Lo procesa Gemini, de Google, en su plan gratis: Google puede usar esos datos para mejorar sus productos.</T> : null}
          {ia === false ? <Button label={detalle ? "Aceptar y permitir" : "Permitir"} onPress={() => { if (detalle) onToggle(true); else setDetalle(true); }} /> : <T variant="small">Todavía no está disponible.</T>}
        </>
      ) : (
        <>
          {mensajes.map((item, index) => (
            <View key={index} accessibilityLiveRegion={index === mensajes.length - 1 ? "polite" : "none"} style={{ alignSelf: item.rol === "persona" ? "flex-end" : "flex-start", maxWidth: "88%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: item.rol === "persona" ? colors.primary : colors.surface2 }}>
              <Text style={{ fontSize: 15, lineHeight: 22, color: item.rol === "persona" ? "#ffffff" : colors.text }}>{limpio(item.texto)}</Text>
            </View>
          ))}
          {busy ? <T variant="small">Mirando tus números…</T> : null}
          {mensajes.length === 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {preguntas.map((question) => (
                <Pressable key={question} accessibilityRole="button" onPress={() => send(question)} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primaryText }}>{question}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <ErrorBox message={error} />
          <Field value={text} onChangeText={setText} maxLength={MAX_PREGUNTA} placeholder="Escribí tu pregunta" accessibilityLabel="Tu pregunta" returnKeyType="send" onSubmitEditing={() => send(text)} />
          <Button label="Preguntar" onPress={() => send(text)} busy={busy} disabled={!text.trim()} />
          <T variant="small">La IA se puede equivocar. No es asesoramiento financiero.</T>
          <Button label="Desactivar la IA" variant="ghost" onPress={() => onToggle(false)} />
        </>
      )}
    </Card>
  );
}

// Texto simple: renglones y puntos con «•», sin las marcas que a veces agrega la IA.
const limpio = (text: string) => text.replace(/\*\*/g, "").split(/\n+/).filter((line) => line.trim()).map((line) => line.replace(/^\s*[-*•]\s+/, "• ")).join("\n");
