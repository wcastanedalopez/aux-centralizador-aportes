/**
 * Motor de enlaces profundos de WhatsApp ($0: no usa la API paga de Meta).
 * Si `phone` es null (modo demo o fundación sin número), abre el selector de
 * contactos de WhatsApp en lugar de escribirle a un número real por error.
 */
import { BRAND, CITY_INFO } from "@/config/brand";
import type { AdopterProfile, ApplicationRecord, ApplicationType, Pet, TriageStatus } from "@/lib/types";
import type { MatchResult } from "@/lib/matching-engine";

const MAX_MESSAGE_CHARS = 1800;

export function buildWhatsAppLink(phone: string | null, lines: string[]): string {
  let text = lines.join("\n");
  if (text.length > MAX_MESSAGE_CHARS) text = text.slice(0, MAX_MESSAGE_CHARS - 1) + "…";
  const clean = phone ? phone.replace(/\D/g, "") : "";
  const base = clean ? `https://wa.me/${clean}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

const TYPE_LABEL: Record<ApplicationType, string> = {
  ADOPCION: "ADOPCIÓN",
  HOGAR_DE_PASO: "HOGAR DE PASO",
  APADRINAMIENTO: "APADRINAMIENTO",
};

/** Mensaje del adoptante hacia la fundación (después del desbloqueo ético). */
export function applicantToFoundationLines(
  pet: Pet,
  profile: AdopterProfile,
  match: MatchResult,
  type: ApplicationType,
): string[] {
  const housing = profile.housing;
  return [
    `🐾 *Solicitud ética pre-validada · ${TYPE_LABEL[type]}*`,
    `Hola *${pet.orgName}*, vengo de ${BRAND.name}.`,
    ``,
    `• Mascota: *${pet.name}* (${CITY_INFO[pet.city].chip})`,
    `• Compatibilidad: *${match.score}%* (${statusLabel(match.status)})`,
    `• Mi nombre: ${profile.fullName}`,
    `• Vivo en: ${CITY_INFO[profile.city].chip}`,
    `• Vivienda: ${housingLabel(housing.housingType)} · ${housing.isRented ? (housing.hasLandlordPermission ? "arriendo con permiso" : "arriendo sin permiso aún") : "propia/familiar"}${pet.species === "GATO" ? ` · mallas: ${housing.hasSafetyNets ? "sí" : "me comprometo a instalarlas"}` : ""}`,
    ``,
    `✅ Leí su historia y condición, acepto el seguimiento de adaptación (días 3, 15, 30 y 90) y la esterilización.`,
    `Mi solicitud quedó registrada en la plataforma para su semáforo de triaje.`,
  ];
}

export function statusLabel(status: MatchResult["status"]): string {
  return status === "FILTRO_VERDE" ? "Filtro Verde" : status === "FILTRO_AMARILLO" ? "Filtro Amarillo" : "Filtro Rojo";
}

export function housingLabel(h: AdopterProfile["housing"]["housingType"]): string {
  return h === "APARTAMENTO" ? "apartamento" : h === "CASA" ? "casa sin patio cerrado" : "casa con patio cerrado";
}

/**
 * Respuesta de la fundación al solicitante, según el semáforo.
 * `triage` es el triaje RECALCULADO en el panel (nunca `app.status`, que viene del
 * navegador del solicitante). Un perfil Rojo recibe siempre la invitación a apadrinar,
 * aunque la solicitud ya esté gestionada (QA-03).
 */
export function foundationResponseLines(app: ApplicationRecord, triage: TriageStatus, score: number, topAlert: string | null): string[] {
  if (triage !== "FILTRO_ROJO" && (triage === "FILTRO_VERDE" || app.status === "APROBADO" || app.status === "CONTACTADO")) {
    return [
      `🐾 ¡Hola ${app.applicantName}! Gracias por postularte para *${app.petName}*.`,
      ``,
      `Tu perfil tiene *${score}% de compatibilidad*. ¿Te parece si hacemos una videollamada de 10 minutos para conocer el espacio donde viviría y acordar la entrega?`,
      ``,
      `Recuerda tener a mano tu cédula: firmaremos el acta de adopción desde el celular.`,
    ];
  }
  if (triage === "FILTRO_AMARILLO") {
    return [
      `🐾 Hola ${app.applicantName}, gracias por postularte para *${app.petName}*.`,
      ``,
      `Vemos cosas muy positivas en tu perfil (${score}% de compatibilidad). Antes del paso final queremos conversar un punto:`,
      `⚠️ ${topAlert ?? "algunos detalles de la adaptación en casa"}`,
      ``,
      `¿Nos cuentas en un audio corto cómo lo manejarías?`,
    ];
  }
  return [
    `🐾 Hola ${app.applicantName}, muchas gracias por tu interés en *${app.petName}*.`,
    ``,
    `Por sus necesidades específicas, hoy buscamos un hogar con otras condiciones. Tu intención de ayudar vale muchísimo:`,
    `💛 ¿Te gustaría apadrinar su alimento o tratamiento, o ser hogar de paso de otro rescatado?`,
  ];
}
