/**
 * LÓGICA DEL ACTA DE ADOPCIÓN · compartida por la V1 (LegalAdoptionContract) y la V2 (ActaV2).
 * S7 · D4 la extrajo del componente SIN cambiar su comportamiento ni sus textos.
 *
 * Orden de sellado (QA-05): primero el sello SHA-256, luego el acta en la bóveda IndexedDB del celular
 * (funciona sin señal; nunca localStorage: lleva cédula y dirección) y, al final, la huella al servidor.
 * La cédula NO llega al servidor: solo va en el PDF y en la bóveda; al servidor va la huella del acta completa.
 */
import { BRAND, CITY_INFO } from "@/config/brand";
import { buildClauses, type Clause, type ContractFields } from "@/data/legal-contrato";
import { ageLabel } from "@/lib/pet-labels";
import { toWhatsAppNumber } from "@/lib/phone";
import { canonicalActa, newActaRecord, saveActa } from "@/lib/retencion-dispositivo";
import { registerContract } from "@/lib/supabase-service";
import type { ApplicationRecord, Pet } from "@/lib/types";
import { buildWhatsAppLink } from "@/lib/whatsapp";

export async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("Este navegador no permite calcular el sello (requiere https).");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Las 3 autorizaciones legales del acta (Leyes 1774, 1581 y 527). Textos de la V1, sin cambios. */
export const AUTORIZACIONES_ACTA = [
  { id: "1774", texto: "Acepto las obligaciones de bienestar, esterilización, no cesión y retorno (Ley 84 de 1989 y Ley 1774 de 2016)." },
  { id: "1581", texto: "Autorizo el tratamiento de mis datos para el seguimiento post-adopción (Ley 1581 de 2012)." },
  { id: "527", texto: "Acepto firmar electrónicamente con mi trazo, el sello SHA-256 y mi confirmación por WhatsApp (Ley 527 de 1999)." },
] as const;

export interface RequisitosActa {
  nombre: string;
  cedulaValida: boolean;
  direccion: string;
  celularValido: boolean;
  firma: boolean;
  autorizaciones: readonly [boolean, boolean, boolean];
}

/** Cuántos requisitos faltan para poder firmar (los mismos de la V1: nombre ≥ 5, dirección ≥ 6, cédula, celular, firma y 3 casillas). */
export function pasosFaltantesActa(r: RequisitosActa): number {
  const cumple = [r.nombre.trim().length >= 5, r.cedulaValida, r.direccion.trim().length >= 6, r.celularValido, r.firma, ...r.autorizaciones];
  return cumple.filter((c) => !c).length;
}

export function etiquetaFirmar(faltan: number): string {
  if (faltan <= 0) return "Firmar y sellar el acta";
  return faltan === 1 ? "Falta 1 paso para firmar el acta" : `Faltan ${faltan} pasos para firmar el acta`;
}

export interface EntradaCamposActa {
  numero: string;
  aplicacion: ApplicationRecord;
  pet: Pet | null;
  organizacion: string;
  representante: string;
  nombre: string;
  cedulaNormalizada: string | null;
  cedulaCruda: string;
  direccion: string;
  celularNormalizado: string | null;
  celularCrudo: string;
  plazoEsterilizacion: number;
  diasPrueba: number;
  fecha: string;
}

export function camposDelActa(i: EntradaCamposActa): ContractFields {
  const { aplicacion, pet } = i;
  return {
    contractNumber: i.numero,
    city: aplicacion.petCity,
    orgName: i.organizacion,
    orgRepresentative: i.representante.trim() || "Representante de la organización",
    adopterName: i.nombre.trim(),
    adopterDocument: i.cedulaNormalizada ?? i.cedulaCruda,
    adopterAddress: i.direccion.trim(),
    adopterPhone: i.celularNormalizado ?? i.celularCrudo,
    petName: aplicacion.petName,
    petSpecies: aplicacion.petSpecies,
    petSex: pet?.sex ?? "HEMBRA",
    petAgeLabel: pet ? ageLabel(pet.ageMonths) : "edad registrada por la organización",
    petIsSterilized: pet?.isSterilized ?? false,
    petIsVaccinated: pet?.isVaccinated ?? false,
    petSpecialCondition: aplicacion.petSpecialCondition,
    sterilizationDeadlineDays: i.plazoEsterilizacion,
    trialPeriodDays: i.diasPrueba,
    dateLabel: i.fecha,
  };
}

export interface SelloActa {
  hash: string;
  at: string;
}

/** WhatsApp "Confirmar firma": sin número (la persona elige el chat). */
export function enlaceConfirmacionActa(fields: ContractFields, contractNumber: string, seal: SelloActa): string {
  return buildWhatsAppLink(null, [
    `📜 *Acta de adopción firmada · ${BRAND.name}*`,
    `Radicado: ${contractNumber}`,
    `Animal: ${fields.petName} · ${CITY_INFO[fields.city].chip}`,
    `Adoptante: ${fields.adopterName}`,
    `Sello SHA-256: ${seal.hash}`,
    `Fecha: ${seal.at}`,
    ``,
    `Confirmo desde mi WhatsApp que firmé esta acta y recibí copia en PDF.`,
  ]);
}

/** WhatsApp "Enviar radicado al adoptante": a su número, con los 16 primeros caracteres del sello. */
export function enlaceRadicadoAdoptante(celularNormalizado: string | null, fields: ContractFields, contractNumber: string, seal: SelloActa): string | null {
  if (!celularNormalizado) return null;
  return buildWhatsAppLink(toWhatsAppNumber(celularNormalizado), [`Hola ${fields.adopterName}, te compartimos el acta ${contractNumber}. Sello: ${seal.hash.slice(0, 16)}…`]);
}

export interface EntradaSellado {
  aplicacion: ApplicationRecord;
  numero: string;
  campos: ContractFields;
  clausulas: Clause[];
  firma: string;
  /** Se llama en cuanto existe el sello (antes de guardar), para pintarlo ya. */
  alSellar: (sello: SelloActa) => void;
  /** El acta no se pudo guardar en el celular: hay que guardar el PDF ahora mismo. */
  alFallarGuardado: () => void;
}

/** Sella, guarda en el celular y registra la huella. Lanza si no hay forma de calcular el sello. */
export async function sellarActa(i: EntradaSellado): Promise<{ sello: SelloActa; mensaje: string }> {
  const hash = await sha256Hex(canonicalActa({ fields: i.campos, clauses: i.clausulas, signature: i.firma }));
  const at = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "long", timeStyle: "medium" });
  const sello = { hash, at };
  i.alSellar(sello);
  // Primero en el celular (funciona sin señal); después la huella al servidor.
  await saveActa(
    newActaRecord({ applicationId: i.aplicacion.id, contractNumber: i.numero, fields: i.campos, clauses: i.clausulas, signature: i.firma, seal: sello }),
  ).catch(() => i.alFallarGuardado());
  const r = await registerContract({
    applicationId: i.aplicacion.source === "SUPABASE" ? i.aplicacion.id : null,
    petId: i.aplicacion.petId,
    contractNumber: i.numero,
    documentSha256: hash,
    signerName: i.campos.adopterName,
  });
  return { sello, mensaje: r.message };
}

export { buildClauses };
