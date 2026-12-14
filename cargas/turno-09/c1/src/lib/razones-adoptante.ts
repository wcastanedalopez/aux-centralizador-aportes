/**
 * ============================================================================
 *  LO QUE EL ADOPTANTE VE DE SU COMPATIBILIDAD  ·  S4 · D-021
 * ============================================================================
 *  El motor 5D (matching-engine.ts) devuelve textos para DOS públicos:
 *   - `knockouts` y las alertas que salen de banderas usan el `foundationMessage`
 *     del test ("Rechaza la esterilización…"): son para la FUNDACIÓN (panel).
 *   - Cada bandera tiene además un `adopterMessage`, escrito por la Psicóloga
 *     para la PERSONA.
 *  Esta función pura filtra lo que puede ver el adoptante. No cambia el motor
 *  ni el resultado (la fundación sigue viendo `match` completo) ni ningún texto
 *  del test (siguen PENDIENTE VALIDACIÓN PSICÓLOGA).
 * ============================================================================
 */
import { FLAG_DEFINITIONS, type MatchResult } from "@/lib/matching-engine";
import type { AdopterProfile } from "@/lib/types";

export interface TextosParaAdoptante {
  /** Fortalezas del emparejamiento (`match.strengths`). */
  fortalezas: string[];
  /** Alertas del motor que NO vienen de banderas (energía, compañía, patio, mallas…). */
  aTenerEnCuenta: string[];
  /** `adopterMessage` de cada bandera del perfil, sin repetir, en el orden del perfil. */
  mensajesBanderas: string[];
}

export type MatchParaAdoptante = Pick<MatchResult, "strengths" | "alerts" | "knockouts">;

/** Todos los textos del test escritos para la fundación. */
const MENSAJES_FUNDACION: ReadonlySet<string> = new Set(Object.values(FLAG_DEFINITIONS).map((d) => d.foundationMessage));

/** true si el texto es un foundationMessage de alguna bandera. */
export function esTextoParaFundacion(texto: string): boolean {
  return MENSAJES_FUNDACION.has(texto);
}

/** Alertas del motor que puede ver el adoptante: nunca un knock-out ni un foundationMessage. */
function alertasDelMotor(match: MatchParaAdoptante): string[] {
  const knockouts = new Set(match.knockouts);
  return match.alerts.filter((a) => !knockouts.has(a) && !esTextoParaFundacion(a));
}

export function textosParaAdoptante(match: MatchParaAdoptante, perfil: Pick<AdopterProfile, "flags">): TextosParaAdoptante {
  const mensajesBanderas: string[] = [];
  for (const f of perfil.flags) {
    const d = FLAG_DEFINITIONS[f];
    if (d && !mensajesBanderas.includes(d.adopterMessage)) mensajesBanderas.push(d.adopterMessage);
  }
  return { fortalezas: [...match.strengths], aTenerEnCuenta: alertasDelMotor(match), mensajesBanderas };
}

export interface PistaParaAdoptante {
  texto: string;
  tipo: "aviso" | "fortaleza";
}

/** Pista de una línea para la tarjeta del catálogo: sin bloqueos ni alertas de banderas. */
export function pistaParaAdoptante(match: MatchParaAdoptante): PistaParaAdoptante | null {
  const aviso = alertasDelMotor(match)[0];
  if (aviso) return { texto: aviso, tipo: "aviso" };
  const fortaleza = match.strengths[0];
  return fortaleza ? { texto: fortaleza, tipo: "fortaleza" } : null;
}
