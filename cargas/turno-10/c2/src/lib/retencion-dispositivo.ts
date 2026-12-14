/**
 * RETENCIÓN DE DATOS EN EL CELULAR (fase A2 · SEG-08 y QA-05).
 *
 * - Perfil del adoptante (localStorage vía safe-storage): se guarda SIN WhatsApp y
 *   vence a los 30 días de hacer el test.
 * - Acta sellada (celular de la fundación): contiene cédula y dirección, así que va
 *   SOLO a la bóveda IndexedDB (offline-vault), nunca a localStorage. Vence a los
 *   90 días de sellarse y se borra con "Borrar todo de este celular" (wipeVault).
 */
import type { Clause, ContractFields } from "@/data/legal-contrato";
import { kvGet, kvSet } from "@/lib/offline-vault";
import type { AdopterProfile } from "@/lib/types";

const DAY_MS = 86_400_000;
export const PROFILE_TTL_DAYS = 30;
export const ACTA_TTL_DAYS = 90;

// ------------------------------- PERFIL --------------------------------------

/** Lo que se guarda en el celular: el perfil sin el WhatsApp (minimización, Ley 1581). */
export function profileForStorage(p: AdopterProfile): AdopterProfile {
  return { ...p, whatsapp: "" };
}

/** Vencido si pasaron más de 30 días desde el test, o si la fecha falta o es inválida. */
export function isProfileExpired(p: Pick<AdopterProfile, "completedAt">, now: number = Date.now()): boolean {
  const at = Date.parse(p.completedAt);
  if (!Number.isFinite(at)) return true;
  return now - at > PROFILE_TTL_DAYS * DAY_MS;
}

// --------------------------------- ACTA --------------------------------------

export interface SealedActa {
  applicationId: string;
  contractNumber: string;
  fields: ContractFields;
  clauses: Clause[];
  signature: string;
  seal: { hash: string; at: string };
  savedAt: string;
  expiresAt: string;
}

const KV_ACTAS = "actas-selladas-v1";

/** Documento canónico que se sella con SHA-256 (el mismo al sellar y al reabrir). */
export function canonicalActa(a: Pick<SealedActa, "fields" | "clauses" | "signature">): string {
  return JSON.stringify({ version: "acta-v1", fields: a.fields, clauses: a.clauses, signature: a.signature });
}

export function newActaRecord(input: Omit<SealedActa, "savedAt" | "expiresAt">, now: number = Date.now()): SealedActa {
  return { ...input, savedAt: new Date(now).toISOString(), expiresAt: new Date(now + ACTA_TTL_DAYS * DAY_MS).toISOString() };
}

export function pruneExpiredActas(map: Record<string, SealedActa>, now: number = Date.now()): Record<string, SealedActa> {
  const out: Record<string, SealedActa> = {};
  for (const [id, a] of Object.entries(map)) {
    const exp = Date.parse(a.expiresAt);
    if (Number.isFinite(exp) && exp > now) out[id] = a;
  }
  return out;
}

async function readActas(): Promise<Record<string, SealedActa>> {
  const stored = (await kvGet<Record<string, SealedActa>>(KV_ACTAS)) ?? {};
  const fresh = pruneExpiredActas(stored);
  if (Object.keys(fresh).length !== Object.keys(stored).length) await kvSet(KV_ACTAS, fresh).catch(() => undefined);
  return fresh;
}

/** Guarda el acta sellada en la bóveda del celular (90 días). */
export async function saveActa(a: SealedActa): Promise<void> {
  const all = await readActas();
  await kvSet(KV_ACTAS, { ...all, [a.applicationId]: a });
}

/** Acta sellada vigente de esta solicitud, si este celular la guardó. */
export async function loadActa(applicationId: string): Promise<SealedActa | null> {
  try {
    return (await readActas())[applicationId] ?? null;
  } catch {
    return null;
  }
}
