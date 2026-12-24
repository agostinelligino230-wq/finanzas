// Para saludar alcanza con el primer nombre, con la inicial en mayúscula.
export const primerNombre = (nombre: string) => {
  const first = nombre.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
};
export const inicial = (texto: string) => (texto.trim().charAt(0) || "?").toUpperCase();
export const MAX_NOMBRE = 40;
