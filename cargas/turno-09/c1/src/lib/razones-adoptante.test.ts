/**
 * S4 · PASO 1 (D-021): lo que el ADOPTANTE puede ver de su compatibilidad.
 * Nunca los knock-outs ni un foundationMessage (textos para la fundación);
 * sí el adopterMessage de sus banderas y las alertas del motor que no vienen de banderas.
 */
import { describe, expect, it } from "vitest";
import { calculateEthicalMatch, FLAG_DEFINITIONS, type MatchAdopterInput, type MatchPetInput } from "@/lib/matching-engine";
import { buildAdopterProfile } from "@/lib/psychometrics";
import { pistaParaAdoptante, textosParaAdoptante } from "@/lib/razones-adoptante";
import type { HousingContext } from "@/lib/types";

const FOUNDATION_MESSAGES = Object.values(FLAG_DEFINITIONS).map((d) => d.foundationMessage);
const HOUSE_OK: HousingContext = { housingType: "CASA_CON_PATIO", isRented: false, hasLandlordPermission: true, hasSafetyNets: true };

const PET: MatchPetInput = { vector: { E: 3, S: 3, T: 2, F: 2, C: 3 }, species: "PERRO", requiresEnclosedYard: false, specialCondition: null };
function adopter(over: Partial<MatchAdopterInput> = {}): MatchAdopterInput {
  return { vector: { E: 3, S: 4, T: 4, F: 4, C: 1 }, housing: HOUSE_OK, flags: [], tags: [], ...over };
}

function todos(t: ReturnType<typeof textosParaAdoptante>): string[] {
  return [...t.fortalezas, ...t.aTenerEnCuenta, ...t.mensajesBanderas];
}

describe("textosParaAdoptante · S4 · D-021", () => {
  it("un perfil con RECHAZA_ESTERILIZACION no devuelve 'Rechaza la esterilización…' ni ningún foundationMessage", () => {
    const a = adopter({ flags: ["RECHAZA_ESTERILIZACION"] });
    const match = calculateEthicalMatch(PET, a);
    expect(match.knockouts, "el motor sigue igual: el knock-out existe para la fundación").toContain(FLAG_DEFINITIONS.RECHAZA_ESTERILIZACION!.foundationMessage);
    const t = textosParaAdoptante(match, a);
    for (const s of todos(t)) {
      expect(s).not.toMatch(/Rechaza la esterilización/);
      expect(FOUNDATION_MESSAGES).not.toContain(s);
    }
    expect(t.mensajesBanderas).toContain(FLAG_DEFINITIONS.RECHAZA_ESTERILIZACION!.adopterMessage);
  });

  it("el perfil de riesgo real (Pedro: q1_d…q7_d) no expone ningún knock-out ni foundationMessage", () => {
    const pedro = buildAdopterProfile({
      fullName: "Pedro Riesgo",
      whatsapp: "",
      city: "Armenia",
      housingType: "APARTAMENTO",
      hasSafetyNets: false,
      answers: {
        q1_frustracion_adaptacion: "q1_d",
        q2_presencia_diaria: "q2_d",
        q3_imprevisto_veterinario: "q3_d",
        q4_vivienda_dos_anos: "q4_c",
        q5_ritmo_de_vida: "q5_d",
        q6_hogar_convivencia: "q6_d",
        q7_compromiso_etico: "q7_d",
      },
    });
    const match = calculateEthicalMatch(PET, pedro);
    expect(match.knockouts.length).toBeGreaterThan(0);
    const t = textosParaAdoptante(match, pedro);
    for (const s of todos(t)) {
      expect(match.knockouts).not.toContain(s);
      expect(FOUNDATION_MESSAGES).not.toContain(s);
    }
    // Una entrada por bandera del perfil, con su texto para el adoptante.
    expect(t.mensajesBanderas).toEqual(pedro.flags.map((f) => FLAG_DEFINITIONS[f]!.adopterMessage));
  });

  it("excluye también los knock-outs que genera el motor (no vienen de banderas)", () => {
    const a = adopter({ vector: { E: 3, S: 4, T: 4, F: 4, C: 5 } });
    const match = calculateEthicalMatch({ ...PET, vector: { ...PET.vector, C: 1 } }, a);
    expect(match.knockouts.some((k) => /Riesgo de seguridad/.test(k))).toBe(true);
    expect(todos(textosParaAdoptante(match, a)).some((s) => /Riesgo de seguridad/.test(s))).toBe(false);
  });

  it("conserva las alertas del motor que no vienen de banderas y las fortalezas", () => {
    const a = adopter({ vector: { E: 1, S: 4, T: 4, F: 4, C: 1 }, flags: ["INESTABILIDAD_HORARIA", "CONFLICTO_TERRITORIAL"] });
    const match = calculateEthicalMatch({ ...PET, vector: { ...PET.vector, E: 5 } }, a);
    const t = textosParaAdoptante(match, a);
    expect(t.aTenerEnCuenta.some((s) => /mucha más energía/.test(s))).toBe(true);
    expect(t.aTenerEnCuenta).not.toContain(FLAG_DEFINITIONS.INESTABILIDAD_HORARIA!.foundationMessage);
    expect(t.aTenerEnCuenta).not.toContain(FLAG_DEFINITIONS.CONFLICTO_TERRITORIAL!.foundationMessage);
    expect(t.mensajesBanderas).toEqual([FLAG_DEFINITIONS.INESTABILIDAD_HORARIA!.adopterMessage, FLAG_DEFINITIONS.CONFLICTO_TERRITORIAL!.adopterMessage]);
    expect(t.fortalezas).toEqual(match.strengths);
  });

  it("ignora banderas desconocidas, no repite mensajes y no modifica el resultado del motor (la fundación lo sigue viendo completo)", () => {
    const a = adopter({ flags: ["RECHAZA_ESTERILIZACION", "RECHAZA_ESTERILIZACION", "NO_EXISTE"] });
    const match = calculateEthicalMatch(PET, a);
    const copia = JSON.parse(JSON.stringify(match));
    const t = textosParaAdoptante(match, a);
    expect(t.mensajesBanderas).toEqual([FLAG_DEFINITIONS.RECHAZA_ESTERILIZACION!.adopterMessage]);
    expect(match).toEqual(copia);
  });
});

describe("pistaParaAdoptante · tarjeta del catálogo", () => {
  it("nunca muestra un knock-out ni una alerta de bandera", () => {
    const a = adopter({ flags: ["RECHAZA_ESTERILIZACION", "PROYECCION_MUDANZA_CORTA"] });
    const match = calculateEthicalMatch(PET, a);
    const pista = pistaParaAdoptante(match);
    if (pista) {
      expect(match.knockouts).not.toContain(pista.texto);
      expect(FOUNDATION_MESSAGES).not.toContain(pista.texto);
    }
  });

  it("prefiere una alerta del motor; si no hay, una fortaleza; si no hay nada, null", () => {
    const conAlerta = calculateEthicalMatch({ ...PET, vector: { ...PET.vector, E: 5 } }, adopter({ vector: { E: 1, S: 4, T: 4, F: 4, C: 1 }, flags: ["RECHAZA_ESTERILIZACION"] }));
    expect(pistaParaAdoptante(conAlerta)).toEqual({ texto: expect.stringMatching(/mucha más energía/), tipo: "aviso" });
    const ideal = calculateEthicalMatch(PET, adopter());
    expect(pistaParaAdoptante(ideal)).toEqual({ texto: ideal.strengths[0], tipo: "fortaleza" });
    expect(pistaParaAdoptante({ strengths: [], alerts: [], knockouts: ["x"] })).toBeNull();
  });
});
