/**
 * TIPOS DE SOLICITUD PERMITIDOS (S2 · DOM-02, decisión de la Psicóloga).
 *
 * Quien tenga una bandera BLOQUEO "de bienestar" SOLO puede apadrinar: ni adoptar
 * ni ser hogar de paso, porque las dos implican tener al animal en casa.
 *
 * Clasificación de DOM-02 (docs/auditoria/07-dominio-adopcion-psicometria.md):
 *   - de bienestar → TENENCIA_AISLADA, RECHAZA_ESTERILIZACION (lista de abajo)
 *   - de contexto  → SIN_PERMISO_VIVIENDA (se comporta exactamente como antes de S2)
 *   - PENDIENTE PSICÓLOGA → RECHAZA_SEGUIMIENTO (BLOQUEO sin clasificar: queda como hoy)
 *
 * "La interfaz oculta y la base de datos impide": esta lista se repite en la
 * migración 0006 (private.triage_welfare_options, como ids de opción). La prueba
 * "S2 · Consistencia" de npm run test:sql falla si las dos no coinciden.
 * Si la Psicóloga clasifica otra bandera, hay que cambiar esta lista Y crear una
 * migración nueva (0007_…) que reemplace private.triage_welfare_options().
 */
import { computePsychometrics } from "@/lib/psychometrics";
import type { AdopterProfile, ApplicationType } from "@/lib/types";

/** Banderas BLOQUEO de bienestar (DOM-02). Formato de una línea: la lee el Red Team SQL. */
export const BANDERAS_BIENESTAR = ["TENENCIA_AISLADA", "RECHAZA_ESTERILIZACION"] as const;

export const TODOS_LOS_TIPOS: readonly ApplicationType[] = ["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"];
const SOLO_APADRINAR: readonly ApplicationType[] = ["APADRINAMIENTO"];

type PerfilConBanderas = Pick<AdopterProfile, "flags" | "answers">;

/**
 * Banderas del perfil RECALCULADAS desde las respuestas (anti-manipulación: un perfil
 * guardado en el celular con las banderas borradas no abre Adoptar ni Hogar de paso).
 */
function banderasDe(p: PerfilConBanderas): string[] {
  const recalculadas = computePsychometrics(p.answers ?? {}).flags;
  return [...new Set([...(p.flags ?? []), ...recalculadas])];
}

export function tieneBanderaBienestar(p: PerfilConBanderas): boolean {
  return banderasDe(p).some((f) => (BANDERAS_BIENESTAR as readonly string[]).includes(f));
}

/** Tipos de solicitud que esta persona puede enviar. */
export function tiposPermitidos(p: PerfilConBanderas): readonly ApplicationType[] {
  return tieneBanderaBienestar(p) ? SOLO_APADRINAR : TODOS_LOS_TIPOS;
}

/** El tipo elegido si está permitido; si no, APADRINAMIENTO (siempre permitido). */
export function tipoEfectivo(elegido: ApplicationType, p: PerfilConBanderas): ApplicationType {
  return tiposPermitidos(p).includes(elegido) ? elegido : "APADRINAMIENTO";
}
