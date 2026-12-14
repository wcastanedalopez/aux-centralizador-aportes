/**
 * Puntos de CaminoACasa del Inicio V2: las secciones REALES de la página (D2).
 * "El catálogo" y "Guía" existen aunque la guía tenga hoy una sola tarjeta (D-030).
 */
import type { SeccionCamino } from "@/ui/v2/CaminoACasa";

export const SECCIONES_INICIO: readonly SeccionCamino[] = [
  { id: "como", etiqueta: "Cómo funciona" },
  { id: "formas", etiqueta: "Tres formas de ayudar" },
  { id: "catalogo", etiqueta: "El catálogo" },
  { id: "guia", etiqueta: "Guía" },
  { id: "faq", etiqueta: "Preguntas" },
];
