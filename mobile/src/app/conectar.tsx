import { Redirect, useLocalSearchParams } from "expo-router";

// Vuelta de Google al conectar Gmail (finanzas://conectar?gmail=confirmar&codigo=…): se confirma y se muestra en Cuentas.
export default function ConnectReturn() {
  const { gmail, codigo } = useLocalSearchParams<{ gmail?: string; codigo?: string }>();
  return <Redirect href={{ pathname: "/cuentas", params: gmail ? { gmail, ...(codigo ? { codigo } : {}) } : {} }} />;
}
