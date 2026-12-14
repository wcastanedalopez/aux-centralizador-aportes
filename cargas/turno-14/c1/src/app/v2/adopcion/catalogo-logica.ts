/**
 * S6 · D3 · Lógica pura del Catálogo V2 (ciudad única, orden por afinidad y razones reales).
 */
import type { City } from "@/config/brand";
import { PET_DIMENSION_COPY } from "@/data/quick-tags";
import { matchPetWithProfile, type MatchResult } from "@/lib/matching-engine";
import { textosParaAdoptante } from "@/lib/razones-adoptante";
import type { AdopterProfile, Pet, PetSize, Species } from "@/lib/types";

export type ModoCatalogoV2 = "adoptar" | "apadrinar";
export type FiltroEspecieV2 = "TODOS" | Species;
export type FiltroTamanoV2 = "TODOS" | PetSize;
export type FiltroEdadV2 = "TODOS" | "CACHORRO" | "ADULTO" | "SENIOR";

export interface FiltrosCatalogoV2 {
  modo: ModoCatalogoV2;
  especie: FiltroEspecieV2;
  tamano: FiltroTamanoV2;
  edad: FiltroEdadV2;
  soloHogarDePaso: boolean;
}

export const FILTROS_INICIALES_CATALOGO: FiltrosCatalogoV2 = {
  modo: "adoptar",
  especie: "TODOS",
  tamano: "TODOS",
  edad: "TODOS",
  soloHogarDePaso: false,
};

export interface ItemCatalogoV2 {
  pet: Pet;
  match: MatchResult;
  razones: string[];
}

export function clasificacionEdad(ageMonths: number): Exclude<FiltroEdadV2, "TODOS"> {
  if (ageMonths < 12) return "CACHORRO";
  if (ageMonths >= 84) return "SENIOR";
  return "ADULTO";
}

export function etiquetaTamanoAnimal(size: PetSize, sex: Pet["sex"]): string {
  const fem = sex === "HEMBRA";
  if (size === "PEQUENO") return fem ? "Pequeña" : "Pequeño";
  if (size === "MEDIANO") return fem ? "Mediana" : "Mediano";
  return "Grande";
}

/**
 * Hasta 2 chips de razones reales y seguras para el adoptante (D-021, D-034, D-056):
 * primero las fortalezas del motor (textosParaAdoptante) y, si faltan, rasgos reales
 * derivados del vector del animal en PET_DIMENSION_COPY. Jamás knockouts ni foundationMessage.
 */
export function razonesTarjetaAnimal(
  pet: Pick<Pet, "vector">,
  match: MatchResult,
  perfil: Pick<AdopterProfile, "flags">,
): string[] {
  const seguras = textosParaAdoptante(match, perfil).fortalezas;
  const chips: string[] = [];
  for (const f of seguras) {
    if (chips.length < 2 && !chips.includes(f)) chips.push(f);
  }
  if (chips.length < 2) {
    const respaldos = [
      pet.vector.E <= 2 ? PET_DIMENSION_COPY.E.low : pet.vector.E >= 4 ? PET_DIMENSION_COPY.E.high : null,
      pet.vector.S <= 2 ? PET_DIMENSION_COPY.S.low : null,
      pet.vector.T <= 2 ? PET_DIMENSION_COPY.T.low : null,
      pet.vector.C >= 4 ? PET_DIMENSION_COPY.C.high : null,
    ].filter((x): x is string => Boolean(x));
    for (const r of respaldos) {
      if (chips.length < 2 && !chips.includes(r)) chips.push(r);
    }
  }
  return chips;
}

/**
 * Filtra y ordena el catálogo V2:
 * - SIEMPRE muestra en `items` únicamente animales de `ciudad` (HANDOFF §9, FASE D3).
 * - Ordena de mayor a menor `match.score` (con desempate estable por fecha/nombre).
 * - En `?modo=apadrinar`, informa cuántos casos aceptan padrinos a distancia en la otra
 *   ciudad para ofrecer el botón de puente sin mezclar ciudades en la grilla activa.
 */
export function evaluarCatalogoV2(
  pets: readonly Pet[],
  ciudad: City,
  perfil: AdopterProfile,
  filtros: FiltrosCatalogoV2,
): { items: ItemCatalogoV2[]; cantidadPuenteOtraCiudad: number } {
  const activos = pets.filter((p) => p.status !== "ADOPTADO");
  const pasaModo = (p: Pet) => {
    if (filtros.soloHogarDePaso) return p.status === "URGENTE_HOGAR_PASO";
    if (filtros.modo === "apadrinar") return p.status !== "DISPONIBLE_ADOPCION";
    return p.status === "DISPONIBLE_ADOPCION" || p.status === "URGENTE_HOGAR_PASO";
  };
  const pasaFiltros = (p: Pet) => {
    if (!pasaModo(p)) return false;
    if (filtros.especie !== "TODOS" && p.species !== filtros.especie) return false;
    if (filtros.tamano !== "TODOS" && p.size !== filtros.tamano) return false;
    if (filtros.edad !== "TODOS" && clasificacionEdad(p.ageMonths) !== filtros.edad) return false;
    return true;
  };

  const items = activos
    .filter((p) => p.city === ciudad && pasaFiltros(p))
    .map((pet) => {
      const match = matchPetWithProfile(pet, perfil);
      return { pet, match, razones: razonesTarjetaAnimal(pet, match, perfil) };
    })
    .sort((a, b) => b.match.score - a.match.score || a.pet.name.localeCompare(b.pet.name, "es"));

  const cantidadPuenteOtraCiudad =
    filtros.modo === "apadrinar"
      ? activos.filter((p) => p.city !== ciudad && p.acceptsRemoteSponsorship && p.status !== "DISPONIBLE_ADOPCION").length
      : 0;

  return { items, cantidadPuenteOtraCiudad };
}
