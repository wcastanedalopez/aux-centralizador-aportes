/**
 * ============================================================================
 *  ESCUDO COMUNITARIO ANTI-MALTRATO (HMAC en servidor, cero enumeración)
 * ============================================================================
 *  🚨 Fallo criptográfico corregido (CRÍTICO): la versión anterior calculaba
 *  SHA-256(pepper_público + celular) EN EL NAVEGADOR y dejaba la tabla de
 *  hashes con `select using (true)`. Un celular colombiano tiene solo ~10^9
 *  combinaciones (3XX XXX XXXX): con el pepper visible en el JavaScript,
 *  cualquiera descargaba la tabla y revertía TODOS los números en minutos
 *  con una GPU. Eso habría publicado una "lista negra" de personas
 *  identificables: violación directa de la Ley 1581 de 2012.
 *
 *  Diseño nuevo:
 *  - El navegador NUNCA hashea ni ve hashes. Envía el número (por TLS) a la
 *    RPC `verify_adopter_hash_secure`, que calcula HMAC-SHA256 con un secreto
 *    de 32 bytes guardado en el esquema `private` (no expuesto por la API).
 *  - La tabla `security_hash_alerts` no tiene NINGUNA política de lectura:
 *    `select *` devuelve 0 filas a anon y authenticated.
 *  - Solo miembros de organizaciones VERIFICADAS (o curadoras) pueden
 *    consultar, UNO a la vez, con límite de 20 consultas/hora y bitácora.
 *  - La respuesta es mínima: sí/no, severidad, ciudad y mes del reporte.
 *    Nunca nombres ni notas libres (evita injuria y datos sensibles).
 * ============================================================================
 */
import type { City } from "@/config/brand";
import { isCity } from "@/config/brand";
import { entornoActual, escudoCompartidoActivo } from "@/lib/entorno";
import { normalizeIdentifier, type IdentifierType } from "@/lib/phone";
import { getSupabase } from "@/lib/supabase-service";

export type AlertSeverity = "ALTA_MALTRATO_ABANDONO" | "INTENTO_REPRODUCCION_COMERCIAL" | "MEDIA_INCUMPLIMIENTO_SEGUIMIENTO";

export const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  ALTA_MALTRATO_ABANDONO: "Abandono o maltrato comprobado",
  INTENTO_REPRODUCCION_COMERCIAL: "Intento de reproducción o venta",
  MEDIA_INCUMPLIMIENTO_SEGUIMIENTO: "Incumplimiento grave del acta o del seguimiento",
};

export interface ShieldVerification {
  flagged: boolean;
  severity: AlertSeverity | null;
  cityOrigin: City | null;
  reportedMonth: string | null;
  mode: "SERVIDOR" | "DEMO";
  /**
   * A4 · CUM-02: PROPIO = solo reportes de tu organización (por defecto);
   * COMPARTIDO = reportes de todas (solo en la demo, función en revisión legal).
   */
  alcance: "PROPIO" | "COMPARTIDO";
}

/** ¿La interfaz debe presentar el Escudo como compartido? (bandera VITE_ESCUDO_COMPARTIDO, solo demo). */
export function escudoCompartidoUI(): boolean {
  return escudoCompartidoActivo(entornoActual());
}

/**
 * Números de prueba que el modo demo marca como reportados (no son personas reales).
 * `propio` = lo reportó tu organización. Sin Escudo compartido, solo esos aparecen.
 */
export const DEMO_FLAGGED: Record<string, { severity: AlertSeverity; city: City; month: string; propio: boolean }> = {
  "TEL:3000000001": { severity: "INTENTO_REPRODUCCION_COMERCIAL", city: "Armenia", month: "2026-09", propio: false },
  "CC:1000000001": { severity: "ALTA_MALTRATO_ABANDONO", city: "Riohacha", month: "2026-08", propio: true },
};

const ERROR_COPY: Record<string, string> = {
  RATE_LIMIT: "Llegaste al límite de consultas por hora (protección anti-enumeración). Intenta más tarde.",
  NOT_AUTHORIZED: "Solo organizaciones verificadas pueden usar el Escudo. Inicia sesión con tu cuenta de fundación.",
  INVALID_IDENTIFIER: "El número no es válido. Celular: 10 dígitos que empiezan por 3. Cédula: 5 a 10 dígitos.",
  CIUDAD_REQUERIDA: "Para reportar desde curaduría, hazlo desde la cuenta de la organización que documentó el caso.",
};

function friendlyError(message: string | undefined): string {
  const code = Object.keys(ERROR_COPY).find((k) => message?.includes(k));
  return code ? ERROR_COPY[code]! : "No se pudo consultar el Escudo. Revisa tu conexión e intenta de nuevo.";
}

export async function verifyAdopterHashSecure(
  raw: string,
  type: IdentifierType,
  opts: { compartido?: boolean } = {},
): Promise<ShieldVerification> {
  const normalized = normalizeIdentifier(raw, type);
  if (!normalized) throw new Error(ERROR_COPY.INVALID_IDENTIFIER);

  const supabase = getSupabase();
  if (!supabase) {
    const compartido = opts.compartido ?? escudoCompartidoUI();
    const seed = DEMO_FLAGGED[`${type}:${normalized}`];
    const hit = seed && (compartido || seed.propio) ? seed : undefined;
    return {
      flagged: Boolean(hit),
      severity: hit?.severity ?? null,
      cityOrigin: hit?.city ?? null,
      reportedMonth: hit?.month ?? null,
      mode: "DEMO",
      alcance: compartido ? "COMPARTIDO" : "PROPIO",
    };
  }

  const { data, error } = await supabase.rpc("verify_adopter_hash_secure", { p_identifier: normalized, p_type: type });
  if (error) throw new Error(friendlyError(error.message));
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    flagged: row.flagged === true,
    severity: (row.severity as AlertSeverity | null) ?? null,
    cityOrigin: isCity(row.ciudad_origen) ? row.ciudad_origen : null,
    reportedMonth: typeof row.reported_month === "string" ? row.reported_month : null,
    mode: "SERVIDOR",
    // El servidor decide (0005). Si aún no tiene la 0005, no envía alcance: se asume el antiguo, compartido.
    alcance: row.alcance === "PROPIO" ? "PROPIO" : "COMPARTIDO",
  };
}

export async function reportSecurityAlert(input: {
  raw: string;
  type: IdentifierType;
  severity: AlertSeverity;
  applicationId: string | null;
}): Promise<{ ok: true; message: string }> {
  const normalized = normalizeIdentifier(input.raw, input.type);
  if (!normalized) throw new Error(ERROR_COPY.INVALID_IDENTIFIER);

  const supabase = getSupabase();
  if (!supabase) {
    DEMO_FLAGGED[`${input.type}:${normalized}`] = {
      severity: input.severity,
      city: "Riohacha",
      month: new Date().toISOString().slice(0, 7),
      propio: true,
    };
    return { ok: true, message: "Modo demo: reporte guardado solo en esta sesión del navegador." };
  }

  const { error } = await supabase.rpc("report_security_alert", {
    p_identifier: normalized,
    p_type: input.type,
    p_severity: input.severity,
    p_application_id: input.applicationId,
  });
  if (error) throw new Error(friendlyError(error.message));
  return { ok: true, message: "Huella HMAC registrada. El número nunca se guardó en texto plano." };
}
