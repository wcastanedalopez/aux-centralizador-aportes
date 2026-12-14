/** Geometría de un ícono de Phosphor (viewBox 0 0 256 256), generada por scripts/generar-iconos-v2.mjs. */
export interface IconoSvg {
  /** Nombre en Phosphor (kebab-case). */
  n: string;
  /** Peso regular: rutas de una sola capa. */
  r?: readonly string[];
  /** Peso duotone: a = capa de acento (tinte de marca), t = trazo (currentColor). */
  d?: { a: readonly string[]; t: readonly string[] };
}
