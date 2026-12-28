import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import { quieto } from "../lib/movimiento";

// Screen anota acá hasta dónde se bajó, y cada sección sabe si está a la vista: los gráficos crecen al llegar, no antes.
type Lectura = { y: number; alto: number; oyentes: Set<() => void> };
export const nuevaLectura = (): Lectura => ({ y: 0, alto: 0, oyentes: new Set() });
export const anotar = (lectura: Lectura, cambio: { y?: number; alto?: number }) => { Object.assign(lectura, cambio); lectura.oyentes.forEach((avisar) => avisar()); };
export const ContextoLectura = createContext<Lectura | null>(null);

// vez: cuántas veces se llegó a la sección (0: todavía no). null: afuera de una sección, todo se anima al aparecer.
const ContextoVista = createContext<{ visible: boolean; vez: number } | null>(null);
export const useVista = () => useContext(ContextoVista);

const PARTE = 0.3; // Cuánto de la sección tiene que verse para arrancar.

// Va como hija directa de Screen: su posición se mide contra la lista.
export function Seccion({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const lectura = useContext(ContextoLectura);
  const { height } = useWindowDimensions();
  const caja = useRef<{ y: number; alto: number } | null>(null);
  const [vista, setVista] = useState(() => (!lectura || quieto() ? { visible: true, vez: 1 } : { visible: false, vez: 0 }));
  const mirar = useCallback(() => {
    if (!lectura || !caja.current) return;
    const { y, alto } = caja.current;
    const ventana = lectura.alto || height;
    const seVe = Math.min(y + alto - lectura.y, ventana) - Math.max(y - lectura.y, 0);
    setVista((antes) => {
      if (!antes.visible && seVe >= Math.min(alto, ventana) * PARTE) return { visible: true, vez: antes.vez + 1 };
      return antes.visible && seVe <= 0 ? { ...antes, visible: false } : antes;
    });
  }, [lectura, height]);
  useEffect(() => {
    if (!lectura) return;
    lectura.oyentes.add(mirar);
    return () => { lectura.oyentes.delete(mirar); };
  }, [lectura, mirar]);
  return (
    <ContextoVista.Provider value={vista}>
      <View onLayout={({ nativeEvent: { layout } }) => { caja.current = { y: layout.y, alto: layout.height }; mirar(); }} style={[{ marginTop: 26 }, style]}>{children}</View>
    </ContextoVista.Provider>
  );
}
