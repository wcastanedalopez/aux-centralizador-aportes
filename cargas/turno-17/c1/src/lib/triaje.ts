/**
 * LÓGICA DEL SEMÁFORO DE TRIAJE · compartida por la V1 (FoundationTriageDashboard) y la V2 (Fundación).
 * S7 · D4 la extrajo del componente SIN cambiar su comportamiento.
 *
 * Seguridad psicométrica: el puntaje se RE-CALCULA aquí, en el celular de la fundación, a partir de los
 * IDs de respuesta guardados. Si el navegador del solicitante envió un estado distinto (manipulación),
 * se muestra la alerta y se usa el recalculado.
 */
import { calculateEthicalMatch, type MatchResult } from "@/lib/matching-engine";
import { computePsychometrics, QUESTIONS } from "@/lib/psychometrics";
import type { ApplicationRecord, ApplicationStatus, FollowupMilestone, HousingContext, TriageStatus } from "@/lib/types";

export type Bandeja = "VERDE" | "AMARILLO" | "ROJO" | "GESTIONADOS";
export const GESTIONADOS: readonly ApplicationStatus[] = ["CONTACTADO", "APROBADO", "DESCARTADO"];
export const HITOS_333: ReadonlyArray<{ id: FollowupMilestone; label: string }> = [
  { id: "DIA_3", label: "Día 3" },
  { id: "DIA_15", label: "Día 15" },
  { id: "DIA_30", label: "Día 30" },
  { id: "DIA_90", label: "Día 90" },
];

export interface Evaluated {
  app: ApplicationRecord;
  match: MatchResult;
  triage: TriageStatus;
  tampered: boolean;
  /** Menos respuestas que preguntas vigentes: nunca puede ser Verde (QA-01). */
  incomplete: boolean;
  answeredCount: number;
  /** Vivienda usada en el cálculo: la de la respuesta q4; el payload solo es respaldo (QA-02). */
  housing: HousingContext;
  tags: string[];
  vector: ReturnType<typeof computePsychometrics>["vector"];
}

export function evaluate(app: ApplicationRecord): Evaluated {
  const psy = computePsychometrics(app.answers);
  const housing: HousingContext = psy.housingFromAnswers ? { ...app.housing, ...psy.housingFromAnswers } : app.housing;
  const match = calculateEthicalMatch(
    { vector: app.petVector, species: app.petSpecies, requiresEnclosedYard: app.petRequiresYard, specialCondition: app.petSpecialCondition },
    { vector: psy.vector, housing, flags: psy.flags, tags: psy.tags },
  );
  const incomplete = psy.answeredCount < QUESTIONS.length;
  let triage = match.status;
  // Test incompleto: tope en Amarillo (un Rojo se mantiene Rojo; nunca se suaviza).
  if (incomplete && triage === "FILTRO_VERDE") triage = "FILTRO_AMARILLO";
  if (app.shieldFlag) triage = "FILTRO_ROJO";
  const sentStatus = GESTIONADOS.includes(app.status) ? null : app.status;
  const tampered = sentStatus !== null && !app.shieldFlag && sentStatus !== match.status;
  return { app, match, triage, tampered, incomplete, answeredCount: psy.answeredCount, housing, tags: psy.tags, vector: psy.vector };
}

export function bandejaDe(e: Evaluated): Bandeja {
  if (GESTIONADOS.includes(e.app.status)) return "GESTIONADOS";
  return e.triage === "FILTRO_VERDE" ? "VERDE" : e.triage === "FILTRO_AMARILLO" ? "AMARILLO" : "ROJO";
}

export function contarBandejas(lista: readonly Evaluated[]): Record<Bandeja, number> {
  const c: Record<Bandeja, number> = { VERDE: 0, AMARILLO: 0, ROJO: 0, GESTIONADOS: 0 };
  lista.forEach((e) => c[bandejaDe(e)]++);
  return c;
}

/** D-029 · "Hoy": solo cifras reales de listApplications. Nuevas = lo que aún no se gestionó. */
export function resumenHoy(c: Record<Bandeja, number>): { nuevas: number; enVerde: number } {
  return { nuevas: c.VERDE + c.AMARILLO + c.ROJO, enVerde: c.VERDE };
}

/** Etiqueta del botón de WhatsApp según el semáforo (la misma de la V1). */
export function accionWhatsApp(triage: TriageStatus): string {
  return triage === "FILTRO_VERDE" ? "Citar a videollamada" : triage === "FILTRO_AMARILLO" ? "Preguntar la salvedad" : "Redirigir a apadrinar";
}

/** Escribir por WhatsApp marca CONTACTADO solo si no está gestionada y no es Rojo (regla de la V1). */
export function marcaContactadoAlEscribir(app: ApplicationRecord, triage: TriageStatus): boolean {
  return !GESTIONADOS.includes(app.status) && triage !== "FILTRO_ROJO";
}

/** QA-04: abrir el acta NO cambia el estado. Solo register_contract (acta firmada) marca APROBADO. */
export function puedeAbrirActa(app: ApplicationRecord, triage: TriageStatus): boolean {
  return app.status !== "APROBADO" && triage !== "FILTRO_ROJO";
}

export function puedeVerActa(app: ApplicationRecord): boolean {
  return app.status === "APROBADO";
}
