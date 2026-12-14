/**
 * ============================================================================
 *  CAPA DE DATOS HÍBRIDA  ·  Supabase (producción) ↔ Modo Demo (100% local)
 * ============================================================================
 *  - Sin variables de entorno => MODO DEMO: todo funciona en el navegador con
 *    datos ficticios de Riohacha y Armenia (ideal para mostrar en campo y para
 *    que la Psicóloga programe sin tocar la base de datos real).
 *  - Con variables => Supabase. La seguridad NO depende de este archivo: vive
 *    en RLS + RPC SECURITY DEFINER (ver supabase/migrations/0001_*.sql).
 *
 *  Local-First: publicar una mascota SIEMPRE escribe primero en la bóveda
 *  IndexedDB y luego sincroniza. Un solo camino de código para online y
 *  offline = menos bugs.
 * ============================================================================
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CONSENT_VERSION, type City, isCity } from "@/config/brand";
import { modoActual } from "@/lib/entorno";
import { DEMO_APPLICATIONS, DEMO_ORGS, DEMO_PETS } from "@/data/demo-seed";
import { sanitizeVector } from "@/lib/matching-engine";
import type { CompressedPhoto } from "@/lib/image-compressor";
import {
  enqueueJob,
  kvGet,
  kvSet,
  listJobs,
  nextBackoff,
  removeJob,
  updateJob,
  type OutboxJob,
  type VaultPhoto,
} from "@/lib/offline-vault";
import { newId } from "@/lib/ids";
import { petIllustration } from "@/lib/pet-illustration";
import { sanitizeAnswers } from "@/lib/psychometrics";
import { tiposPermitidos } from "@/lib/tipos-solicitud";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import type {
  AdopterProfile,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationType,
  FollowupMilestone,
  HousingContext,
  Membership,
  OrganizationOption,
  Pet,
  PetSize,
  PetStatus,
  Sex,
  Species,
  TriageStatus,
  Vector5D,
} from "@/lib/types";

// ------------------------------- CLIENTE --------------------------------------

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  client =
    url && key
      ? createClient(url, key, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        })
      : null;
  return client;
}

export function isDemoMode(): boolean {
  return getSupabase() === null;
}

const PHOTO_BUCKET = "pet-photos";

// ------------------------------- UTILIDADES -----------------------------------

const objectUrlCache = new Map<string, string>();
function blobUrl(cacheKey: string, blob: Blob): string {
  const existing = objectUrlCache.get(cacheKey);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(cacheKey, url);
  return url;
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asCity(v: unknown): City {
  return isCity(v) ? v : "Riohacha";
}

function publicPhotoUrl(path: string): string {
  const sb = getSupabase();
  if (!sb) return path;
  return sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ------------------------------- CATÁLOGO -------------------------------------

interface CatalogRow {
  id: string;
  name: string;
  species: Species;
  sex: Sex;
  size: PetSize;
  age_months: number;
  status: PetStatus;
  ciudad: string;
  org_id: string;
  org_name: string;
  org_verified: boolean;
  org_whatsapp: string | null;
  donation_channel: string | null;
  is_sterilized: boolean;
  is_vaccinated: boolean;
  special_condition: string | null;
  story: string;
  photo_paths: string[] | null;
  lqip: string | null;
  requires_enclosed_yard: boolean;
  accepts_remote_sponsorship: boolean;
  vec_e: number;
  vec_s: number;
  vec_t: number;
  vec_f: number;
  vec_c: number;
  created_at: string;
}

function mapCatalogRow(row: CatalogRow): Pet {
  const photos = (row.photo_paths ?? []).map(publicPhotoUrl);
  return {
    id: row.id,
    name: row.name,
    species: row.species,
    sex: row.sex,
    size: row.size,
    ageMonths: row.age_months,
    status: row.status,
    city: asCity(row.ciudad),
    orgId: row.org_id,
    orgName: row.org_name,
    orgVerified: row.org_verified,
    orgWhatsapp: row.org_whatsapp,
    donationChannel: row.donation_channel,
    isSterilized: row.is_sterilized,
    isVaccinated: row.is_vaccinated,
    specialCondition: row.special_condition,
    story: row.story,
    photos: photos.length > 0 ? photos : [petIllustration(row.species, row.id)],
    lqip: row.lqip,
    requiresEnclosedYard: row.requires_enclosed_yard,
    acceptsRemoteSponsorship: row.accepts_remote_sponsorship,
    vector: sanitizeVector({ E: row.vec_e, S: row.vec_s, T: row.vec_t, F: row.vec_f, C: row.vec_c }),
    createdAt: row.created_at,
    source: "SUPABASE",
  };
}

export interface PetDraft {
  id: string;
  orgId: string;
  orgName: string;
  name: string;
  species: Species;
  sex: Sex;
  size: PetSize;
  ageMonths: number;
  status: PetStatus;
  city: City;
  isSterilized: boolean;
  isVaccinated: boolean;
  specialCondition: string | null;
  story: string;
  requiresEnclosedYard: boolean;
  acceptsRemoteSponsorship: boolean;
  vector: Vector5D;
  tags: string[];
}

function draftToPet(draft: PetDraft, photos: VaultPhoto[], source: Pet["source"], keyPrefix: string): Pet {
  return {
    id: draft.id,
    name: draft.name,
    species: draft.species,
    sex: draft.sex,
    size: draft.size,
    ageMonths: draft.ageMonths,
    status: draft.status,
    city: draft.city,
    orgId: draft.orgId,
    orgName: draft.orgName,
    orgVerified: true,
    orgWhatsapp: null,
    donationChannel: null,
    isSterilized: draft.isSterilized,
    isVaccinated: draft.isVaccinated,
    specialCondition: draft.specialCondition,
    story: draft.story,
    photos: photos.length > 0 ? photos.map((p, i) => blobUrl(`${keyPrefix}:${draft.id}:${i}`, p.blob)) : [petIllustration(draft.species, draft.id)],
    lqip: photos[0]?.lqip ?? null,
    requiresEnclosedYard: draft.requiresEnclosedYard,
    acceptsRemoteSponsorship: draft.acceptsRemoteSponsorship,
    vector: sanitizeVector(draft.vector),
    createdAt: new Date().toISOString(),
    source,
  };
}

interface DemoStoredPet {
  draft: PetDraft;
  photos: VaultPhoto[];
  createdAt: string;
}

const KV_DEMO_PETS = "demo-mascotas";
const KV_DEMO_APPS = "demo-solicitudes";
const KV_DEMO_STATUS = "demo-estados";
const KV_CATALOG_CACHE = "catalogo-cache";

async function pendingLocalPets(): Promise<Pet[]> {
  try {
    const jobs = await listJobs<PetDraft>();
    return jobs.filter((j) => j.kind === "PET").map((j) => draftToPet(j.payload, j.photos, "PENDIENTE_LOCAL", "pend"));
  } catch {
    return [];
  }
}

export interface CatalogResult {
  pets: Pet[];
  offlineCopy: boolean;
}

export async function fetchCatalog(): Promise<CatalogResult> {
  const pending = await pendingLocalPets();
  const sb = getSupabase();

  if (!sb) {
    const stored = (await kvGet<DemoStoredPet[]>(KV_DEMO_PETS)) ?? [];
    const created = stored.map((s) => ({ ...draftToPet(s.draft, s.photos, "DEMO", "demo"), createdAt: s.createdAt }));
    return { pets: [...pending, ...created, ...DEMO_PETS], offlineCopy: false };
  }

  try {
    const { data, error } = await sb.rpc("get_catalog");
    if (error) throw error;
    const pets = ((data ?? []) as CatalogRow[]).map(mapCatalogRow);
    await kvSet(KV_CATALOG_CACHE, { savedAt: new Date().toISOString(), rows: data ?? [] }).catch(() => undefined);
    return { pets: [...pending, ...pets], offlineCopy: false };
  } catch {
    const cached = await kvGet<{ savedAt: string; rows: CatalogRow[] }>(KV_CATALOG_CACHE);
    return { pets: [...pending, ...(cached?.rows ?? []).map(mapCatalogRow)], offlineCopy: true };
  }
}

export async function fetchPet(id: string): Promise<Pet | null> {
  const { pets } = await fetchCatalog();
  return pets.find((p) => p.id === id) ?? null;
}

// --------------------------- PUBLICAR (LOCAL-FIRST) ---------------------------

export async function savePetToOutbox(draft: PetDraft, photos: CompressedPhoto[]): Promise<void> {
  await enqueueJob<PetDraft>({
    id: draft.id,
    kind: "PET",
    payload: draft,
    photos: photos.map((p) => ({ blob: p.blob, mime: p.mime, extension: p.extension, lqip: p.lqip })),
  });
}

export interface SyncReport {
  uploaded: number;
  failed: number;
  skipped: number;
  lastError: string | null;
}

let syncInFlight: Promise<SyncReport> | null = null;

/** Sube la bandeja de salida. Seguro de llamar muchas veces: nunca corre en paralelo. */
export function syncOutbox(force = false): Promise<SyncReport> {
  if (syncInFlight) return syncInFlight;
  const task = async (): Promise<SyncReport> => {
    const report: SyncReport = { uploaded: 0, failed: 0, skipped: 0, lastError: null };
    if (typeof navigator !== "undefined" && !navigator.onLine && !isDemoMode()) return report;
    const jobs = await listJobs<PetDraft>();
    for (const job of jobs) {
      if (!force && job.nextAttemptAt > Date.now()) {
        report.skipped++;
        continue;
      }
      try {
        await updateJob(job.id, { status: "SUBIENDO" });
        await uploadPetJob(job);
        await removeJob(job.id);
        report.uploaded++;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Error desconocido al subir.";
        report.failed++;
        report.lastError = message;
        await updateJob(job.id, {
          status: "ERROR",
          attempts: job.attempts + 1,
          nextAttemptAt: nextBackoff(job.attempts + 1),
          lastError: message,
        }).catch(() => undefined);
      }
    }
    return report;
  };

  const withLock = async (): Promise<SyncReport> => {
    // Web Locks evita que dos pestañas suban lo mismo a la vez.
    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      return navigator.locks.request("aleya-sync-bandeja", task);
    }
    return task();
  };

  syncInFlight = withLock().finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

function isDuplicate(err: { code?: string; message?: string; statusCode?: string | number } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "23505" || String(err.statusCode) === "409" || /already exists|duplicate/i.test(err.message ?? "");
}

async function uploadPetJob(job: OutboxJob<PetDraft>): Promise<void> {
  const sb = getSupabase();
  const draft = job.payload;

  if (!sb) {
    const stored = (await kvGet<DemoStoredPet[]>(KV_DEMO_PETS)) ?? [];
    if (!stored.some((s) => s.draft.id === draft.id)) {
      stored.unshift({ draft, photos: job.photos, createdAt: new Date().toISOString() });
      await kvSet(KV_DEMO_PETS, stored);
    }
    return;
  }

  const paths: string[] = [];
  for (let i = 0; i < job.photos.length; i++) {
    const photo = job.photos[i]!;
    // Ruta determinística: reintentar no crea archivos duplicados.
    const path = `${draft.city.toLowerCase()}/${draft.id}/${i}.${photo.extension}`;
    const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, photo.blob, {
      contentType: photo.mime,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error && !isDuplicate(error as { message?: string; statusCode?: string })) {
      throw new Error(`Foto ${i + 1}: ${error.message}`);
    }
    paths.push(path);
  }

  const { error } = await sb.from("pets").insert({
    id: draft.id,
    org_id: draft.orgId,
    name: draft.name,
    species: draft.species,
    sex: draft.sex,
    size: draft.size,
    age_months: draft.ageMonths,
    status: draft.status,
    ciudad: draft.city,
    is_sterilized: draft.isSterilized,
    is_vaccinated: draft.isVaccinated,
    special_condition: draft.specialCondition,
    story: draft.story,
    photo_paths: paths,
    lqip: job.photos[0]?.lqip?.slice(0, 2000) ?? null,
    requires_enclosed_yard: draft.requiresEnclosedYard,
    accepts_remote_sponsorship: draft.acceptsRemoteSponsorship,
    vec_e: draft.vector.E,
    vec_s: draft.vector.S,
    vec_t: draft.vector.T,
    vec_f: draft.vector.F,
    vec_c: draft.vector.C,
    quick_tags: draft.tags,
  });
  if (error && !isDuplicate(error)) {
    if (error.code === "42501") throw new Error("Tu cuenta no tiene permiso para publicar en esta organización.");
    throw new Error(error.message);
  }
}

// ------------------------------- SOLICITUDES ----------------------------------

export interface SubmitApplicationInput {
  pet: Pet;
  profile: AdopterProfile;
  type: ApplicationType;
  clientScore: number;
  clientStatus: TriageStatus;
  consentHabeasData: boolean;
  /** Campo trampa anti-bots: debe llegar vacío. */
  honeypot: string;
}

export async function submitApplication(input: SubmitApplicationInput): Promise<{ ok: boolean; id: string | null; message: string }> {
  if (!input.consentHabeasData) {
    return { ok: false, id: null, message: "Debes autorizar el tratamiento de datos (Ley 1581) para postularte." };
  }
  // S2 · DOM-02: con una bandera de bienestar solo se apadrina. La interfaz ya lo oculta;
  // esto cubre el Modo Demo (paridad con la migración 0006, que lo impide en el servidor).
  if (!tiposPermitidos(input.profile).includes(input.type)) {
    return { ok: false, id: null, message: TEXTOS_ADOPTANTE.soloApadrinar.envio };
  }
  const sb = getSupabase();
  const id = newId();

  if (!sb) {
    const stored = (await kvGet<ApplicationRecord[]>(KV_DEMO_APPS)) ?? [];
    stored.unshift({
      id,
      createdAt: new Date().toISOString(),
      type: input.type,
      status: input.clientStatus,
      petId: input.pet.id,
      petName: input.pet.name,
      petCity: input.pet.city,
      petPhoto: input.pet.source === "DEMO" ? (input.pet.photos[0] ?? null) : null,
      petVector: input.pet.vector,
      petRequiresYard: input.pet.requiresEnclosedYard,
      petSpecies: input.pet.species,
      petSpecialCondition: input.pet.specialCondition,
      applicantName: input.profile.fullName,
      applicantWhatsapp: input.profile.whatsapp,
      applicantCity: input.profile.city,
      housing: input.profile.housing,
      answers: input.profile.answers,
      shieldFlag: false,
      shieldSeverity: null,
      spamSuspect: false,
      notes: null,
      source: "DEMO",
    });
    await kvSet(KV_DEMO_APPS, stored.slice(0, 200));
    return { ok: true, id, message: "Modo demo: tu solicitud aparece ya en el Semáforo de Refugios de este navegador." };
  }

  const { data, error } = await sb.rpc("submit_application", {
    p_payload: {
      id,
      pet_id: input.pet.id,
      type: input.type,
      applicant_name: input.profile.fullName,
      applicant_whatsapp: input.profile.whatsapp,
      applicant_city: input.profile.city,
      housing_type: input.profile.housing.housingType,
      is_rented: input.profile.housing.isRented,
      has_landlord_permission: input.profile.housing.hasLandlordPermission,
      has_safety_nets: input.profile.housing.hasSafetyNets,
      answers: sanitizeAnswers(input.profile.answers),
      test_version: input.profile.testVersion,
      client_score: input.clientScore,
      client_status: input.clientStatus,
      consent_version: CONSENT_VERSION,
      website: input.honeypot,
    },
  });
  if (error) {
    if (/SOLO_APADRINAMIENTO/.test(error.message)) {
      return { ok: false, id: null, message: TEXTOS_ADOPTANTE.soloApadrinar.envio };
    }
    if (/RATE_LIMIT/.test(error.message)) {
      return { ok: false, id: null, message: "Ya enviaste varias solicitudes hoy. Espera la respuesta de la fundación (protección anti-spam)." };
    }
    return { ok: false, id: null, message: "No pudimos registrar la solicitud. Revisa tu conexión; igual puedes escribir por WhatsApp." };
  }
  const result = (data ?? {}) as { ok?: boolean; id?: string };
  return { ok: result.ok === true, id: result.id ?? id, message: "Solicitud registrada. La fundación la verá en su semáforo de triaje." };
}

interface ApplicationRow {
  id: string;
  created_at: string;
  type: ApplicationType;
  status: ApplicationStatus;
  pet_id: string;
  applicant_name: string;
  applicant_whatsapp: string;
  applicant_city: string;
  housing_type: HousingContext["housingType"];
  is_rented: boolean;
  has_landlord_permission: boolean;
  has_safety_nets: boolean;
  answers: Record<string, string> | null;
  shield_flag: boolean;
  shield_severity: string | null;
  spam_suspect: boolean | null;
  notes: string | null;
  pets: {
    name: string;
    ciudad: string;
    species: Species;
    photo_paths: string[] | null;
    special_condition: string | null;
    requires_enclosed_yard: boolean;
    vec_e: number;
    vec_s: number;
    vec_t: number;
    vec_f: number;
    vec_c: number;
  } | null;
}

export async function listApplications(): Promise<ApplicationRecord[]> {
  const sb = getSupabase();
  if (!sb) {
    const stored = (await kvGet<ApplicationRecord[]>(KV_DEMO_APPS)) ?? [];
    const overrides = (await kvGet<Record<string, ApplicationStatus>>(KV_DEMO_STATUS)) ?? {};
    return [...stored, ...DEMO_APPLICATIONS].map((a) => ({ ...a, status: overrides[a.id] ?? a.status }));
  }
  const { data, error } = await sb
    .from("applications")
    .select(
      "id, created_at, type, status, pet_id, applicant_name, applicant_whatsapp, applicant_city, housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, shield_flag, shield_severity, spam_suspect, notes, pets ( name, ciudad, species, photo_paths, special_condition, requires_enclosed_yard, vec_e, vec_s, vec_t, vec_f, vec_c )",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error("No se pudieron cargar las solicitudes: " + error.message);
  return ((data ?? []) as unknown as ApplicationRow[]).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    type: r.type,
    status: r.status,
    petId: r.pet_id,
    petName: r.pets?.name ?? "Mascota",
    petCity: asCity(r.pets?.ciudad),
    petPhoto: r.pets?.photo_paths?.[0] ? publicPhotoUrl(r.pets.photo_paths[0]) : null,
    petVector: sanitizeVector(r.pets ? { E: r.pets.vec_e, S: r.pets.vec_s, T: r.pets.vec_t, F: r.pets.vec_f, C: r.pets.vec_c } : null),
    petRequiresYard: r.pets?.requires_enclosed_yard ?? false,
    petSpecies: r.pets?.species ?? "PERRO",
    petSpecialCondition: r.pets?.special_condition ?? null,
    applicantName: r.applicant_name,
    applicantWhatsapp: r.applicant_whatsapp,
    applicantCity: asCity(r.applicant_city),
    housing: {
      housingType: r.housing_type,
      isRented: r.is_rented,
      hasLandlordPermission: r.has_landlord_permission,
      hasSafetyNets: r.has_safety_nets,
    },
    answers: sanitizeAnswers(r.answers ?? {}),
    shieldFlag: r.shield_flag,
    shieldSeverity: r.shield_severity,
    spamSuspect: r.spam_suspect === true,
    notes: r.notes,
    source: "SUPABASE",
  }));
}

export async function setApplicationStatus(id: string, status: ApplicationStatus, note: string | null = null): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const overrides = (await kvGet<Record<string, ApplicationStatus>>(KV_DEMO_STATUS)) ?? {};
    overrides[id] = status;
    await kvSet(KV_DEMO_STATUS, overrides);
    return;
  }
  const { error } = await sb.rpc("set_application_status", { p_application_id: id, p_status: status, p_note: note });
  if (error) throw new Error("No se pudo actualizar el estado: " + error.message);
}

// ------------------------------ CONTRATOS / SEGUIMIENTO -----------------------

export async function registerContract(input: {
  applicationId: string | null;
  petId: string;
  contractNumber: string;
  documentSha256: string;
  signerName: string;
}): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) {
    const stored = (await kvGet<unknown[]>("demo-contratos")) ?? [];
    stored.unshift({ ...input, signedAt: new Date().toISOString() });
    await kvSet("demo-contratos", stored.slice(0, 100));
    return { ok: true, message: "Modo demo: huella del acta guardada solo en este navegador." };
  }
  const { error } = await sb.rpc("register_contract", {
    p_application_id: input.applicationId,
    p_pet_id: input.petId,
    p_contract_number: input.contractNumber,
    p_document_sha256: input.documentSha256,
    p_signer_name: input.signerName,
  });
  if (error) return { ok: false, message: "No se registró la huella en el servidor: " + error.message };
  return { ok: true, message: "Huella SHA-256 del acta registrada con sello de tiempo del servidor." };
}

export async function recordFollowup(applicationId: string, milestone: FollowupMilestone, note: string | null): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const stored = (await kvGet<Record<string, FollowupMilestone[]>>("demo-seguimientos")) ?? {};
    stored[applicationId] = Array.from(new Set([...(stored[applicationId] ?? []), milestone]));
    await kvSet("demo-seguimientos", stored);
    return;
  }
  const { error } = await sb.rpc("record_followup", { p_application_id: applicationId, p_milestone: milestone, p_note: note });
  if (error) throw new Error("No se registró el seguimiento: " + error.message);
}

export async function listFollowups(applicationId: string): Promise<FollowupMilestone[]> {
  const sb = getSupabase();
  if (!sb) {
    const stored = (await kvGet<Record<string, FollowupMilestone[]>>("demo-seguimientos")) ?? {};
    return stored[applicationId] ?? [];
  }
  const { data } = await sb.from("followups").select("milestone").eq("application_id", applicationId);
  return ((data ?? []) as Array<{ milestone: FollowupMilestone }>).map((r) => r.milestone);
}

// ------------------------------- AUTENTICACIÓN --------------------------------

export async function sendLoginCode(email: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  // shouldCreateUser:false => nadie puede auto-registrarse; la administración invita.
  const { error } = await sb.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false } });
  if (error) throw new Error("No se pudo enviar el código. ¿Tu correo fue invitado por la administración?");
}

export async function verifyLoginCode(email: string, code: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
  if (error) throw new Error("Código incorrecto o vencido. Pide uno nuevo.");
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut();
}

export const DEMO_MEMBERSHIP: Membership = {
  userId: "demo",
  email: null,
  role: "CURADOR",
  orgId: null,
  orgName: "Curaduría (modo demo)",
  orgVerified: true,
};

export async function getMembership(): Promise<Membership | null> {
  const sb = getSupabase();
  // SEG-04: la curaduría de demostración solo existe en Modo Demo explícito,
  // nunca en un despliegue de producción que perdió sus variables.
  if (!sb) return modoActual() === "DEMO" ? DEMO_MEMBERSHIP : null;
  const { data: sessionData } = await sb.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await sb.rpc("my_membership");
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  const role = row.role;
  if (role !== "ADMIN" && role !== "CURADOR" && role !== "ORG_EDITOR") return null;
  return {
    userId: asString(row.user_id),
    email: sessionData.session.user.email ?? null,
    role,
    orgId: typeof row.org_id === "string" ? row.org_id : null,
    orgName: typeof row.org_name === "string" ? row.org_name : null,
    orgVerified: row.org_verified === true,
  };
}

export function onAuthChange(cb: () => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => undefined;
  const { data } = sb.auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

export async function listOrganizations(): Promise<OrganizationOption[]> {
  const sb = getSupabase();
  if (!sb) return DEMO_ORGS;
  const { data, error } = await sb.from("organizations").select("id, name, ciudad, tier").order("name");
  if (error) return [];
  return ((data ?? []) as Array<{ id: string; name: string; ciudad: string; tier: string }>).map((o) => ({
    id: o.id,
    name: o.name,
    city: asCity(o.ciudad),
    verified: o.tier !== "PENDIENTE",
  }));
}
