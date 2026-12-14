/**
 * Puntos de CaminoACasa en /privacidad (página larga, HANDOFF §7). Secciones reales de
 * src/data/politica-privacidad.ts (ids "pol-<id>") más el borrado local. Se eligen cinco
 * para que el riel no se llene (cada punto necesita 26 px, D-037).
 */
import type { SeccionCamino } from "@/ui/v2/CaminoACasa";

export const SECCIONES_PRIVACIDAD: readonly SeccionCamino[] = [
  { id: "pol-tratamiento", etiqueta: "Qué datos tratamos" },
  { id: "pol-conservacion", etiqueta: "Cuánto tiempo" },
  { id: "pol-derechos", etiqueta: "Tus derechos" },
  { id: "pol-consultas-reclamos", etiqueta: "Consultar o reclamar" },
  { id: "borrar-datos", etiqueta: "Borrar de este celular" },
];
