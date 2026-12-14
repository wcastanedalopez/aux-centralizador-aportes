import { describe, expect, it } from "vitest";
import { CONSENT_VERSION } from "@/config/brand";
import { buildClauses, type ContractFields } from "@/data/legal-contrato";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import {
  ACTA_TTL_DAYS,
  canonicalActa,
  isProfileExpired,
  newActaRecord,
  PROFILE_TTL_DAYS,
  profileForStorage,
  pruneExpiredActas,
} from "@/lib/retencion-dispositivo";
import { buildAdopterProfile } from "@/lib/psychometrics";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 12, 15, 0, 0);

function profile(completedAt: string) {
  return {
    ...buildAdopterProfile({ fullName: "Laura Prueba", whatsapp: "3001234567", city: "Riohacha", housingType: "CASA", hasSafetyNets: false, answers: {} }),
    completedAt,
  };
}

const FIELDS: ContractFields = {
  contractNumber: "ACTA-RIO-20261212-1A2B",
  city: "Riohacha",
  orgName: "Fundación Ejemplo",
  orgRepresentative: "Coordinadora",
  adopterName: "Persona de ejemplo Uno",
  adopterDocument: "1234567890",
  adopterAddress: "Calle 1 # 2-3, Riohacha",
  adopterPhone: "3001234567",
  petName: "Brisa",
  petSpecies: "PERRO",
  petSex: "HEMBRA",
  petAgeLabel: "3 años",
  petIsSterilized: true,
  petIsVaccinated: true,
  petSpecialCondition: null,
  sterilizationDeadlineDays: 60,
  trialPeriodDays: 0,
  dateLabel: "12 de diciembre de 2026",
};

function acta(applicationId: string, savedAtMs: number) {
  return newActaRecord(
    {
      applicationId,
      contractNumber: FIELDS.contractNumber,
      fields: FIELDS,
      clauses: buildClauses(FIELDS),
      signature: "data:image/png;base64,AAAA",
      seal: { hash: "a".repeat(64), at: "12 de diciembre de 2026, 10:00:00" },
    },
    savedAtMs,
  );
}

describe("SEG-08 · perfil del adoptante en el celular", () => {
  it("BUG CORREGIDO: el perfil que se guarda en el celular no lleva el WhatsApp", () => {
    const stored = profileForStorage({ ...profile(new Date(NOW).toISOString()), whatsapp: "3001234567" });
    expect(stored.whatsapp).toBe("");
    expect(stored.fullName).toBe("Laura Prueba");
  });

  it(`el perfil vence a los ${PROFILE_TTL_DAYS} días de hacer el test`, () => {
    expect(PROFILE_TTL_DAYS).toBe(30);
    expect(isProfileExpired(profile(new Date(NOW - 29 * DAY).toISOString()), NOW)).toBe(false);
    expect(isProfileExpired(profile(new Date(NOW - 31 * DAY).toISOString()), NOW)).toBe(true);
  });

  it("un perfil con fecha inválida o sin fecha se descarta", () => {
    expect(isProfileExpired(profile("no-es-fecha"), NOW)).toBe(true);
    expect(isProfileExpired(profile(""), NOW)).toBe(true);
  });
});

describe("QA-05 · acta sellada guardada en el celular de la fundación", () => {
  it(`vence a los ${ACTA_TTL_DAYS} días de sellarse`, () => {
    expect(ACTA_TTL_DAYS).toBe(90);
    const r = acta("app-1", NOW);
    expect(Date.parse(r.expiresAt) - Date.parse(r.savedAt)).toBe(90 * DAY);
  });

  it("la poda quita las actas vencidas y conserva las vigentes", () => {
    const map = { vieja: acta("vieja", NOW - 91 * DAY), nueva: acta("nueva", NOW - 10 * DAY) };
    expect(Object.keys(pruneExpiredActas(map, NOW))).toEqual(["nueva"]);
  });

  it("el documento canónico es el mismo que se sella (misma huella al reabrir)", () => {
    const r = acta("app-1", NOW);
    expect(canonicalActa(r)).toBe(JSON.stringify({ version: "acta-v1", fields: r.fields, clauses: r.clauses, signature: r.signature }));
  });
});

describe("CUM-04 / CUM-05 · consentimiento y mayoría de edad", () => {
  it("la versión del consentimiento sube a habeas-data-v2-2026-12", () => {
    expect(CONSENT_VERSION).toBe("habeas-data-v2-2026-12");
  });

  it("el consentimiento informa el cruce confidencial con reportes de otras organizaciones", () => {
    const t = `${TEXTOS_ADOPTANTE.consentimiento.antesDelEnlace}${TEXTOS_ADOPTANTE.consentimiento.enlace}${TEXTOS_ADOPTANTE.consentimiento.despuesDelEnlace}`;
    expect(t).toMatch(/reportes comprobados de maltrato/);
    expect(t).toMatch(/organizaciones aliadas/);
    expect(t).toMatch(/Ley 1581 de 2012/);
  });

  it("existe la casilla de mayoría de edad", () => {
    expect(TEXTOS_ADOPTANTE.mayorDeEdad.casilla).toMatch(/mayor de 18 años/);
  });
});
