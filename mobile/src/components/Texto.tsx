import { StyleSheet, Text as TextoNativo, TextInput as EntradaNativa, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from "react-native";

// La letra de toda la app: Instrument Sans en 400, 500 y 600, incluida adentro de la app (expo-font, en app.json).
// Va siempre este Text (y este TextInput), no el de react-native. Lo que pide 700 o más sale en 600: es el más grueso que usamos.
export const LETRA = "Instrument Sans";

const conLetra = (style: StyleProp<TextStyle>): StyleProp<TextStyle> => {
  const peso = StyleSheet.flatten(style)?.fontWeight;
  return [{ fontFamily: LETRA }, style, peso === "bold" || Number(peso) > 600 ? { fontWeight: "600" } : null];
};

export const Text = ({ style, ...props }: TextProps) => <TextoNativo {...props} style={conLetra(style)} />;
export const TextInput = ({ style, ...props }: TextInputProps) => <EntradaNativa {...props} style={conLetra(style)} />;
