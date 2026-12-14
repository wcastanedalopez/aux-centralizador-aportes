/**
 * S6 · D3 · Lógica pura del Test V2 y la variante Pausa (D-025, D-031).
 */
import type { City } from "@/config/brand";
import { FLAG_DEFINITIONS } from "@/lib/matching-engine";
import { DIMENSION_LABELS, QUESTIONS, renderScenario, type TestOption, type TestQuestion } from "@/lib/psychometrics";
import type { AdopterProfile, Dimension } from "@/lib/types";

/** Texto de una barra del perfil (mismo criterio que DimensionBars de la V1: ≥ 4 alto, ≤ 2 bajo, si no "Punto medio"). */
export function textoNivelDimension(d: Dimension, valor: number): string {
  if (valor >= 4) return DIMENSION_LABELS[d].high;
  if (valor <= 2) return DIMENSION_LABELS[d].low;
  return "Punto medio";
}

export const ANCHO_ATAJOS_TEST = 1024;

export interface ContextoAtajoTest {
  paso: number;
  total: number;
  anchoVentana: number;
  cantidadOpciones: number;
  haySeleccion: boolean;
  enCampoEditable: boolean;
  dialogoAbierto: boolean;
  conModificador: boolean;
}

export type AccionAtajoTest = { tipo: "elegir"; indice: number } | { tipo: "continuar" } | null;

export function etiquetaBotonTest(paso: number, total: number, haySeleccion: boolean): string {
  if (!haySeleccion) return "Elige una opción";
  return paso >= total ? "Ver mi resultado" : "Continuar";
}

/**
 * Atajos 1–4 y Enter limitados estrictamente a las situaciones 1..total del test
 * y desde 1024 px de ancho (HANDOFF §5, FASE D3).
 */
export function accionTecladoTest(tecla: string, ctx: ContextoAtajoTest): AccionAtajoTest {
  if (ctx.conModificador || ctx.enCampoEditable || ctx.dialogoAbierto) return null;
  if (ctx.anchoVentana < ANCHO_ATAJOS_TEST) return null;
  if (ctx.paso < 1 || ctx.paso > ctx.total) return null;

  if (tecla === "1" || tecla === "2" || tecla === "3" || tecla === "4") {
    const indice = Number(tecla) - 1;
    return indice >= 0 && indice < ctx.cantidadOpciones ? { tipo: "elegir", indice } : null;
  }
  if (tecla === "Enter" && ctx.haySeleccion) {
    return { tipo: "continuar" };
  }
  return null;
}

export function textoEscucharSituacion(q: TestQuestion, ciudad: City, opciones: readonly TestOption[]): string {
  const escenario = renderScenario(q, ciudad);
  const lista = opciones.map((o, i) => `Opción ${i + 1}: ${o.text}`).join(". ");
  return `${q.title}. ${escenario} ${lista}`;
}

export interface IdeaHogar {
  dimension: Dimension;
  texto: string;
}

/**
 * "Tu hogar, en tres ideas": resume 3 dimensiones reales medidas del perfil
 * usando los textos de DIMENSION_LABELS de psychometric-test.json.
 */
export function ideasDelHogar(perfil: Pick<AdopterProfile, "vector">): IdeaHogar[] {
  const orden: readonly Dimension[] = ["C", "E", "F", "S", "T"];
  const describir = (d: Dimension): string => {
    const v = perfil.vector[d];
    const info = DIMENSION_LABELS[d];
    if (v >= 4) return info.high;
    if (v <= 2) return info.low;
    return `${info.label}: punto medio`;
  };
  return orden.slice(0, 3).map((d) => ({ dimension: d, texto: describir(d) }));
}

export function esRutaPausa(perfil: Pick<AdopterProfile, "recommendedPath">): boolean {
  return perfil.recommendedPath === "APADRINAR";
}

export interface MotivoPausa {
  bandera: string;
  titulo: string;
  mensaje: string;
}

function tituloParaBandera(bandera: string): string {
  if (bandera === "SIN_PERMISO_VIVIENDA") return "Vivienda";
  for (const q of QUESTIONS) {
    if (q.options.some((o) => o.flags.includes(bandera))) return q.title;
  }
  return "Vivienda";
}

/**
 * Motivos mostrados en Pausa (D-025): exclusivamente el adopterMessage real de
 * cada bandera del perfil (jamás un foundationMessage).
 */
export function motivosPausa(perfil: Pick<AdopterProfile, "flags">): MotivoPausa[] {
  const vistos = new Set<string>();
  const salida: MotivoPausa[] = [];
  for (const bandera of perfil.flags) {
    const def = FLAG_DEFINITIONS[bandera];
    if (!def || vistos.has(def.adopterMessage)) continue;
    vistos.add(def.adopterMessage);
    salida.push({
      bandera,
      titulo: tituloParaBandera(bandera),
      mensaje: def.adopterMessage,
    });
  }
  return salida;
}
