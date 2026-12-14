/**
 * ============================================================================
 *  MOTOR DE EMPAREJAMIENTO ÉTICO 5D  ·  [E, S, T, F, C]
 * ============================================================================
 *  Capa 1 · Reglas duras (knock-outs éticos): banderas BLOQUEO del test,
 *           arriendo sin permiso y riesgo para niños/otras mascotas.
 *  Capa 2 · Distancia psicométrica asimétrica por dimensión:
 *    E (energía)  -> SIMÉTRICA: penaliza ambos extremos desajustados.
 *    S, T, F      -> CAPACIDAD: solo penaliza si el animal exige MÁS de lo que
 *                    el humano ofrece (humano >= animal = 100%).
 *    C (hogar)    -> REQUISITO INVERSO: la complejidad del hogar humano
 *                    (niños, otras mascotas) NO puede superar la sociabilidad
 *                    del animal. Hogar sereno (C=1) es apto para cualquiera.
 *
 *  🐞 Corrección de auditoría (CRÍTICO): la versión anterior calculaba
 *  calcCapacityScore(5 - pet.sociability, adopter.C), lo que daba 100% a un
 *  gato tímido (sociabilidad 1) en un hogar con niños pequeños (C=5) y
 *  penalizaba al hogar santuario ideal (C=1). Ver pruebas de borde en
 *  matching-engine.test.ts.
 *
 *  Pesos, umbrales y penalizaciones viven en src/data/psychometric-test.json
 *  (sección "matching") para que la Psicóloga los calibre sin tocar código.
 * ============================================================================
 */
import testData from "@/data/psychometric-test.json";
import type { AdopterProfile, Dimension, HousingContext, Pet, TriageStatus, Vector5D } from "@/lib/types";
import { DIMENSIONS } from "@/lib/types";

export interface MatchingConfig {
  weights: Record<Dimension, number>;
  thresholds: { green: number; yellow: number };
  penaltyPerPoint: Record<Dimension, number>;
  yardInApartmentPenalty: number;
  specialNeedsOpennessBonus: number;
  householdKnockoutGap: number;
}

export const DEFAULT_MATCHING_CONFIG: MatchingConfig = testData.matching as MatchingConfig;

type FlagSeverity = "BLOQUEO" | "REDIRECCION" | "ALERTA";
interface FlagDefinition {
  severity: FlagSeverity;
  adopterMessage: string;
  foundationMessage: string;
}
export const FLAG_DEFINITIONS = testData.flags as Record<string, FlagDefinition>;

export interface MatchPetInput {
  vector: Vector5D;
  species: Pet["species"];
  requiresEnclosedYard: boolean;
  specialCondition: string | null;
}

export interface MatchAdopterInput {
  vector: Vector5D;
  housing: HousingContext;
  flags: string[];
  tags: string[];
}

export interface MatchResult {
  score: number;
  status: TriageStatus;
  dimensionScores: Record<Dimension, number>;
  strengths: string[];
  alerts: string[];
  knockouts: string[];
  /** Si true, la vía ética recomendada es hogar de paso o apadrinamiento. */
  redirectSuggested: boolean;
}

/** Fuerza un valor a entero 1..5 (defensa ante datos corruptos o manipulados). */
export function clampLevel(value: unknown, fallback = 3): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(5, Math.max(1, Math.round(n)));
}

export function sanitizeVector(v: Partial<Record<Dimension, unknown>> | null | undefined): Vector5D {
  return {
    E: clampLevel(v?.E),
    S: clampLevel(v?.S),
    T: clampLevel(v?.T),
    F: clampLevel(v?.F),
    C: clampLevel(v?.C),
  };
}

function capacityScore(petDemand: number, humanCapacity: number, penaltyPerPoint: number): number {
  if (humanCapacity >= petDemand) return 100;
  return Math.max(0, 100 - (petDemand - humanCapacity) * penaltyPerPoint);
}

export function calculateEthicalMatch(
  pet: MatchPetInput,
  adopter: MatchAdopterInput,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG,
): MatchResult {
  const p = sanitizeVector(pet.vector);
  const h = sanitizeVector(adopter.vector);
  const strengths: string[] = [];
  const alerts: string[] = [];
  const knockouts: string[] = [];
  let redirectSuggested = false;

  // ---------------- CAPA 1: REGLAS DURAS -----------------------------------
  for (const flag of adopter.flags) {
    const def = FLAG_DEFINITIONS[flag];
    if (!def) continue;
    if (def.severity === "BLOQUEO") knockouts.push(def.foundationMessage);
    else if (def.severity === "REDIRECCION") {
      redirectSuggested = true;
      alerts.push(def.foundationMessage);
    } else alerts.push(def.foundationMessage);
  }

  if (adopter.housing.isRented && !adopter.housing.hasLandlordPermission) {
    const msg = FLAG_DEFINITIONS.SIN_PERMISO_VIVIENDA?.foundationMessage ?? "Arriendo sin permiso del propietario.";
    if (!knockouts.includes(msg)) knockouts.push(msg);
  }

  const householdGap = h.C - p.C;
  if (householdGap >= config.householdKnockoutGap) {
    knockouts.push(
      `Riesgo de seguridad: el hogar tiene niños pequeños u otras mascotas (complejidad ${h.C}/5) y el animal solo tolera un entorno de ${p.C}/5.`,
    );
  }

  // ---------------- CAPA 2: DISTANCIA PSICOMÉTRICA --------------------------
  const pen = config.penaltyPerPoint;
  const energyGap = Math.abs(p.E - h.E);
  const dimensionScores: Record<Dimension, number> = {
    E: Math.max(0, 100 - energyGap * pen.E),
    S: capacityScore(p.S, h.S, pen.S),
    T: capacityScore(p.T, h.T, pen.T),
    F: capacityScore(p.F, h.F, pen.F),
    C: h.C <= p.C ? 100 : Math.max(0, 100 - (h.C - p.C) * pen.C),
  };

  if (energyGap >= 2) {
    alerts.push(
      p.E > h.E
        ? `El animal tiene mucha más energía (${p.E}/5) que el ritmo del hogar (${h.E}/5): necesitará paseos largos diarios.`
        : `El hogar es mucho más activo (${h.E}/5) que el animal (${p.E}/5): respetar su necesidad de calma.`,
    );
  } else if (energyGap === 0) strengths.push("Ritmo de energía idéntico entre el hogar y el animal.");

  if (dimensionScores.S < 70) alerts.push("El animal necesita compañía y el hogar pasa muchas horas fuera.");
  else if (h.S >= p.S && p.S >= 4) strengths.push("Excelente presencia en casa para un animal que necesita compañía.");

  if (dimensionScores.T < 70) alerts.push("El animal requiere manejo paciente o experiencia y el hogar busca un animal ya educado.");
  else if (h.T >= 4) strengths.push("Alta paciencia para la adaptación (regla 3-3-3).");

  if (dimensionScores.F < 70) alerts.push("El presupuesto declarado podría no cubrir los cuidados médicos de este caso.");
  else if (p.F >= 4) strengths.push("Holgura económica suficiente para sus cuidados especiales.");

  if (dimensionScores.C < 100 && householdGap < config.householdKnockoutGap) {
    alerts.push("El hogar tiene más movimiento (niños/mascotas) del que el animal prefiere: presentación gradual obligatoria.");
  } else if (h.C === 1 && p.C <= 2) strengths.push("Hogar sereno: ideal para un animal tímido o que prefiere ser único.");

  let score =
    dimensionScores.E * config.weights.E +
    dimensionScores.S * config.weights.S +
    dimensionScores.T * config.weights.T +
    dimensionScores.F * config.weights.F +
    dimensionScores.C * config.weights.C;

  if (pet.requiresEnclosedYard && adopter.housing.housingType !== "CASA_CON_PATIO") {
    score -= config.yardInApartmentPenalty;
    alerts.push("Este animal necesita patio o solar cerrado; el hogar no lo tiene.");
  }

  if (pet.species === "GATO" && adopter.housing.housingType === "APARTAMENTO" && !adopter.housing.hasSafetyNets) {
    alerts.push("Compromiso previo a la entrega: instalar mallas en ventanas y balcones.");
  }

  const isSpecialNeeds = p.F >= 4 || Boolean(pet.specialCondition);
  if (isSpecialNeeds && adopter.tags.includes("ABIERTO_CASOS_ESPECIALES")) {
    score += config.specialNeedsOpennessBonus;
    strengths.push("Apertura explícita a animales con condición especial.");
  }

  let finalScore = Math.round(Math.min(100, Math.max(0, score)));

  let status: TriageStatus;
  if (knockouts.length > 0) {
    status = "FILTRO_ROJO";
    finalScore = Math.min(finalScore, 25);
  } else if (finalScore >= config.thresholds.green && alerts.length === 0) {
    status = "FILTRO_VERDE";
  } else if (finalScore >= config.thresholds.yellow) {
    status = "FILTRO_AMARILLO";
  } else {
    status = "FILTRO_ROJO";
  }

  return { score: finalScore, status, dimensionScores, strengths, alerts, knockouts, redirectSuggested };
}

/** Atajo: cruza un Pet de catálogo con el perfil completo del adoptante. */
export function matchPetWithProfile(pet: Pet, profile: Pick<AdopterProfile, "vector" | "housing" | "flags" | "tags">): MatchResult {
  return calculateEthicalMatch(
    { vector: pet.vector, species: pet.species, requiresEnclosedYard: pet.requiresEnclosedYard, specialCondition: pet.specialCondition },
    { vector: profile.vector, housing: profile.housing, flags: profile.flags, tags: profile.tags },
  );
}

export function emptyVector(level = 3): Vector5D {
  return DIMENSIONS.reduce((acc, d) => ({ ...acc, [d]: level }), {} as Vector5D);
}
