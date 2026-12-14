/**
 * EXPEDIENTE DEL ANIMAL · lógica compartida por la V1 (PetQuickTagger) y la V2 (PublicarV2).
 * S7 · D4 la extrajo del componente SIN cambiar su comportamiento.
 *
 * Flujo Local-First: al guardar, el expediente y sus fotos comprimidas entran a la bóveda IndexedDB del
 * celular (savePetToOutbox) y se suben solos cuando hay señal. La ciudad NO se escoge: es la de la
 * organización (evita errores). El borrador de texto va a safe-storage; las fotos, nunca a localStorage.
 */
import { CITY_INFO } from "@/config/brand";
import { QUICK_TAGS } from "@/data/quick-tags";
import type { PetDraft } from "@/lib/supabase-service";
import type { City } from "@/config/brand";
import type { Membership, OrganizationOption, PetSize, PetStatus, Sex, Species, Vector5D } from "@/lib/types";

export const MAX_FOTOS = 3;
export const CLAVE_BORRADOR = "borrador-expediente-v1";

export const ETAPAS_EDAD = [
  { label: "Cachorro", months: 4 },
  { label: "Joven (1-2 a)", months: 18 },
  { label: "Adulto (3-6 a)", months: 48 },
  { label: "Senior (7+ a)", months: 96 },
] as const;

export interface BorradorTexto {
  name: string;
  species: Species;
  sex: Sex;
  size: PetSize;
  ageMonths: number;
  status: PetStatus;
  isSterilized: boolean;
  isVaccinated: boolean;
  tags: string[];
  vector: Vector5D;
  customStory: string;
  orgId: string;
}

export const BORRADOR_VACIO: BorradorTexto = {
  name: "",
  species: "PERRO",
  sex: "HEMBRA",
  size: "MEDIANO",
  ageMonths: 18,
  status: "DISPONIBLE_ADOPCION",
  isSterilized: true,
  isVaccinated: true,
  tags: [],
  vector: { E: 3, S: 3, T: 2, F: 2, C: 3 },
  customStory: "",
  orgId: "",
};

/** Activa o desactiva una etiqueta rápida. Al activar, fija las dimensiones que indica `sets` (desactivar no las restaura). */
export function alternarEtiqueta(prev: BorradorTexto, id: string): BorradorTexto {
  const active = prev.tags.includes(id);
  const tags = active ? prev.tags.filter((t) => t !== id) : [...prev.tags, id];
  const tag = QUICK_TAGS.find((t) => t.id === id);
  const vector = !active && tag?.sets ? { ...prev.vector, ...tag.sets } : prev.vector;
  return { ...prev, tags, vector };
}

/** Historia que se escribe sola. `ciudad` es la etiqueta de la ciudad de la organización (o null). */
export function historiaAutomatica(d: BorradorTexto, ciudad: string | null): string {
  const name = d.name.trim() || (d.species === "PERRO" ? "Este peludo" : "Esta michi");
  const stage = d.ageMonths <= 6 ? "cachorro" : d.ageMonths <= 24 ? "joven" : d.ageMonths <= 72 ? "adulto" : "senior";
  const traits = QUICK_TAGS.filter((t) => d.tags.includes(t.id) && t.category !== "salud").map((t) => t.label.toLowerCase());
  const need =
    d.status === "DISPONIBLE_ADOPCION"
      ? "está listo para una familia definitiva"
      : d.status === "URGENTE_HOGAR_PASO"
        ? "necesita con urgencia un hogar de paso"
        : "está en recuperación y busca padrinos";
  return `${name} es un ${d.species === "PERRO" ? "perro" : "gato"} ${stage} rescatado en ${ciudad ?? "nuestra ciudad"} que ${need}.${
    traits.length ? ` Se caracteriza por: ${traits.join(", ")}.` : ""
  } ${d.isSterilized ? "Se entrega esterilizado." : "Se entrega con compromiso de esterilización."} ${d.isVaccinated ? "Vacunas al día." : "Vacunación en curso."}`;
}

export function etiquetaCiudad(org: OrganizationOption | null): string | null {
  return org ? CITY_INFO[org.city].label : null;
}

/** El expediente que entra a la bandeja de salida. `id` lo genera quien guarda (newId). */
export function armarBorradorAnimal(d: BorradorTexto, org: OrganizationOption, id: string): PetDraft {
  const healthTags = QUICK_TAGS.filter((t) => d.tags.includes(t.id) && t.category === "salud").map((t) => t.label);
  const requiresYard = QUICK_TAGS.some((t) => d.tags.includes(t.id) && t.requiresYard);
  return {
    id,
    orgId: org.id,
    orgName: org.name,
    name: d.name.trim().slice(0, 40),
    species: d.species,
    sex: d.sex,
    size: d.size,
    ageMonths: d.ageMonths,
    status: d.status,
    city: org.city,
    isSterilized: d.isSterilized,
    isVaccinated: d.isVaccinated,
    specialCondition: healthTags.length ? healthTags.join(" · ") : null,
    story: (d.customStory.trim() || historiaAutomatica(d, etiquetaCiudad(org))).slice(0, 600),
    requiresEnclosedYard: requiresYard,
    acceptsRemoteSponsorship: true,
    vector: d.vector,
    tags: d.tags,
  };
}

export function puedeGuardarAnimal(d: BorradorTexto, org: OrganizationOption | null, guardando: boolean, progreso: string | null): boolean {
  return Boolean(org && d.name.trim().length >= 2 && !guardando && !progreso);
}

/**
 * Organizacion elegida en la V2. El ORG_EDITOR siempre publica en la suya (la de su membresia); si la lista de
 * organizaciones no la trae, se usan el id y el nombre de la membresia (la ciudad real la fija la base de datos
 * por el id). La curaduria elige con el selector. La V1 no usa esta funcion.
 */
export function organizacionElegida(args: {
  orgs: OrganizationOption[];
  membership: Pick<Membership, "role" | "orgId" | "orgName"> & Partial<Pick<Membership, "orgVerified">>;
  orgIdBorrador: string;
  ciudadRespaldo: City;
}): OrganizationOption | null {
  const { orgs, membership, orgIdBorrador, ciudadRespaldo } = args;
  if (membership.role === "ORG_EDITOR" && membership.orgId) {
    const propia = orgs.find((o) => o.id === membership.orgId);
    if (propia) return propia;
    return { id: membership.orgId, name: membership.orgName ?? "Tu organización", city: ciudadRespaldo, verified: membership.orgVerified ?? true };
  }
  return orgs.find((o) => o.id === orgIdBorrador) ?? null;
}
