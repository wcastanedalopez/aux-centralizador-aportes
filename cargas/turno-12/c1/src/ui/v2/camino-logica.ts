/**
 * Lógica pura del indicador de lectura CaminoACasa (HANDOFF §7; maqueta InicioV4).
 * Sin DOM: se prueba en Vitest. El componente (CaminoACasa.tsx) solo mide y pinta.
 */

/** Sendero del riel: del y = 30 al y = 300 (cápsula de 400 px), con 13 huellas. */
export const RIEL = { Y0: 30, Y1: 300, HUELLAS: 13 } as const;

/** Llegada: ≥ 99,5 % (HANDOFF §7). */
export const LLEGADA = 0.995;

/** Avance de lectura entre 0 y 1. Páginas sin recorrido (< 80 px) cuentan como 0. */
export function progresoLectura(scrollY: number, altoDocumento: number, altoVentana: number): number {
  const max = altoDocumento - altoVentana;
  if (!(max >= 80)) return 0;
  return Math.min(1, Math.max(0, scrollY / max));
}

/** Solo en páginas de más de dos pantallas de alto (HANDOFF §7). */
export function debeMostrarse(altoDocumento: number, altoVentana: number): boolean {
  return altoVentana > 0 && altoDocumento > 2 * altoVentana;
}

/** Minutos que faltan: al menos 1 mientras no se llegue. */
export function minutosRestantes(p: number, minutosTotales: number): number {
  return Math.max(1, Math.ceil(minutosTotales * (1 - p)));
}

/** aria-valuetext del progressbar. */
export function textoAccesible(p: number, minutosTotales: number): string {
  if (p >= LLEGADA) return "Leído completo";
  return `${Math.round(p * 100)} %, faltan ${minutosRestantes(p, minutosTotales)} min`;
}

/** Texto del chip del riel (HANDOFF §7), en orden de prioridad. */
export function textoChip({ p, minutosTotales, seccionEnfocada, pasoSeccion }: { p: number; minutosTotales: number; seccionEnfocada?: string | null; pasoSeccion?: boolean }): string {
  if (seccionEnfocada) return seccionEnfocada;
  if (p >= LLEGADA) return "¡Llegó a casa! Gracias por leer";
  if (pasoSeccion) return "¡Una sección más!";
  if (p > 0.8) return "¡Ya casi llegamos!";
  return `Faltan ${minutosRestantes(p, minutosTotales)} min`;
}

/** Fracción de una sección en el recorrido, acotada a 6–94 % para que el punto quede en el sendero. */
export function fraccionSeccion(fraccion: number | null | undefined, porDefecto: number): number {
  const f = fraccion == null || !Number.isFinite(fraccion) ? porDefecto : fraccion;
  return Math.min(0.94, Math.max(0.06, f));
}

/** Cuántas secciones quedaron atrás con el avance p. */
export function seccionesPasadas(p: number, fracciones: readonly number[]): number {
  return fracciones.filter((f) => p >= f).length;
}

export interface HuellaRiel {
  encendida: boolean;
  izquierda: boolean;
  top: number;
  rotacion: number;
}

/** Las 13 huellas del riel: aparecen DETRÁS del perrito (escala 0,4 → 1). */
export function huellasRiel(p: number): HuellaRiel[] {
  const { Y0, Y1, HUELLAS } = RIEL;
  const y = Y0 + p * (Y1 - Y0);
  return Array.from({ length: HUELLAS }, (_, i) => {
    const t = (i + 0.5) / HUELLAS;
    const py = Y0 + t * (Y1 - Y0);
    const izquierda = i % 2 === 0;
    return { encendida: py < y - 14, izquierda, top: Number((py - 6.5).toFixed(1)), rotacion: izquierda ? 172 : 188 };
  });
}

/** Posición vertical del perrito en el riel (top en px). Al llegar se queda junto a la casa. */
export function topPerrito(p: number): number {
  const { Y0, Y1 } = RIEL;
  return p >= LLEGADA ? 300 : Number((Y0 + p * (Y1 - Y0) - 20).toFixed(1));
}

/** Posición vertical (px) de un punto de sección en el riel. */
export function topSeccion(fraccion: number): number {
  const { Y0, Y1 } = RIEL;
  return Number((Y0 + fraccion * (Y1 - Y0)).toFixed(1));
}

/** Huellas de la franja (< 1280 px): encendidas las que quedaron detrás del perrito. */
export function huellasFranja(p: number, total = 12): boolean[] {
  return Array.from({ length: total }, (_, i) => (i + 0.5) / total < p - 0.02);
}

/**
 * Separa los puntos de sección para que cada botón (24 px) tenga su propia área
 * táctil (WCAG 2.5.8): al menos `minimo` px entre centros, sin salir del sendero.
 * Conserva el orden; si caben, no mueve los que ya estaban separados.
 */
export function separarTops(tops: readonly number[], minimo = 26, desde: number = RIEL.Y0, hasta: number = RIEL.Y1): number[] {
  const r = tops.map((t) => Math.min(hasta, Math.max(desde, t)));
  for (let i = 1; i < r.length; i++) r[i] = Math.max(r[i]!, r[i - 1]! + minimo);
  for (let i = r.length - 1; i >= 0; i--) {
    const tope = i === r.length - 1 ? hasta : r[i + 1]! - minimo;
    r[i] = Math.max(desde, Math.min(r[i]!, tope));
  }
  return r.map((t) => Number(t.toFixed(1)));
}
