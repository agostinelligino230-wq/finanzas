import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View, useWindowDimensions } from "react-native";
import { Text } from "../../components/Texto";
import { router } from "expo-router";
import { monthLabel, money, shiftMonth, todayISO } from "../../../../shared/format";
import { hayCompartidos } from "../../../../shared/preguntas";
import { ingresosEnOtraMoneda, textoEnOtraMoneda } from "../../../../shared/cambio";
import { currentCycle, cycleText } from "../../../../shared/cobro";
import { findCategory } from "../../../../shared/categorias";
import { compararConElAnterior } from "../../../../shared/comparar";
import { esAhorro, monthTotals, type MovementType } from "../../../../shared/movimientos";
import { repartir } from "../../../../shared/prisma";
import { ahorroDeHoy, ofrecerReinicio, sobranteDe, sueldoAdelantado, textoDeAhorro, textoDelAdelantado, textoDelSobrante, veniaDeAntes } from "../../../../shared/reinicio";
import { porOrdenar, textoEnInicio } from "../../../../shared/repaso";
import { loQueQueda, notaDeLoQueQueda, tituloDeLoQueQueda } from "../../../../shared/saldos";
import { useAuth } from "../../lib/auth";
import { useMiCobro } from "../../lib/cobro";
import { useCategories } from "../../lib/categories";
import { despedirEntrada, useFase } from "../../lib/entrada";
import { useMovements } from "../../lib/movements";
import { useColors } from "../../lib/theme";
import { useAsistente } from "../../lib/asistente";
import { useAvisoDePlata } from "../../lib/plata";
import { MetaEnInicio, PrisEnInicio } from "../../components/AsistenteEnInicio";
import { AvisosEnInicio } from "../../components/AvisosEnInicio";
import { CargaSola } from "../../components/CargaSola";
import { CategoriasDelMes } from "../../components/CategoriasDelMes";
import { Icon } from "../../components/Icon";
import { MesAMes } from "../../components/MesAMes";
import { MovementRow, ReviewList } from "../../components/movements";
import { PendingPayments } from "../../components/obligations";
import { Cabecera } from "../../components/Perfil";
import { PreguntaEnInicio } from "../../components/PreguntaEnInicio";
import { PrismaInicio } from "../../components/PrismaInicio";
import { ReinicioEnInicio } from "../../components/ReinicioEnInicio";
import { Seccion } from "../../components/Seccion";
import { StatementSources } from "../../components/statements";
import { UbicacionAlAbrir } from "../../components/ubicacion";
import { Button, ErrorBox, IconButton, Loading, Numero, Screen, T, TituloSeccion } from "../../components/ui";
import { useMes } from "../../lib/mes";

const ULTIMOS = 5; // Cuántos movimientos se ven en Inicio; el resto, en Movimientos.
const MARGEN = 20;
const nombreDelMes = (month: string) => monthLabel(month).replace(/ de \d+$/, "").toLowerCase();

export default function Home() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const colors = useColors();
  const data = useMovements(userId);
  const { categories } = useCategories(userId);
  const cobro = useMiCobro(userId);
  const [month, setMonth] = useMes(cobro);
  const [tab, setTab] = useState<MovementType>("gasto");
  const { analisis, ingreso, cuentas: saldos } = useAsistente(userId);
  const fase = useFase();

  const totals = useMemo(() => monthTotals(data.movements, month, cobro), [data.movements, month, cobro]);
  const cambio = useMemo(() => compararConElAnterior(data.movements, month, cobro), [data.movements, month, cobro]);
  const ultimos = useMemo(() => [...totals.items].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, ULTIMOS), [totals.items]);
  const enOtraMoneda = useMemo(() => textoEnOtraMoneda(ingresosEnOtraMoneda(totals.items)), [totals.items]);

  // Sin datos todavía (cargando, o falló la primera carga): nunca $ 0 ni «no hay gastos».
  const known = data.loaded && saldos.listas;
  // Este mes, lo que queda sale de los saldos de las cuentas, si los puso. Los meses que ya cerraron, de sus movimientos.
  const enCurso = month === currentCycle(cobro);
  const plata = enCurso ? saldos.plata : null;
  // Si empezó de cero, con cuánto arrancó el mes. Con los saldos cargados ya está en las cuentas.
  const sobrante = useMemo(() => (plata?.real ? 0 : sobranteDe(month, data.movements, cobro)), [plata?.real, month, data.movements, cobro]);
  const available = loQueQueda(plata, totals.available + sobrante);
  const aviso = notaDeLoQueQueda(plata);
  const repaso = useMemo(() => (known && enCurso ? porOrdenar(data.all, todayISO(), cobro) : { lista: [], deHoy: 0 }), [known, enCurso, data.all, cobro]);
  const reinicio = useMemo(() => (known && enCurso ? ofrecerReinicio(cobro) : null), [known, enCurso, cobro]);
  // Con los saldos cargados esa plata ya está en las cuentas.
  const adelantado = useMemo(() => (known && enCurso && !plata?.real ? sueldoAdelantado(data.movements, month, cobro) : null), [known, enCurso, plata?.real, data.movements, month, cobro]);
  const aparte = useMemo(() => (known && enCurso ? textoDeAhorro(ahorroDeHoy(data.all, saldos.cuentas)) : ""), [known, enCurso, data.all, saldos.cuentas]);
  const waiting = !known && !data.error;
  const agrupar = useMemo(() => (type: MovementType) => {
    const map = new Map<string, number>();
    totals.items.filter((item) => item.type === type && !esAhorro(item)).forEach((item) => map.set(item.category, (map.get(item.category) ?? 0) + item.amount));
    return [...map.entries()].map(([id, total]) => ({ category: findCategory(categories, type, id), total })).sort((a, b) => b.total - a.total);
  }, [totals.items, categories]);
  const grupos = useMemo(() => agrupar(tab), [agrupar, tab]);
  // Lo que se dibuja en el prisma: siempre los gastos del mes, aunque abajo se estén mirando los ingresos. Lo ahorrado tiene su propia cinta.
  const ahorrado = Math.max(0, totals.savings);
  const partes = useMemo(() => (known ? repartir([...agrupar("gasto").map(({ category, total }) => ({ id: category.id, nombre: category.name, total })), ...(ahorrado > 0 ? [{ id: "ahorro", nombre: "Ahorro", total: ahorrado }] : [])], totals.expense + ahorrado + Math.max(0, available)) : null), [known, agrupar, totals.expense, ahorrado, available]);
  useEffect(() => { if (data.error && !data.loaded) despedirEntrada(); }, [data.error, data.loaded]);
  useAvisoDePlata(userId, data.movements, data.loaded, { cobro, ingreso });

  // El mes en curso se compara hasta hoy; uno cerrado, entero.
  const contra = "que en " + nombreDelMes(shiftMonth(month, -1)) + (enCurso ? " a esta altura" : "");
  const enRojo = known && available < 0;
  // Un monto muy largo se achica para entrar entero en un renglón.
  const { width } = useWindowDimensions();
  const grande = Math.min(58, Math.floor((width - MARGEN * 2) / (money(available).length * 0.56)));
  const nota = (texto: string) => <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{texto}</T>;

  return (
    <Screen margen={MARGEN} refreshing={data.refreshing} onRefresh={() => { data.reload(); saldos.reload(); }}>
      <Cabecera saludo title="Inicio" />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: -12 }}>
        <IconButton icon="ChevronLeft" label="Mes anterior" color={colors.text} onPress={() => setMonth(shiftMonth(month, -1))} />
        <View accessibilityLiveRegion="polite" style={{ minWidth: 158, alignItems: "center" }}>
          <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.text }}>{monthLabel(month)}</Text>
          {cycleText(month, cobro) ? <T variant="small" style={{ fontSize: 12, lineHeight: 16 }}>{cycleText(month, cobro)}</T> : null}
        </View>
        <IconButton icon="ChevronRight" label="Mes siguiente" color={colors.text} onPress={() => setMonth(shiftMonth(month, 1))} />
      </View>
      <View style={{ marginHorizontal: -MARGEN, marginTop: -10 }}><PrismaInicio partes={partes} entro={totals.income} /></View>

      <View style={{ marginTop: 10 }}>
        <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.text }}>{tituloDeLoQueQueda(plata, known ? available : 0)}</Text>
        <View style={{ minHeight: 61, justifyContent: "center" }}>
          {waiting ? <View style={{ alignItems: "flex-start" }} accessibilityLabel="Cargando lo que te queda"><ActivityIndicator color={colors.muted} /></View>
            : !known ? <Text accessibilityLabel="Sin datos" style={{ color: colors.muted, fontSize: 58, lineHeight: 61, fontWeight: "600" }}>—</Text>
            : <Numero value={fase === "entrando" ? 0 : available} style={{ color: enRojo ? colors.expense : colors.text, fontSize: grande, lineHeight: 64, fontWeight: "600", letterSpacing: grande * -0.035 }} />}
        </View>
        {known && sobrante > 0 ? (enCurso ? (
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/reinicio", params: { corregir: "1" } })} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{textoDelSobrante(month, sobrante)}. <Text style={{ fontWeight: "600", color: colors.primaryText }}>Corregir</Text></T>
          </Pressable>
        ) : nota(textoDelSobrante(month, sobrante) + ".")) : null}
        {known && enCurso && (sobrante === 0 || plata) ? (
          <Pressable accessibilityRole="link" onPress={() => router.push("/saldos")} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{aviso.texto} <Text style={{ fontWeight: "600", color: colors.primaryText }}>{aviso.enlace}</Text></T>
          </Pressable>
        ) : null}
        {adelantado ? (
          <Pressable accessibilityRole="button" onPress={() => setMonth(shiftMonth(month, 1))} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{textoDelAdelantado(adelantado, month)} <Text style={{ fontWeight: "600", color: colors.primaryText }}>{"Ver\u00a0" + nombreDelMes(shiftMonth(month, 1))}</Text></T>
          </Pressable>
        ) : null}
        {known && totals.pending > 0 ? nota("Incluye " + money(totals.pending) + " que todavía no pagaste") : null}
        {enOtraMoneda ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/cotizacion", params: { mes: month } })} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>{enOtraMoneda}. <Text style={{ fontWeight: "600", color: colors.primaryText }}>{"Ver\u00a0el\u00a0cambio"}</Text></T>
          </Pressable>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", gap: 16 }}>
        <Flujo titulo="Ingresos" color={colors.income} monto={known ? totals.income : null} cambio={cambio.ingresos} contra={contra} />
        <Flujo titulo="Gastos" color={colors.primaryText} monto={known ? totals.expense : null} cambio={cambio.gastos} contra={contra} />
      </View>
      {known && (enCurso || totals.savings !== 0) ? (
        <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {nota(totals.savings < 0 ? "Usaste de tus ahorros" : "Ahorrado")}
            {totals.savings !== 0 ? <Numero value={Math.abs(totals.savings)} style={{ color: colors.text, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 }} /> : null}
            {nota(totals.savings >= 0 && aparte ? aparte : totals.savings > 0 ? "Aparte: no está en lo que te queda." : totals.savings < 0 ? "Volvió a lo que te queda." : "Separá lo que guardás y deja de figurar arriba.")}
          </View>
          {enCurso ? <Button variant="soft" label="Separar" accessibilityLabel="Separar para ahorrar" onPress={() => router.push("/separar")} style={{ minHeight: 44 }} /> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
        <Cargar tipo="ingreso" />
        <Cargar tipo="gasto" />
      </View>

      <ErrorBox message={data.error} onRetry={data.reload} />
      {enCurso ? <ReinicioEnInicio month={hayCompartidos(data.all, todayISO(), cobro) ? null : reinicio} venia={reinicio !== null && veniaDeAntes(data.movements, reinicio, cobro)}><PreguntaEnInicio userId={userId} month={month} saldos={saldos} /></ReinicioEnInicio> : null}
      {repaso.lista.length > 0 ? (
        <Pressable accessibilityRole="link" onPress={() => router.push("/repaso")} style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
          <T style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{textoEnInicio(repaso.lista.length, repaso.deHoy)}</T><Text style={{ fontSize: 16, fontWeight: "600", color: colors.primaryText }}>Ordenar</Text>
        </Pressable>
      ) : null}
      <CargaSola userId={userId}><AvisosEnInicio /></CargaSola>
      <UbicacionAlAbrir userId={userId} />
      {known && month === analisis.month ? <><PrisEnInicio analisis={analisis} /><MetaEnInicio analisis={analisis} /></> : null}
      {data.toReview.length > 0 ? <View style={{ marginTop: 14 }}><ReviewList cerrada items={data.toReview} onConfirm={data.confirm} onRemove={data.remove} /></View> : null}
      <StatementSources userId={userId} onlyPending />
      <PendingPayments userId={userId} month={month} available={known ? available : undefined} conSaldos={plata?.real} />

      {waiting ? <Loading label="Cargando tus movimientos…" /> : !known ? null : (
        <>
          <MesAMes movements={data.movements} month={month} cobro={cobro} />
          <CategoriasDelMes grupos={grupos} tab={tab} onTab={setTab} month={month} mes={nombreDelMes(month)} />
          {ultimos.length > 0 ? (
            <Seccion>
              <TituloSeccion title="Últimos movimientos" />
              <View style={{ marginTop: 10 }}>{ultimos.map((item) => <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.border }}><MovementRow item={item} categories={categories} showDay /></View>)}</View>
              <Button variant="ghost" label="Ver todos los movimientos" onPress={() => router.navigate("/movimientos")} />
            </Seccion>
          ) : null}
        </>
      )}
    </Screen>
  );
}

// Lo que entró o lo que salió, y cuánto cambió contra el mes anterior. Siempre en gris: gastar más no se marca en rojo. monto null: todavía no se sabe.
function Flujo({ titulo, color, monto, cambio, contra }: { titulo: string; color: string; monto: number | null; cambio: number | null; contra: string }) {
  const colors = useColors();
  const chico = { fontSize: 14, lineHeight: 20 };
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <T style={chico} color={colors.muted}>{titulo}</T>
      {monto === null ? <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: "600", color: colors.muted }}>—</Text> : <Numero value={monto} style={{ color, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 }} />}
      {monto !== null && cambio !== null ? <T style={chico} color={colors.muted}>{Math.abs(cambio)} % {cambio > 0 ? "más" : "menos"} {contra}</T> : null}
    </View>
  );
}

function Cargar({ tipo }: { tipo: MovementType }) {
  const colors = useColors();
  const entra = tipo === "ingreso";
  const letra = entra ? colors.accentText : "#ffffff";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={entra ? "Cargar un ingreso" : "Cargar un gasto"} onPress={() => router.push({ pathname: "/agregar", params: { tipo } })}
      style={({ pressed }) => ({ flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 12, backgroundColor: entra ? colors.accent : colors.primary, opacity: pressed ? 0.8 : 1 })}>
      <Icon name="Plus" size={20} strokeWidth={2.4} color={letra} />
      <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 16, lineHeight: 24, fontWeight: "600", color: letra }}>{entra ? "Ingreso" : "Gasto"}</Text>
    </Pressable>
  );
}
