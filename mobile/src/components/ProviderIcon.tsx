import { Image, View } from "react-native";
import { Text } from "./Texto";
import { initials, resolveProvider } from "../../../shared/providers";
import { LOGOS } from "@/lib/logos";
import { Icon } from "./Icon";

// Logo del banco, la billetera o el servicio (el mismo que en la web). Si no tiene, su ícono o las iniciales sobre el color.
export function ProviderIcon({ name, color, size = 40, provider }: { name: string; color: string; size?: number; provider?: string | null }) {
  const found = resolveProvider(provider, name);
  const logo = found ? LOGOS[found.id] : undefined;
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.4), overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: logo ? "transparent" : color }}>
      {logo ? <Image source={logo} accessibilityIgnoresInvertColors style={{ width: size, height: size }} />
        : found?.icon ? <Icon name={found.icon} size={Math.round(size * 0.5)} color="#ffffff" />
        : <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: Math.round(size * 0.36) }}>{initials(name)}</Text>}
    </View>
  );
}
