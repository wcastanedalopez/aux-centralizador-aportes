import { describe, expect, it } from "vitest";
import type { ApplicationRecord } from "@/lib/types";
import { buildWhatsAppLink, foundationResponseLines } from "@/lib/whatsapp";

function app(over: Partial<ApplicationRecord> = {}): ApplicationRecord {
  return {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    createdAt: "2026-12-01T15:00:00.000Z",
    type: "ADOPCION",
    status: "FILTRO_VERDE",
    petId: "00000000-0000-4000-8000-000000000101",
    petName: "Brisa",
    petCity: "Riohacha",
    petPhoto: null,
    petVector: { E: 2, S: 3, T: 1, F: 2, C: 5 },
    petRequiresYard: false,
    petSpecies: "PERRO",
    petSpecialCondition: null,
    applicantName: "Manipulado Verde",
    applicantWhatsapp: "3005550001",
    applicantCity: "Riohacha",
    housing: { housingType: "APARTAMENTO", isRented: false, hasLandlordPermission: true, hasSafetyNets: false },
    answers: {},
    shieldFlag: false,
    shieldSeverity: null,
    spamSuspect: false,
    notes: null,
    source: "DEMO",
    ...over,
  };
}

const text = (lines: string[]) => lines.join("\n");

describe("foundationResponseLines · decide con el triaje recalculado (QA-03)", () => {
  it("BUG CORREGIDO: estado guardado VERDE pero triaje recalculado ROJO → invita a apadrinar, nunca a acordar la entrega", () => {
    const lines = foundationResponseLines(app({ status: "FILTRO_VERDE" }), "FILTRO_ROJO", 25, null);
    expect(text(lines)).toContain("¿Te gustaría apadrinar");
    expect(text(lines)).not.toContain("acordar la entrega");
  });

  it("el enlace de WhatsApp de un perfil Rojo lleva el mensaje de apadrinar", () => {
    const link = buildWhatsAppLink("573005550001", foundationResponseLines(app({ status: "FILTRO_VERDE" }), "FILTRO_ROJO", 25, null));
    const decoded = decodeURIComponent(link);
    expect(decoded).toContain("¿Te gustaría apadrinar");
    expect(decoded).not.toContain("acordar la entrega");
  });

  it("estado gestionado (CONTACTADO) con triaje ROJO también redirige a apadrinar", () => {
    const lines = foundationResponseLines(app({ status: "CONTACTADO" }), "FILTRO_ROJO", 25, null);
    expect(text(lines)).toContain("¿Te gustaría apadrinar");
    expect(text(lines)).not.toContain("acordar la entrega");
  });

  it("estado guardado VERDE pero triaje recalculado AMARILLO → pregunta la salvedad", () => {
    const lines = foundationResponseLines(app({ status: "FILTRO_VERDE" }), "FILTRO_AMARILLO", 70, "Test incompleto");
    expect(text(lines)).toContain("queremos conversar un punto");
    expect(text(lines)).toContain("Test incompleto");
    expect(text(lines)).not.toContain("acordar la entrega");
  });

  it("estado guardado AMARILLO pero triaje VERDE → videollamada", () => {
    const lines = foundationResponseLines(app({ status: "FILTRO_AMARILLO" }), "FILTRO_VERDE", 95, null);
    expect(text(lines)).toContain("acordar la entrega");
  });

  it("solicitud ya gestionada (APROBADO) y no Roja conserva el mensaje de entrega", () => {
    const lines = foundationResponseLines(app({ status: "APROBADO" }), "FILTRO_AMARILLO", 70, null);
    expect(text(lines)).toContain("acordar la entrega");
  });
});
