import { View } from "react-native";
import { findProvider } from "../../../shared/providers";
import { useColors } from "../lib/theme";
import { Icon } from "./Icon";
import { ProviderIcon } from "./ProviderIcon";

// El logo de un banco o una billetera; el efectivo y lo que no conocemos, con una billetera.
export function LogoDeCuenta({ id, size = 42 }: { id: string; size?: number }) {
  const colors = useColors();
  const provider = findProvider(id);
  if (provider) return <ProviderIcon name={provider.name} color={provider.color} provider={provider.id} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}><Icon name="Wallet" size={Math.round(size * 0.5)} color={colors.income} /></View>;
}
