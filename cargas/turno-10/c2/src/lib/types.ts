/**
 * Tipos de dominio compartidos por toda la app.
 * Los valores en MAYÚSCULAS coinciden 1:1 con los CHECK de
 * supabase/migrations/0001_esquema_blindado_rls_rpc.sql. Si cambias uno aquí,
 * cámbialo también allá (y viceversa).
 */
import type { City } from "@/config/brand";

export type Dimension = "E" | "S" | "T" | "F" | "C";
export const DIMENSIONS: readonly Dimension[] = ["E", "S", "T", "F", "C"] as const;

/** Vector 5D en escala entera 1..5. */
export type Vector5D = Record<Dimension, number>;

export type Species = "PERRO" | "GATO";
export type Sex = "MACHO" | "HEMBRA";
export type PetSize = "PEQUENO" | "MEDIANO" | "GRANDE";
export type PetStatus =
  | "DISPONIBLE_ADOPCION"
  | "EN_RECUPERACION_APADRINABLE"
  | "URGENTE_HOGAR_PASO"
  | "EN_PROCESO"
  | "ADOPTADO";

export type HousingType = "APARTAMENTO" | "CASA" | "CASA_CON_PATIO";
export type ApplicationType = "ADOPCION" | "HOGAR_DE_PASO" | "APADRINAMIENTO";
export type TriageStatus = "FILTRO_VERDE" | "FILTRO_AMARILLO" | "FILTRO_ROJO";
export type ApplicationStatus = TriageStatus | "CONTACTADO" | "APROBADO" | "DESCARTADO";

export type DataSource = "SUPABASE" | "DEMO" | "PENDIENTE_LOCAL";

export interface Pet {
  id: string;
  name: string;
  species: Species;
  sex: Sex;
  size: PetSize;
  ageMonths: number;
  status: PetStatus;
  city: City;
  orgId: string;
  orgName: string;
  orgVerified: boolean;
  /** WhatsApp público de la fundación (formato 57XXXXXXXXXX) o null en modo demo. */
  orgWhatsapp: string | null;
  /** Canal oficial de apadrinamiento (Nequi/Daviplata) SOLO si la organización está verificada. */
  donationChannel: string | null;
  isSterilized: boolean;
  isVaccinated: boolean;
  specialCondition: string | null;
  story: string;
  photos: string[];
  /** Miniatura borrosa (<1 KB) para pintar algo al instante en 3G. */
  lqip: string | null;
  requiresEnclosedYard: boolean;
  acceptsRemoteSponsorship: boolean;
  vector: Vector5D;
  createdAt: string;
  source: DataSource;
}

export interface HousingContext {
  housingType: HousingType;
  isRented: boolean;
  hasLandlordPermission: boolean;
  hasSafetyNets: boolean;
}

export type RecommendedPath =
  | "ADOPCION_DIRECTA"
  | "REVISION_CUIDADOSA"
  | "HOGAR_DE_PASO_O_APADRINAR"
  | "APADRINAR";

/** Perfil del adoptante calculado en el navegador a partir de sus respuestas. */
export interface AdopterProfile {
  testVersion: string;
  fullName: string;
  whatsapp: string;
  city: City;
  housing: HousingContext;
  vector: Vector5D;
  /** Dimensiones que de verdad fueron medidas (no rellenadas por defecto). */
  measured: Dimension[];
  tags: string[];
  flags: string[];
  answers: Record<string, string>;
  recommendedPath: RecommendedPath;
  completedAt: string;
}

export interface ApplicationRecord {
  id: string;
  createdAt: string;
  type: ApplicationType;
  status: ApplicationStatus;
  petId: string;
  petName: string;
  petCity: City;
  petPhoto: string | null;
  petVector: Vector5D;
  petRequiresYard: boolean;
  petSpecies: Species;
  petSpecialCondition: string | null;
  applicantName: string;
  applicantWhatsapp: string;
  applicantCity: City;
  housing: HousingContext;
  answers: Record<string, string>;
  /** Alerta del Escudo (calculada en el servidor; nunca la ve el solicitante). */
  shieldFlag: boolean;
  shieldSeverity: string | null;
  /** A3 · SEG-02: entró cuando la mascota (40/24 h) o la plataforma (600/24 h) superaban su límite. Posible spam: revisar con calma. */
  spamSuspect: boolean;
  notes: string | null;
  source: DataSource;
}

export type FollowupMilestone = "DIA_3" | "DIA_15" | "DIA_30" | "DIA_90";

export interface Membership {
  userId: string;
  email: string | null;
  role: "ADMIN" | "CURADOR" | "ORG_EDITOR";
  orgId: string | null;
  orgName: string | null;
  orgVerified: boolean;
}

export interface OrganizationOption {
  id: string;
  name: string;
  city: City;
  verified: boolean;
}
