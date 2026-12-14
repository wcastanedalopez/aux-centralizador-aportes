/**
 * S6 · D3 · Lógica pura de la Ficha V2 (secciones reales, rasgos del vector y salud real).
 */
import { PET_DIMENSION_COPY } from "@/data/quick-tags";
import type { Dimension, Pet } from "@/lib/types";
import type { SeccionCamino } from "@/ui/v2/CaminoACasa";

export interface RasgoAnimalV2 {
  dimension: Dimension;
  titulo: string;
  nivel: number;
  descripcion: string;
}

export interface FilaSaludV2 {
  id: string;
  titulo: string;
  tono: "salvia" | "ambar" | "laguna";
}

export function seccionesFichaReales(): SeccionCamino[] {
  return [
    { id: "sec-porque", etiqueta: "Por qué encajan" },
    { id: "sec-historia", etiqueta: "Su historia" },
    { id: "sec-salud", etiqueta: "Salud" },
    { id: "sec-apadrinar", etiqueta: "Apadrinar" },
    { id: "sec-fundacion", etiqueta: "Su fundación" },
  ];
}

function descripcionNivelAnimal(d: Dimension, valor: number): string {
  const copia = PET_DIMENSION_COPY[d];
  if (valor <= 2) return copia.low;
  if (valor >= 4) return copia.high;
  return `${copia.label}: nivel ${valor} de 5`;
}

/** 3 tarjetas reales de rasgos del animal tomadas de su vector 5D. */
export function rasgosFichaAnimal(pet: Pick<Pet, "vector">): RasgoAnimalV2[] {
  const dims: ReadonlyArray<{ d: Dimension; titulo: string }> = [
    { d: "E", titulo: PET_DIMENSION_COPY.E.label },
    { d: "C", titulo: PET_DIMENSION_COPY.C.label },
    { d: "S", titulo: PET_DIMENSION_COPY.S.label },
  ];
  return dims.map(({ d, titulo }) => ({
    dimension: d,
    titulo,
    nivel: pet.vector[d],
    descripcion: descripcionNivelAnimal(d, pet.vector[d]),
  }));
}

/**
 * Filas de salud basadas exclusivamente en los campos reales de Pet (Mascota.tsx):
 * isVaccinated, isSterilized, requiresEnclosedYard y specialCondition.
 * Se omite "Desparasitada" porque no existe en la base de datos (FASE D3).
 */
export function filasSaludReales(
  pet: Pick<Pet, "isVaccinated" | "isSterilized" | "requiresEnclosedYard" | "specialCondition">,
): FilaSaludV2[] {
  const filas: FilaSaludV2[] = [
    {
      id: "vacunas",
      titulo: pet.isVaccinated ? "Vacunas al día" : "Vacunación en curso",
      tono: pet.isVaccinated ? "salvia" : "ambar",
    },
    {
      id: "esterilizacion",
      titulo: pet.isSterilized ? "Esterilizado(a)" : "Esterilización pendiente (obligatoria)",
      tono: pet.isSterilized ? "salvia" : "ambar",
    },
  ];
  if (pet.requiresEnclosedYard) {
    filas.push({ id: "patio", titulo: "Necesita patio cerrado", tono: "laguna" });
  }
  if (pet.specialCondition) {
    filas.push({ id: "condicion", titulo: pet.specialCondition, tono: "ambar" });
  }
  return filas;
}
