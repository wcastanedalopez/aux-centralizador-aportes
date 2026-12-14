/**
 * S7 · D4 · Lógica del Semáforo extraída de FoundationTriageDashboard (V1) para compartirla con la V2.
 * Se escribió ANTES de la implementación. Las reglas son las de la V1, sin cambios:
 *  - Verde/Amarillo/Rojo/Gestionados; el estado enviado por el navegador NUNCA manda (evaluate() recalcula).
 *  - "Abrir acta" no cambia el estado (A1/QA-04) y no se ofrece en Rojo ni con el acta ya firmada.
 */
import { describe, expect, it } from "vitest";
import type { ApplicationRecord } from "./types";
import { accionWhatsApp, bandejaDe, contarBandejas, evaluate, marcaContactadoAlEscribir, puedeAbrirActa, puedeVerActa, resumenHoy } from "./triaje";

const RESPUESTAS_BUENAS = { q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_a", q3_imprevisto_veterinario: "q3_a", q4_vivienda_dos_anos: "q4_a", q5_ritmo_de_vida: "q5_c", q6_hogar_convivencia: "q6_a", q7_compromiso_etico: "q7_a" };

function app(extra: Partial<ApplicationRecord> = {}): ApplicationRecord {
  return {
    id: "a1",
    createdAt: "2026-12-01T15:00:00.000Z",
    type: "ADOPCION",
    status: "FILTRO_VERDE",
    petId: "p1",
    petName: "Brisa",
    petCity: "Armenia",
    petPhoto: null,
    petVector: { E: 2, S: 3, T: 1, F: 2, C: 5 },
    petRequiresYard: false,
    petSpecies: "PERRO",
    petSpecialCondition: null,
    applicantName: "Laura G.",
    applicantWhatsapp: "3005550001",
    applicantCity: "Armenia",
    housing: { housingType: "CASA_CON_PATIO", isRented: false, hasLandlordPermission: true, hasSafetyNets: true },
    answers: RESPUESTAS_BUENAS,
    shieldFlag: false,
    shieldSeverity: null,
    spamSuspect: false,
    notes: null,
    source: "DEMO",
    ...extra,
  };
}

describe("evaluate y bandejas", () => {
  it("el estado enviado no manda: respuestas con rechazo de esterilización → Rojo aunque diga VERDE", () => {
    const e = evaluate(app({ answers: { ...RESPUESTAS_BUENAS, q7_compromiso_etico: "q7_d" } }));
    expect(e.triage).toBe("FILTRO_ROJO");
    expect(e.tampered).toBe(true);
    expect(bandejaDe(e)).toBe("ROJO");
  });
  it("test incompleto nunca es Verde (QA-01)", () => {
    const e = evaluate(app({ answers: {} }));
    expect(e.incomplete).toBe(true);
    expect(e.triage).not.toBe("FILTRO_VERDE");
  });
  it("alerta del Escudo fuerza Rojo", () => {
    expect(evaluate(app({ shieldFlag: true, shieldSeverity: "ALTA_MALTRATO_ABANDONO" })).triage).toBe("FILTRO_ROJO");
  });
  it("CONTACTADO, APROBADO y DESCARTADO van a Gestionados", () => {
    for (const status of ["CONTACTADO", "APROBADO", "DESCARTADO"] as const) expect(bandejaDe(evaluate(app({ status })))).toBe("GESTIONADOS");
  });
  it("contarBandejas cuenta cada bandeja", () => {
    const lista = [evaluate(app()), evaluate(app({ id: "a2" })), evaluate(app({ id: "a3", status: "APROBADO" })), evaluate(app({ id: "a4", shieldFlag: true }))];
    expect(contarBandejas(lista)).toEqual({ VERDE: 2, AMARILLO: 0, ROJO: 1, GESTIONADOS: 1 });
  });
});

describe("resumenHoy (D-029): solo cifras reales de listApplications", () => {
  it("nuevas = Verde + Amarillo + Rojo (sin gestionadas); en verde = Verde", () => {
    expect(resumenHoy({ VERDE: 2, AMARILLO: 1, ROJO: 1, GESTIONADOS: 7 })).toEqual({ nuevas: 4, enVerde: 2 });
    expect(resumenHoy({ VERDE: 0, AMARILLO: 0, ROJO: 0, GESTIONADOS: 3 })).toEqual({ nuevas: 0, enVerde: 0 });
  });
});

describe("acciones de cada solicitud (mismas etiquetas y reglas que la V1)", () => {
  it("etiqueta de WhatsApp según el semáforo", () => {
    expect(accionWhatsApp("FILTRO_VERDE")).toBe("Citar a videollamada");
    expect(accionWhatsApp("FILTRO_AMARILLO")).toBe("Preguntar la salvedad");
    expect(accionWhatsApp("FILTRO_ROJO")).toBe("Redirigir a apadrinar");
  });
  it("escribir por WhatsApp marca CONTACTADO solo si no está gestionada y no es Rojo", () => {
    expect(marcaContactadoAlEscribir(app(), "FILTRO_VERDE")).toBe(true);
    expect(marcaContactadoAlEscribir(app(), "FILTRO_AMARILLO")).toBe(true);
    expect(marcaContactadoAlEscribir(app(), "FILTRO_ROJO")).toBe(false);
    expect(marcaContactadoAlEscribir(app({ status: "CONTACTADO" }), "FILTRO_VERDE")).toBe(false);
  });
  it("Abrir acta: no en Rojo ni con el acta firmada; Ver acta solo con APROBADO (QA-04)", () => {
    expect(puedeAbrirActa(app(), "FILTRO_VERDE")).toBe(true);
    expect(puedeAbrirActa(app(), "FILTRO_AMARILLO")).toBe(true);
    expect(puedeAbrirActa(app(), "FILTRO_ROJO")).toBe(false);
    expect(puedeAbrirActa(app({ status: "APROBADO" }), "FILTRO_VERDE")).toBe(false);
    expect(puedeVerActa(app({ status: "APROBADO" }))).toBe(true);
    expect(puedeVerActa(app())).toBe(false);
  });
});
