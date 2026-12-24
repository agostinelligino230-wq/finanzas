// Los logos de bancos, billeteras y servicios (shared/logos), por id. Cada uno es un archivo aparte: se baja solo el que se ve.
const archivos = import.meta.glob<string>("../../shared/logos/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

export const LOGOS: Record<string, string> = Object.fromEntries(Object.entries(archivos).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ""), url]));
