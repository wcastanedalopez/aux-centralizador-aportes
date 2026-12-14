/**
 * BORRADOR Y CONTEXTO COMPARTIDOS DEL TEST PSICOMÉTRICO (V1 y V2 · S6 · D3 · D-031).
 * Mantiene en un único módulo puro las opciones de vivienda, los textos de
 * "Antes de empezar", la persistencia en safe-storage, la resolución del nombre
 * opcional y el barajado determinístico por semilla para que la V1 y la V2
 * guarden exactamente los mismos datos.
 */
import type { City } from "@/config/brand";
import { buildAdopterProfile, shuffledOptions, type TestOption, type TestQuestion } from "@/lib/psychometrics";
import { readJSON, removeKey, STORAGE_KEYS, writeJSON } from "@/lib/safe-storage";
import type { AdopterProfile, HousingType } from "@/lib/types";

export const MAX_LARGO_NOMBRE_ADOPTANTE = 60;
export const NOMBRE_ADOPTANTE_POR_DEFECTO = "Adoptante";

export interface WizardDraft {
  step: number;
  answers: Record<string, string>;
  fullName: string;
  city: City | null;
  housingType: HousingType | null;
  hasSafetyNets: boolean;
  seed: number;
}

export interface OpcionVivienda {
  id: HousingType;
  /** Etiqueta con emoji tal como la muestra la V1. */
  label: string;
  /** Nombre limpio sin emoji para la V2 (HANDOFF §3). */
  nombre: string;
  hint: string;
}

export const OPCIONES_VIVIENDA: readonly OpcionVivienda[] = [
  { id: "APARTAMENTO", label: "🏢 Apartamento", nombre: "Apartamento", hint: "Sin patio propio" },
  { id: "CASA", label: "🏠 Casa", nombre: "Casa", hint: "Sin patio cerrado" },
  { id: "CASA_CON_PATIO", label: "🌳 Casa con patio", nombre: "Casa con patio", hint: "Patio o solar cerrado" },
];

export const TEXTOS_ANTES_DE_EMPEZAR = {
  etapa: "Antes de empezar",
  titulo: "Descubre qué compañero encaja con tu vida",
  introAntes: "No hay respuestas buenas ni malas: responde lo que ",
  introEnfasis: "de verdad",
  introDespues: " pasa en tu día a día. Así protegemos al animal y a ti.",
  nombreEtiqueta: "¿Cómo te llamamos?",
  nombrePlaceholder: "Tu nombre o apodo",
  ciudadEtiqueta: "¿Dónde vives?",
  viviendaEtiqueta: "¿Cómo es tu vivienda?",
  mallasPregunta: "¿Tienes (o instalarías) mallas en ventanas y balcones? Importante para gatos.",
  mallasSi: "SÍ",
  mallasNo: "AÚN NO",
  empezar: "Empezar las 7 situaciones",
} as const;

export function nuevoBorradorTest(city: City | null, seed = Math.floor(Math.random() * 2 ** 31)): WizardDraft {
  return {
    step: 0,
    answers: {},
    fullName: "",
    city,
    housingType: null,
    hasSafetyNets: false,
    seed,
  };
}

export function leerBorradorTest(initialCity: City | null): WizardDraft {
  const saved = readJSON<WizardDraft | null>(STORAGE_KEYS.wizardDraft, null);
  return saved && typeof saved.step === "number" && saved.answers ? saved : nuevoBorradorTest(initialCity);
}

export function guardarBorradorTest(draft: WizardDraft): void {
  writeJSON(STORAGE_KEYS.wizardDraft, draft);
}

export function limpiarBorradorTest(): void {
  removeKey(STORAGE_KEYS.wizardDraft);
}

export function contextoTestListo(draft: Pick<WizardDraft, "city" | "housingType">): boolean {
  return draft.city !== null && draft.housingType !== null;
}

export function nombreParaPerfil(raw: string): string {
  // Idéntico a la V1 (`draft.fullName || "Adoptante"`): buildAdopterProfile hace el trim después.
  return raw || NOMBRE_ADOPTANTE_POR_DEFECTO;
}

export function construirPerfilDesdeBorrador(draft: WizardDraft): AdopterProfile | null {
  if (!draft.city || !draft.housingType) return null;
  return buildAdopterProfile({
    fullName: nombreParaPerfil(draft.fullName),
    whatsapp: "",
    city: draft.city,
    housingType: draft.housingType,
    hasSafetyNets: draft.hasSafetyNets,
    answers: draft.answers,
  });
}

export function opcionesBarajadasParaPregunta(q: TestQuestion, seed: number): TestOption[] {
  return shuffledOptions(q, seed);
}
