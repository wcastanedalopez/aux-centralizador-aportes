/**
 * LÓGICA COMPARTIDA DE LA FICHA Y LA POSTULACIÓN (V1 y V2 · S6 · D3).
 * Extraída sin cambios desde src/app/routes/Mascota.tsx para que qué acciones
 * quedan habilitadas (DOM-02 y bloqueo ético de adopción), las validaciones
 * (celular colombiano, casillas desmarcadas, honeypot), el payload de
 * submitApplication y el enlace de WhatsApp sean idénticos entre la V1 y la V2.
 */
import { nombreParaPerfil } from "@/lib/borrador-test";
import type { MatchResult } from "@/lib/matching-engine";
import { formatMobile, normalizeColombianMobile, toWhatsAppNumber } from "@/lib/phone";
import type { SubmitApplicationInput } from "@/lib/supabase-service";
import { TODOS_LOS_TIPOS, tipoEfectivo, tiposPermitidos } from "@/lib/tipos-solicitud";
import type { AdopterProfile, ApplicationType, Pet } from "@/lib/types";
import { applicantToFoundationLines, buildWhatsAppLink } from "@/lib/whatsapp";

export interface CompromisosMascota {
  condicion: boolean;
  hogar: boolean;
  seguimiento: boolean;
}

export const COMPROMISOS_INICIALES: CompromisosMascota = {
  condicion: false,
  hogar: false,
  seguimiento: false,
};

export const ERROR_CELULAR_COLOMBIA = "Debe ser un celular colombiano de 10 dígitos que empiece por 3.";

export interface AccionFicha {
  tipo: ApplicationType;
  /** Si el tipo se ofrece para este perfil (DOM-02: con bandera de bienestar solo existe APADRINAMIENTO). */
  permitido: boolean;
  /** Si el envío/postulación para este tipo está habilitado con este animal. */
  habilitado: boolean;
  /** Si el tipo está permitido pero bloqueado por seguridad ética (ADOPCION con FILTRO_ROJO). */
  bloqueadoPorSeguridad: boolean;
}

export interface EstadoAccionesFicha {
  permitidos: readonly ApplicationType[];
  soloApadrinar: boolean;
  tipoSeleccionado: ApplicationType;
  adopcionBloqueada: boolean;
  mensajeAdopcionBloqueada: string | null;
  acciones: Record<ApplicationType, AccionFicha>;
}

export function intencionInicialMascota(status: Pet["status"]): ApplicationType {
  if (status === "URGENTE_HOGAR_PASO") return "HOGAR_DE_PASO";
  if (status !== "DISPONIBLE_ADOPCION") return "APADRINAMIENTO";
  return "ADOPCION";
}

export function mensajeAdopcionNoSegura(petName: string): string {
  return `Hoy la adopción de ${petName} no es segura para ninguno de los dos. Puedes apadrinarlo o ser hogar de paso de otro rescatado.`;
}

export function evaluarAccionesFicha(
  profile: Pick<AdopterProfile, "flags" | "answers"> | null,
  match: Pick<MatchResult, "status"> | null,
  intent: ApplicationType,
  petName?: string,
): EstadoAccionesFicha {
  const permitidos = profile ? tiposPermitidos(profile) : TODOS_LOS_TIPOS;
  const soloApadrinar = !permitidos.includes("ADOPCION") && !permitidos.includes("HOGAR_DE_PASO");
  const tipoSeleccionado = profile ? tipoEfectivo(intent, profile) : intent;
  const adopcionBloqueada = tipoSeleccionado === "ADOPCION" && match?.status === "FILTRO_ROJO";

  const construirAccion = (tipo: ApplicationType): AccionFicha => {
    const permitido = permitidos.includes(tipo);
    const bloqueadoPorSeguridad = permitido && tipo === "ADOPCION" && match?.status === "FILTRO_ROJO";
    const habilitado = permitido && Boolean(profile && match) && !bloqueadoPorSeguridad;
    return { tipo, permitido, habilitado, bloqueadoPorSeguridad };
  };

  return {
    permitidos,
    soloApadrinar,
    tipoSeleccionado,
    adopcionBloqueada,
    mensajeAdopcionBloqueada: adopcionBloqueada && petName ? mensajeAdopcionNoSegura(petName) : null,
    acciones: {
      ADOPCION: construirAccion("ADOPCION"),
      HOGAR_DE_PASO: construirAccion("HOGAR_DE_PASO"),
      APADRINAMIENTO: construirAccion("APADRINAMIENTO"),
    },
  };
}

export function validarCelularSolicitud(
  rawPhone: string,
  mostrarVacio = false,
): { normalizado: string | null; error: string | null; ayuda: string | null } {
  const normalizado = normalizeColombianMobile(rawPhone);
  const hayError = mostrarVacio ? !normalizado : Boolean(rawPhone && !normalizado);
  return {
    normalizado,
    error: hayError ? ERROR_CELULAR_COLOMBIA : null,
    ayuda: normalizado ? `Se guardará como ${formatMobile(normalizado)}` : null,
  };
}

export function compromisosDeMascota(
  pet: Pick<Pet, "name" | "specialCondition">,
): ReadonlyArray<{ k: keyof CompromisosMascota; t: string }> {
  return [
    { k: "condicion", t: `Leí la historia de ${pet.name}${pet.specialCondition ? ` y su condición: “${pet.specialCondition}”` : ""} y asumo sus cuidados.` },
    { k: "hogar", t: "Todas las personas de mi hogar están de acuerdo, tengo permiso del propietario si arriendo y las medidas de seguridad que necesita (mallas, cerramiento)." },
    { k: "seguimiento", t: "Acepto la esterilización y el seguimiento de adaptación (días 3, 15, 30 y 90) con la fundación." },
  ];
}

export function requiereCompromisosTenencia(tipo: ApplicationType): boolean {
  return tipo !== "APADRINAMIENTO";
}

export function compromisosCompletos(tipo: ApplicationType, checks: CompromisosMascota): boolean {
  return !requiereCompromisosTenencia(tipo) || (checks.condicion && checks.hogar && checks.seguimiento);
}

export function casillasPendientesSolicitud(input: {
  tipo: ApplicationType;
  checks: CompromisosMascota;
  adult: boolean;
  consent: boolean;
}): number {
  const lista = requiereCompromisosTenencia(input.tipo)
    ? [input.checks.condicion, input.checks.hogar, input.checks.seguimiento, input.adult, input.consent]
    : [input.adult, input.consent];
  return lista.filter((marcada) => !marcada).length;
}

export function puedeEnviarSolicitud(input: {
  profile: AdopterProfile | null;
  match: MatchResult | null;
  tipo: ApplicationType;
  normalizedPhone: string | null;
  checks: CompromisosMascota;
  adult: boolean;
  consent: boolean;
  sending: boolean;
}): boolean {
  if (!input.profile || !input.match || !input.normalizedPhone) return false;
  const acciones = evaluarAccionesFicha(input.profile, input.match, input.tipo);
  if (acciones.adopcionBloqueada || !acciones.permitidos.includes(input.tipo)) return false;
  const checksOk = compromisosCompletos(input.tipo, input.checks);
  return Boolean(input.adult && input.consent && checksOk && !input.sending);
}

export function armarPayloadSolicitud(input: {
  pet: Pet;
  profile: AdopterProfile;
  fullName?: string;
  normalizedPhone: string;
  tipo: ApplicationType;
  match: MatchResult;
  consent: boolean;
  honeypot: string;
}): { perfilActualizado: AdopterProfile; payload: SubmitApplicationInput } {
  const tipo = tipoEfectivo(input.tipo, input.profile);
  const fullName = input.fullName !== undefined ? nombreParaPerfil(input.fullName) : input.profile.fullName;
  const perfilActualizado: AdopterProfile = { ...input.profile, fullName, whatsapp: input.normalizedPhone };
  return {
    perfilActualizado,
    payload: {
      pet: input.pet,
      profile: perfilActualizado,
      type: tipo,
      clientScore: input.match.score,
      clientStatus: input.match.status,
      consentHabeasData: input.consent,
      honeypot: input.honeypot,
    },
  };
}

export function enlaceWhatsAppFundacion(
  pet: Pet,
  perfilConTelefono: AdopterProfile,
  match: MatchResult,
  tipo: ApplicationType,
): string {
  return buildWhatsAppLink(
    pet.orgWhatsapp ? toWhatsAppNumber(pet.orgWhatsapp.replace(/^57/, "")) : null,
    applicantToFoundationLines(pet, perfilConTelefono, match, tipo),
  );
}
