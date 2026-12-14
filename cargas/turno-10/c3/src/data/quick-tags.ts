/**
 * PÍLDORAS DE UN TOQUE (Tap-UI) y ARQUETIPOS del creador de expedientes.
 * Zona segura para la Psicóloga: agrega o cambia etiquetas basadas en lo que
 * descubras en las entrevistas de campo en Riohacha y Armenia.
 *
 * `sets` fija el valor de una dimensión del animal cuando se activa la píldora.
 * `category: "salud"` hace que la etiqueta aparezca como condición especial.
 */
import type { Dimension, Vector5D } from "@/lib/types";

export interface QuickTag {
  id: string;
  label: string;
  category: "salud" | "hogar" | "social" | "conducta";
  sets?: Partial<Record<Dimension, number>>;
  requiresYard?: boolean;
}

export const QUICK_TAGS: QuickTag[] = [
  { id: "ehrlichia_superada", label: "Superó Ehrlichia (ya sano)", category: "salud", sets: { F: 2 } },
  { id: "tratamiento_activo", label: "En tratamiento (busca padrinos)", category: "salud", sets: { F: 4 } },
  { id: "condicion_especial", label: "Discapacidad o condición crónica", category: "salud", sets: { F: 4 } },
  { id: "senior", label: "Senior: control cada 6 meses", category: "salud", sets: { F: 3, E: 1 } },
  { id: "apto_apartamento", label: "Ideal para apartamento", category: "hogar" },
  { id: "necesita_patio", label: "Necesita patio cerrado", category: "hogar", requiresYard: true },
  { id: "convive_gatos", label: "Convive bien con gatos", category: "social", sets: { C: 4 } },
  { id: "ama_ninos", label: "Paciente con niños pequeños", category: "social", sets: { C: 5 } },
  { id: "hijo_unico", label: "Debe ser mascota única", category: "social", sets: { C: 1 } },
  { id: "ansiedad_separacion", label: "Sufre si queda solo muchas horas", category: "conducta", sets: { S: 5 } },
  { id: "independiente", label: "Independiente, tolera estar solo", category: "conducta", sets: { S: 1 } },
  { id: "miedoso", label: "Miedoso: necesita paciencia", category: "conducta", sets: { T: 4 } },
  { id: "hace_necesidades_afuera", label: "Ya hace necesidades afuera/arenero", category: "conducta", sets: { T: 1 } },
];

export interface Archetype {
  id: string;
  name: string;
  description: string;
  vector: Vector5D;
}

export const ARCHETYPES: Archetype[] = [
  { id: "sereno", name: "🛋️ Adulto sereno", description: "Ideal para primerizos y hogares tranquilos", vector: { E: 2, S: 2, T: 1, F: 2, C: 4 } },
  { id: "jugueton", name: "⚡ Joven juguetón", description: "Paseos largos, juego y paciencia", vector: { E: 5, S: 4, T: 3, F: 2, C: 4 } },
  { id: "timido", name: "🫶 Rescatado tímido", description: "Pasó por calle o maltrato; hogar paciente", vector: { E: 2, S: 4, T: 4, F: 3, C: 2 } },
  { id: "recuperacion", name: "🩺 En recuperación", description: "Priorizar padrinos u hogar de paso", vector: { E: 2, S: 3, T: 3, F: 5, C: 3 } },
];

/** Textos simples para los 5 deslizadores del animal (lenguaje de rescatista). */
export const PET_DIMENSION_COPY: Record<Dimension, { label: string; low: string; high: string }> = {
  E: { label: "Energía", low: "Muy tranquilo", high: "Incansable" },
  S: { label: "Necesidad de compañía", low: "Independiente", high: "Sufre si queda solo" },
  T: { label: "Reto de manejo", low: "Fácil para primerizos", high: "Requiere experiencia" },
  F: { label: "Gasto médico mensual", low: "Solo comida y vacunas", high: "Tratamiento o dieta especial" },
  C: { label: "Sociabilidad", low: "Debe ser único, sin niños", high: "Ama niños y otros animales" },
};
