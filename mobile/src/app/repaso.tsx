import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, router } from "expo-router";
import { findCategory } from "../../../shared/categorias";
import { COMPARTIDO, gastosDe } from "../../../shared/compartidos";
import { money, todayISO } from "../../../shared/format";
import type { Movement } from "../../../shared/movimientos";
import type { CambioDeMovimiento } from "../../../shared/preguntas";
import { findProvider } from "../../../shared/providers";
import { categoriasPara, desordenar, detalleDelRepaso, esUnPase, ordenadosSolos, ordenarEn, porOrdenar, tituloDelRepaso } from "../../../shared/repaso";
import { useAuth } from "../lib/auth";
import { useCategories } from "../lib/categories";
import { useMiCobro } from "../lib/cobro";
import { useMovements } from "../lib/movements";
import { useColors } from "../lib/theme";
import { Cara } from "../components/Cara";
import { Aparece } from "../components/Fondo";
import { ProviderIcon } from "../components/ProviderIcon";
import { Text } from "../components/Texto";
import { MovementRow } from "../components/movements";
import { Button, CategoryIcon, Encabezado, ErrorBox, Loading, Screen, T, TituloSeccion, styles } from "../components/ui";

const A_MANO = 6; // Cuántas categorías se ven sin abrir la lista.

export default function RepasoScreen() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  return <Repaso userId={session.user.id} />;
}

// Para qué fue cada movimiento que llegó sin categoría, de a uno. Acá trae el aviso de las 22 (shared/repaso.ts). Igual que en la web.
function Repaso({ userId }: { userId: string }) {
  const colors = useColors();
  const cobro = useMiCobro(userId);
  const { all, loaded, error, refreshing, reload, responder } = useMovements(userId);
  const { categories } = useCategories(userId);
  const [ultimo, setUltimo] = useState<{ item: Movement; texto: string } | null>(null);
  const [todas, setTodas] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = todayISO();
  const { lista } = useMemo(() => porOrdenar(all, today, cobro), [all, today, cobro]);
  const solos = useMemo(() => ordenadosSolos(all, today), [all, today]);
  const item = lista[0];
  // categories se arma de nuevo en cada render: alcanza con mirar cuántas hay.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const opciones = useMemo(() => (item ? categoriasPara(item, all, categories) : null), [item, all, categories.length]);

  // Si no se pudo guardar, el motivo ya sale arriba de la pantalla.
  const hacer = async (cambio: CambioDeMovimiento, hecho: { item: Movement; texto: string } | null) => {
    setBusy(true);
    const ok = await responder([cambio]);
    setBusy(false);
    if (ok) { setUltimo(hecho); setTodas(false); }
  };
  const elegir = (category: string | null) => hacer(ordenarEn(item, category), { item, texto: category ? money(item.amount) + " quedaron en " + findCategory(categories, item.type, category).name + "." : "Lo dejé como estaba." });

  const provider = item ? findProvider(item.source) : null;
  const visibles = opciones ? (todas ? opciones.lista : opciones.lista.slice(0, A_MANO)) : [];
  return (
    <Screen margen={20} refreshing={refreshing} onRefresh={reload} edges={["top", "bottom"]}>
      <Encabezado title="Repaso del día" onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <ErrorBox message={error} onRetry={reload} />
      {!loaded ? (error ? null : <Loading label="Cargando tus movimientos…" />) : item && opciones ? (
        <Aparece key={item.id}>
          <View style={{ alignItems: "center" }}>
            {provider ? <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={56} /> : null}
            <Text accessibilityRole="header" style={{ marginTop: 16, fontSize: 26, lineHeight: 32, fontWeight: "600", letterSpacing: -0.5, textAlign: "center", color: colors.text }}>{tituloDelRepaso(item)}</Text>
            <T style={{ marginTop: 6, fontSize: 16, lineHeight: 24, textAlign: "center" }} color={colors.muted}>{detalleDelRepaso(item)}</T>
          </View>
          <View style={{ marginTop: 24, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
            {visibles.map((entry) => {
              const parece = entry.id === opciones.sugerida;
              return (
                <Pressable key={entry.id} accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => elegir(entry.id)}
                  style={({ pressed }) => [styles.row, { width: "48.5%", minHeight: 60, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: parece ? colors.primary : colors.border, backgroundColor: parece ? colors.primarySoft : "transparent", opacity: pressed || busy ? 0.6 : 1 }]}>
                  <CategoryIcon category={entry} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}><T numberOfLines={2} style={{ fontSize: 16, lineHeight: 20, fontWeight: "600" }}>{entry.name}</T>{parece ? <T variant="small" color={colors.muted}>Parece esta</T> : null}</View>
                </Pressable>
              );
            })}
          </View>
          {opciones.lista.length > A_MANO ? <Button variant="ghost" label={todas ? "Ver menos" : "Ver todas las categorías"} onPress={() => setTodas(!todas)} /> : null}
          <View style={{ marginTop: 8, flexDirection: "row", gap: 10 }}>
            <Button variant="secondary" label="Dejarlo así" disabled={busy} onPress={() => elegir(null)} style={{ flex: 1 }} />
            <Button variant="secondary" label="Es un pase mío" accessibilityLabel="Es un pase entre mis cuentas" disabled={busy} onPress={() => hacer(esUnPase(item), { item, texto: "Ya no suma: es un pase entre tus cuentas." })} style={{ flex: 1 }} />
          </View>
          {item.type === "ingreso" && gastosDe(item, all).length > 0 ? <Button variant="secondary" label={COMPARTIDO.botonIngreso} disabled={busy} onPress={() => router.push({ pathname: "/compartido", params: { id: item.id } })} style={{ marginTop: 10 }} /> : null}
          <T style={{ marginTop: 16, fontSize: 14, textAlign: "center" }} color={colors.muted}>{lista.length === 1 ? "Es el último." : lista.length === 2 ? "Queda 1 más." : "Quedan " + (lista.length - 1) + " más."}</T>
        </Aparece>
      ) : (
        <Aparece>
          <View style={{ alignItems: "center", paddingVertical: 32 }}>
            <Cara size={96} gesto="contento" />
            <Text accessibilityRole="header" style={{ marginTop: 16, fontSize: 26, lineHeight: 32, fontWeight: "600", letterSpacing: -0.5, color: colors.text }}>Está todo ordenado</Text>
            <T style={{ marginTop: 4, fontSize: 16, lineHeight: 24, textAlign: "center" }} color={colors.muted}>Si mañana queda algo sin categoría, te aviso a las 22.</T>
          </View>
          <Button variant="soft" label="Ir a Inicio" onPress={() => router.navigate("/")} />
        </Aparece>
      )}
      {ultimo ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
          <T style={{ fontSize: 14 }}>{ultimo.texto}</T><Button variant="ghost" label="Deshacer" disabled={busy} onPress={() => hacer(desordenar(ultimo.item), null)} style={{ minHeight: 44, paddingHorizontal: 8 }} />
        </View>
      ) : null}
      {loaded && solos.length > 0 ? (
        <View style={{ marginTop: 24 }}>
          <TituloSeccion title="Hoy se ordenaron solos" />
          <T style={{ fontSize: 14, lineHeight: 20 }} color={colors.muted}>Porque ya me habías dicho para qué eran. Si alguno está mal, tocalo.</T>
          <View style={{ marginTop: 8 }}>{solos.map((entry) => <View key={entry.id} style={{ borderTopWidth: 1, borderTopColor: colors.border }}><MovementRow item={entry} categories={categories} showDay /></View>)}</View>
        </View>
      ) : null}
    </Screen>
  );
}
