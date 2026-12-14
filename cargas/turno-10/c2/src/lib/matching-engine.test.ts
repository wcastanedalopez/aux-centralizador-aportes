import { describe, expect, it } from "vitest";
import { calculateEthicalMatch, clampLevel, DEFAULT_MATCHING_CONFIG, type MatchAdopterInput, type MatchPetInput } from "@/lib/matching-engine";
import { buildAdopterProfile, computePsychometrics, QUESTIONS, sanitizeAnswers, shuffledOptions } from "@/lib/psychometrics";
import type { HousingContext } from "@/lib/types";

const HOUSE_OK: HousingContext = { housingType: "CASA_CON_PATIO", isRented: false, hasLandlordPermission: true, hasSafetyNets: true };

function pet(over: Partial<MatchPetInput> = {}): MatchPetInput {
  return {
    vector: { E: 3, S: 3, T: 2, F: 2, C: 3 },
    species: "PERRO",
    requiresEnclosedYard: false,
    specialCondition: null,
    ...over,
  };
}

function adopter(over: Partial<MatchAdopterInput> = {}): MatchAdopterInput {
  return {
    vector: { E: 3, S: 4, T: 4, F: 4, C: 1 },
    housing: HOUSE_OK,
    flags: [],
    tags: [],
    ...over,
  };
}

describe("calculateEthicalMatch · pruebas de borde", () => {
  it("emparejamiento ideal da Filtro Verde y 100%", () => {
    const r = calculateEthicalMatch(pet(), adopter());
    expect(r.status).toBe("FILTRO_VERDE");
    expect(r.score).toBe(100);
    expect(r.knockouts).toHaveLength(0);
  });

  it("BUG CORREGIDO: gato tímido (C=1) con niños pequeños (C=5) es Filtro Rojo, no 100%", () => {
    const r = calculateEthicalMatch(
      pet({ species: "GATO", vector: { E: 1, S: 2, T: 2, F: 2, C: 1 } }),
      adopter({ vector: { E: 1, S: 4, T: 4, F: 4, C: 5 } }),
    );
    expect(r.status).toBe("FILTRO_ROJO");
    expect(r.score).toBeLessThanOrEqual(25);
    expect(r.knockouts.join(" ")).toMatch(/Riesgo de seguridad/);
  });

  it("BUG CORREGIDO: hogar santuario (C=1) NO penaliza a un animal que debe ser único (C=1)", () => {
    const r = calculateEthicalMatch(pet({ vector: { E: 3, S: 3, T: 2, F: 2, C: 1 } }), adopter({ vector: { E: 3, S: 4, T: 4, F: 4, C: 1 } }));
    expect(r.dimensionScores.C).toBe(100);
  });

  it("arriendo sin permiso es knock-out aunque el vector sea perfecto", () => {
    const r = calculateEthicalMatch(pet(), adopter({ housing: { ...HOUSE_OK, isRented: true, hasLandlordPermission: false } }));
    expect(r.status).toBe("FILTRO_ROJO");
  });

  it("bandera BLOQUEO del test (rechaza esterilización) fuerza Filtro Rojo", () => {
    const r = calculateEthicalMatch(pet(), adopter({ flags: ["RECHAZA_ESTERILIZACION"] }));
    expect(r.status).toBe("FILTRO_ROJO");
  });

  it("bandera REDIRECCION sugiere hogar de paso sin bloquear", () => {
    const r = calculateEthicalMatch(pet(), adopter({ flags: ["PROYECCION_MUDANZA_CORTA"] }));
    expect(r.redirectSuggested).toBe(true);
    expect(r.status).toBe("FILTRO_AMARILLO");
  });

  it("energía es simétrica: humano muy activo con animal senior también resta", () => {
    const r = calculateEthicalMatch(pet({ vector: { E: 1, S: 3, T: 2, F: 2, C: 3 } }), adopter({ vector: { E: 5, S: 4, T: 4, F: 4, C: 1 } }));
    expect(r.dimensionScores.E).toBe(100 - 4 * DEFAULT_MATCHING_CONFIG.penaltyPerPoint.E);
  });

  it("capacidad: humano que supera la demanda no se penaliza", () => {
    const r = calculateEthicalMatch(pet({ vector: { E: 3, S: 2, T: 2, F: 2, C: 3 } }), adopter({ vector: { E: 3, S: 5, T: 5, F: 5, C: 1 } }));
    expect(r.dimensionScores.S).toBe(100);
    expect(r.dimensionScores.T).toBe(100);
    expect(r.dimensionScores.F).toBe(100);
  });

  it("perro que requiere patio en apartamento resta y alerta", () => {
    const r = calculateEthicalMatch(pet({ requiresEnclosedYard: true }), adopter({ housing: { ...HOUSE_OK, housingType: "APARTAMENTO" } }));
    expect(r.score).toBe(100 - DEFAULT_MATCHING_CONFIG.yardInApartmentPenalty);
    expect(r.status).not.toBe("FILTRO_VERDE");
  });

  it("gato en apartamento sin mallas queda en Amarillo con compromiso, no en Rojo", () => {
    const r = calculateEthicalMatch(pet({ species: "GATO" }), adopter({ housing: { ...HOUSE_OK, housingType: "APARTAMENTO", hasSafetyNets: false } }));
    expect(r.status).toBe("FILTRO_AMARILLO");
    expect(r.alerts.join(" ")).toMatch(/mallas/);
  });

  it("valores corruptos (NaN, 9, -2, texto) se fuerzan a 1..5 sin romper", () => {
    expect(clampLevel(Number.NaN)).toBe(3);
    expect(clampLevel(9)).toBe(5);
    expect(clampLevel(-2)).toBe(1);
    expect(clampLevel("4")).toBe(4);
    const r = calculateEthicalMatch(
      pet({ vector: { E: Number.NaN, S: 99, T: -1, F: 3, C: 3 } }),
      adopter(),
    );
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it("los pesos del JSON suman 1", () => {
    const sum = Object.values(DEFAULT_MATCHING_CONFIG.weights).reduce((a, b) => a + b, 0);
    expect(Math.abs(sum - 1)).toBeLessThan(1e-9);
  });
});

describe("psicometría del adoptante", () => {
  it("ignora respuestas inventadas (manipulación del navegador)", () => {
    const clean = sanitizeAnswers({ q1_frustracion_adaptacion: "q1_z", q2_presencia_diaria: "q2_a", hack: "x" });
    expect(clean).toEqual({ q2_presencia_diaria: "q2_a" });
  });

  it("vivienda y ética ya NO contaminan la dimensión T (corrección de validez de constructo)", () => {
    const r = computePsychometrics({ q1_frustracion_adaptacion: "q1_d", q4_vivienda_dos_anos: "q4_a" });
    expect(r.vector.T).toBe(1);
    expect(r.flags).toContain("BAJA_TOLERANCIA_CRITICA");
  });

  it("perfil completo con arriendo sin permiso queda en ruta APADRINAR", () => {
    const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options[0]!.id]));
    answers.q4_vivienda_dos_anos = "q4_c";
    const profile = buildAdopterProfile({
      fullName: "Prueba",
      whatsapp: "3001234567",
      city: "Riohacha",
      housingType: "CASA",
      hasSafetyNets: false,
      answers,
    });
    expect(profile.housing.isRented).toBe(true);
    expect(profile.housing.hasLandlordPermission).toBe(false);
    expect(profile.recommendedPath).toBe("APADRINAR");
    expect(profile.measured).toEqual(["E", "S", "T", "F", "C"]);
  });

  it("el barajado conserva todas las opciones y es estable por sesión", () => {
    const q = QUESTIONS[0]!;
    const a = shuffledOptions(q, 12345).map((o) => o.id);
    const b = shuffledOptions(q, 12345).map((o) => o.id);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual(q.options.map((o) => o.id).sort());
  });
});

describe("panel de la fundación · evaluate (QA-01, QA-02)", () => {
  const FULL = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options[0]!.id]));
  const base = {
    id: "aaaaaaaa-0000-4000-8000-000000000009",
    createdAt: "2026-12-01T15:00:00.000Z",
    type: "ADOPCION" as const,
    status: "FILTRO_VERDE" as const,
    petId: "00000000-0000-4000-8000-000000000101",
    petName: "Brisa",
    petCity: "Riohacha" as const,
    petPhoto: null,
    // Compatible con las opciones "a" de las 7 preguntas (E=5 por q2_a+q5_a, C=1 por q6_a).
    petVector: { E: 5, S: 3, T: 2, F: 2, C: 1 },
    petRequiresYard: false,
    petSpecies: "PERRO" as const,
    petSpecialCondition: null,
    applicantName: "Prueba",
    applicantWhatsapp: "3005550009",
    applicantCity: "Riohacha" as const,
    housing: HOUSE_OK,
    answers: FULL,
    shieldFlag: false,
    shieldSeverity: null,
    spamSuspect: false,
    notes: null,
    source: "DEMO" as const,
  };

  it("BUG CORREGIDO: 0 de 7 respuestas con estado VERDE → Amarillo con aviso de test incompleto", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const e = evaluate({ ...base, answers: {} });
    expect(e.triage).toBe("FILTRO_AMARILLO");
    expect(e.incomplete).toBe(true);
    expect(e.answeredCount).toBe(0);
  });

  it("BUG CORREGIDO: omitir la pregunta de vivienda (6/7) nunca llega a Verde", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const answers = { ...FULL };
    delete answers.q4_vivienda_dos_anos;
    const e = evaluate({ ...base, answers, housing: { ...HOUSE_OK, isRented: false } });
    expect(e.triage).toBe("FILTRO_AMARILLO");
    expect(e.incomplete).toBe(true);
  });

  it("BUG CORREGIDO: la vivienda sale de la respuesta q4, no del payload (q4_a + payload 'arriendo sin permiso')", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const e = evaluate({ ...base, housing: { ...HOUSE_OK, isRented: true, hasLandlordPermission: false } });
    expect(e.housing.isRented).toBe(false);
    expect(e.housing.hasLandlordPermission).toBe(true);
    expect(e.triage).toBe("FILTRO_VERDE");
  });

  it("q4_c con payload 'vivienda propia' se evalúa como arriendo sin permiso (Rojo)", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const e = evaluate({ ...base, answers: { ...FULL, q4_vivienda_dos_anos: "q4_c" } });
    expect(e.housing.isRented).toBe(true);
    expect(e.housing.hasLandlordPermission).toBe(false);
    expect(e.triage).toBe("FILTRO_ROJO");
  });

  it("test incompleto con una respuesta BLOQUEO sigue en Rojo (el tope es Amarillo, nunca suaviza)", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const e = evaluate({ ...base, answers: { q7_compromiso_etico: "q7_d" } });
    expect(e.incomplete).toBe(true);
    expect(e.triage).toBe("FILTRO_ROJO");
  });

  it("test completo y sano sigue en Verde y sin aviso", async () => {
    const { evaluate } = await import("@/components/FoundationTriageDashboard");
    const e = evaluate(base);
    expect(e.incomplete).toBe(false);
    expect(e.answeredCount).toBe(QUESTIONS.length);
    expect(e.triage).toBe("FILTRO_VERDE");
  });
});

describe("coherencia del modo demo", () => {
  it("las solicitudes semilla no disparan la alerta de manipulación (estado guardado = recalculado)", async () => {
    const { DEMO_APPLICATIONS } = await import("@/data/demo-seed");
    for (const app of DEMO_APPLICATIONS) {
      if (app.shieldFlag) continue;
      const psy = computePsychometrics(app.answers);
      const r = calculateEthicalMatch(
        { vector: app.petVector, species: app.petSpecies, requiresEnclosedYard: app.petRequiresYard, specialCondition: app.petSpecialCondition },
        { vector: psy.vector, housing: app.housing, flags: psy.flags, tags: psy.tags },
      );
      expect(r.status, app.id).toBe(app.status);
    }
  });
});

// ---------------------------------------------------------------------------
// S2 · DOM-02 (decisión de la Psicóloga): con una bandera BLOQUEO DE BIENESTAR
// (TENENCIA_AISLADA, RECHAZA_ESTERILIZACION) la persona SOLO puede apadrinar.
// SIN_PERMISO_VIVIENDA es de CONTEXTO: se comporta exactamente como antes de S2.
// ---------------------------------------------------------------------------
describe("DOM-02 · banderas de bienestar → solo apadrinar", () => {
  const SANO = {
    q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_a", q3_imprevisto_veterinario: "q3_a", q4_vivienda_dos_anos: "q4_a",
    q5_ritmo_de_vida: "q5_b", q6_hogar_convivencia: "q6_a", q7_compromiso_etico: "q7_a",
  };
  const perfil = (over: Record<string, string>) =>
    buildAdopterProfile({ fullName: "x", whatsapp: "", city: "Armenia", housingType: "CASA", hasSafetyNets: true, answers: { ...SANO, ...over } });

  it("la clasificación es la de DOM-02 y cada bandera de bienestar existe en el test con severidad BLOQUEO", async () => {
    const { BANDERAS_BIENESTAR } = await import("@/lib/tipos-solicitud");
    const { FLAG_DEFINITIONS } = await import("@/lib/matching-engine");
    expect([...BANDERAS_BIENESTAR].sort()).toEqual(["RECHAZA_ESTERILIZACION", "TENENCIA_AISLADA"]);
    for (const f of BANDERAS_BIENESTAR) expect(FLAG_DEFINITIONS[f]?.severity, f).toBe("BLOQUEO");
    expect(BANDERAS_BIENESTAR).not.toContain("SIN_PERMISO_VIVIENDA");
  });

  it("RECHAZA_ESTERILIZACION (q7_d) → solo APADRINAMIENTO", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    expect(tiposPermitidos(perfil({ q7_compromiso_etico: "q7_d" }))).toEqual(["APADRINAMIENTO"]);
  });

  it("TENENCIA_AISLADA (q5_d) → solo APADRINAMIENTO", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    expect(tiposPermitidos(perfil({ q5_ritmo_de_vida: "q5_d" }))).toEqual(["APADRINAMIENTO"]);
  });

  it("el perfil de riesgo completo (Pedro: q4_c + q5_d + q7_d) → solo APADRINAMIENTO", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    const pedro = perfil({ q1_frustracion_adaptacion: "q1_d", q2_presencia_diaria: "q2_d", q3_imprevisto_veterinario: "q3_d", q4_vivienda_dos_anos: "q4_c", q5_ritmo_de_vida: "q5_d", q6_hogar_convivencia: "q6_d", q7_compromiso_etico: "q7_d" });
    expect(tiposPermitidos(pedro)).toEqual(["APADRINAMIENTO"]);
  });

  it("anti-manipulación: banderas borradas del perfil guardado se recalculan desde las respuestas", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    const alterado = { ...perfil({ q7_compromiso_etico: "q7_d" }), flags: [] };
    expect(tiposPermitidos(alterado)).toEqual(["APADRINAMIENTO"]);
  });

  it("si la persona tenía elegido Adoptar u Hogar de paso, el tipo efectivo pasa a APADRINAMIENTO", async () => {
    const { tipoEfectivo } = await import("@/lib/tipos-solicitud");
    const p = perfil({ q5_ritmo_de_vida: "q5_d" });
    expect(tipoEfectivo("ADOPCION", p)).toBe("APADRINAMIENTO");
    expect(tipoEfectivo("HOGAR_DE_PASO", p)).toBe("APADRINAMIENTO");
    expect(tipoEfectivo("APADRINAMIENTO", p)).toBe("APADRINAMIENTO");
  });

  it("NO REGRESIÓN: solo SIN_PERMISO_VIVIENDA (q4_c) conserva los 3 tipos y el mismo triaje de antes", async () => {
    const { tiposPermitidos, tipoEfectivo } = await import("@/lib/tipos-solicitud");
    const p = perfil({ q4_vivienda_dos_anos: "q4_c" });
    expect(p.flags).toEqual(["SIN_PERMISO_VIVIENDA"]);
    expect(tiposPermitidos(p)).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
    for (const t of ["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"] as const) expect(tipoEfectivo(t, p)).toBe(t);
    // Mismo motor: Rojo por arriendo sin permiso (la ficha sigue bloqueando solo "Adoptar", como antes de S2).
    const r = calculateEthicalMatch(pet(), adopter({ flags: p.flags, housing: p.housing }));
    expect(r.status).toBe("FILTRO_ROJO");
  });

  it("sin banderas, y con banderas REDIRECCION o ALERTA, se conservan los 3 tipos", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    expect(tiposPermitidos(perfil({}))).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
    expect(tiposPermitidos(perfil({ q4_vivienda_dos_anos: "q4_d", q2_presencia_diaria: "q2_d" }))).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
    expect(tiposPermitidos(perfil({ q6_hogar_convivencia: "q6_d" }))).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
  });

  it("PENDIENTE PSICÓLOGA: RECHAZA_SEGUIMIENTO (q7_c, BLOQUEO sin clasificar) queda como hoy (3 tipos)", async () => {
    const { tiposPermitidos } = await import("@/lib/tipos-solicitud");
    expect(tiposPermitidos(perfil({ q7_compromiso_etico: "q7_c" }))).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
  });

  it("la postulación en Modo Demo también lo impide (paridad con la 0006): ADOPCION con q7_d → no se registra", async () => {
    const { submitApplication } = await import("@/lib/supabase-service");
    const { DEMO_PETS } = await import("@/data/demo-seed");
    const p = { ...perfil({ q7_compromiso_etico: "q7_d" }), whatsapp: "3001234567" };
    for (const type of ["ADOPCION", "HOGAR_DE_PASO"] as const) {
      const r = await submitApplication({ pet: DEMO_PETS[0]!, profile: p, type, clientScore: 20, clientStatus: "FILTRO_ROJO", consentHabeasData: true, honeypot: "" });
      expect(r.ok, type).toBe(false);
      expect(r.message).not.toMatch(/rechaz/i);
      expect(r.message).toMatch(/apadrin/i);
    }
  });

  it("las solicitudes semilla del Modo Demo respetan DOM-02", async () => {
    const { DEMO_APPLICATIONS } = await import("@/data/demo-seed");
    const { BANDERAS_BIENESTAR } = await import("@/lib/tipos-solicitud");
    for (const app of DEMO_APPLICATIONS) {
      const flags = computePsychometrics(app.answers).flags;
      if (flags.some((f) => (BANDERAS_BIENESTAR as readonly string[]).includes(f))) expect(app.type, app.id).toBe("APADRINAMIENTO");
    }
  });
});

// ---------------------------------------------------------------------------
// S2 · Catálogo solo tras el test (V1): guarda de /catalogo y /mascota/:id.
// ---------------------------------------------------------------------------
describe("Guarda del test · catálogo solo tras el test", () => {
  it("protege el catálogo y la ficha, y nada más", async () => {
    const { rutaRequiereTest } = await import("@/lib/guarda-test");
    for (const r of ["/catalogo", "/catalogo/", "/catalogo?modo=apadrinar", "/mascota/00000000-0000-4000-8000-000000000101", "/mascota/no-existe"]) expect(rutaRequiereTest(r), r).toBe(true);
    for (const r of ["/", "/test", "/publicar", "/panel", "/contrato", "/seguimiento", "/escudo", "/ingresar", "/privacidad", "/catalogos", "/mascotas"]) expect(rutaRequiereTest(r), r).toBe(false);
  });

  it("tras el test vuelve a la ruta pedida (catálogo o ficha) y nunca a otro sitio", async () => {
    const { destinoTrasTest } = await import("@/lib/guarda-test");
    expect(destinoTrasTest("/mascota/00000000-0000-4000-8000-000000000101")).toBe("/mascota/00000000-0000-4000-8000-000000000101");
    expect(destinoTrasTest("/catalogo?modo=apadrinar")).toBe("/catalogo?modo=apadrinar");
    for (const malo of [undefined, null, 42, "", "https://evil.example/catalogo", "//evil.example/mascota/1", "/panel", "/publicar", "javascript:alert(1)", "/mascota/../panel"]) {
      expect(destinoTrasTest(malo), String(malo)).toBe("/catalogo");
    }
  });

  it("sin perfil no hay acceso; con perfil vigente sí", async () => {
    const { puedeVerCatalogo } = await import("@/lib/guarda-test");
    expect(puedeVerCatalogo(null)).toBe(false);
    expect(puedeVerCatalogo(buildAdopterProfile({ fullName: "x", whatsapp: "", city: "Riohacha", housingType: "CASA", hasSafetyNets: false, answers: {} }))).toBe(false);
    const p = buildAdopterProfile({
      fullName: "x", whatsapp: "", city: "Riohacha", housingType: "CASA", hasSafetyNets: false,
      answers: Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options[0]!.id])),
    });
    expect(puedeVerCatalogo(p)).toBe(true);
  });
});
