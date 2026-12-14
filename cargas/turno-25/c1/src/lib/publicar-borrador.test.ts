/**
 * S7 · D4 · Lógica del expediente de PetQuickTagger (V1) extraída para compartirla con la V2.
 * Se escribió ANTES de la implementación. Las reglas son las de la V1: hasta 3 fotos, historia que se
 * escribe sola, etiquetas rápidas que fijan dimensiones, ciudad de la organización.
 */
import { describe, expect, it } from "vitest";
import { alternarEtiqueta, armarBorradorAnimal, BORRADOR_VACIO, CLAVE_BORRADOR, ETAPAS_EDAD, historiaAutomatica, MAX_FOTOS, organizacionElegida, puedeGuardarAnimal } from "./publicar-borrador";

const org = { id: "o1", name: "Fundación de Armenia", city: "Armenia" as const, verified: true };

describe("constantes de la V1", () => {
  it("hasta 3 fotos (photo_paths ≤ 3), borrador compartido y 4 etapas de edad", () => {
    expect(MAX_FOTOS).toBe(3);
    expect(CLAVE_BORRADOR).toBe("borrador-expediente-v1");
    expect(ETAPAS_EDAD.map((e) => e.months)).toEqual([4, 18, 48, 96]);
    expect(BORRADOR_VACIO).toMatchObject({ name: "", species: "PERRO", sex: "HEMBRA", size: "MEDIANO", ageMonths: 18, status: "DISPONIBLE_ADOPCION", isSterilized: true, isVaccinated: true });
    expect(BORRADOR_VACIO.vector).toEqual({ E: 3, S: 3, T: 2, F: 2, C: 3 });
  });
});

describe("alternarEtiqueta", () => {
  it("activar una etiqueta con `sets` fija la dimensión; desactivarla NO la restaura (como la V1)", () => {
    const a = alternarEtiqueta(BORRADOR_VACIO, "ama_ninos");
    expect(a.tags).toEqual(["ama_ninos"]);
    expect(a.vector.C).toBe(5);
    const b = alternarEtiqueta(a, "ama_ninos");
    expect(b.tags).toEqual([]);
    expect(b.vector.C).toBe(5);
  });
  it("una etiqueta sin `sets` no toca el vector", () => {
    const a = alternarEtiqueta(BORRADOR_VACIO, "apto_apartamento");
    expect(a.vector).toEqual(BORRADOR_VACIO.vector);
  });
});

describe("historiaAutomatica", () => {
  it("usa el nombre, la etapa, el estado y lo de salud; la ciudad sale de la organización", () => {
    const d = { ...BORRADOR_VACIO, name: "Coco", ageMonths: 48, tags: ["apto_apartamento"] };
    const h = historiaAutomatica(d, "Armenia");
    expect(h).toBe("Coco es un perro adulto rescatado en Armenia que está listo para una familia definitiva. Se caracteriza por: ideal para apartamento. Se entrega esterilizado. Vacunas al día.");
  });
  it("sin nombre ni organización: 'Este peludo' / 'Esta michi' y 'nuestra ciudad'", () => {
    expect(historiaAutomatica(BORRADOR_VACIO, null)).toContain("Este peludo es un perro joven rescatado en nuestra ciudad");
    expect(historiaAutomatica({ ...BORRADOR_VACIO, species: "GATO", status: "URGENTE_HOGAR_PASO", isSterilized: false, isVaccinated: false }, null)).toBe(
      "Esta michi es un gato joven rescatado en nuestra ciudad que necesita con urgencia un hogar de paso. Se entrega con compromiso de esterilización. Vacunación en curso.",
    );
  });
});

describe("armarBorradorAnimal", () => {
  it("la ciudad es la de la organización; las etiquetas de salud van como condición especial; el patio sale de las etiquetas", () => {
    const d = { ...BORRADOR_VACIO, name: "  Coco  ", tags: ["tratamiento_activo", "necesita_patio"] };
    const p = armarBorradorAnimal(d, org, "id-1");
    expect(p).toMatchObject({ id: "id-1", orgId: "o1", orgName: "Fundación de Armenia", name: "Coco", city: "Armenia", specialCondition: "En tratamiento (busca padrinos)", requiresEnclosedYard: true, acceptsRemoteSponsorship: true });
    expect(p.story.length).toBeGreaterThan(10);
  });
  it("recorta el nombre a 40 y la historia a 600 caracteres; usa la historia propia si existe", () => {
    const p = armarBorradorAnimal({ ...BORRADOR_VACIO, name: "N".repeat(60), customStory: "H".repeat(700) }, org, "x");
    expect(p.name).toHaveLength(40);
    expect(p.story).toHaveLength(600);
    expect(armarBorradorAnimal({ ...BORRADOR_VACIO, name: "Coco" }, org, "x").specialCondition).toBeNull();
  });
});

describe("puedeGuardarAnimal", () => {
  it("exige organización, nombre de 2 o más letras y que no haya trabajo en curso", () => {
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Co" }, org, false, null)).toBe(true);
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "C" }, org, false, null)).toBe(false);
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Coco" }, null, false, null)).toBe(false);
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Coco" }, org, true, null)).toBe(false);
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Coco" }, org, false, "Comprimiendo 1 de 2…")).toBe(false);
  });
});

describe("organizacionElegida (V2: la organizacion sale de la membresia)", () => {
  const editor = { role: "ORG_EDITOR" as const, orgId: "o1", orgName: "[DEMO] Fundacion Huellas" };
  const lista = [org, { id: "o2", name: "Otra", city: "Riohacha" as const, verified: true }];

  it("ORG_EDITOR: la organizacion queda elegida sola, con su nombre, y se puede guardar", () => {
    const elegida = organizacionElegida({ orgs: lista, membership: editor, orgIdBorrador: "", ciudadRespaldo: "Armenia" });
    expect(elegida?.id).toBe("o1");
    expect(elegida?.name).toBeTruthy();
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Coco" }, elegida, false, null)).toBe(true);
  });

  it("ORG_EDITOR: aunque la lista de organizaciones llegue vacia, usa nombre y id de la membresia", () => {
    const elegida = organizacionElegida({ orgs: [], membership: editor, orgIdBorrador: "", ciudadRespaldo: "Riohacha" });
    expect(elegida).toMatchObject({ id: "o1", name: "[DEMO] Fundacion Huellas", city: "Riohacha" });
    expect(puedeGuardarAnimal({ ...BORRADOR_VACIO, name: "Coco" }, elegida, false, null)).toBe(true);
  });

  it("ORG_EDITOR: ignora el orgId del borrador (siempre la suya)", () => {
    expect(organizacionElegida({ orgs: lista, membership: editor, orgIdBorrador: "o2", ciudadRespaldo: "Armenia" })?.id).toBe("o1");
  });

  it("curaduria: sigue eligiendo con el selector; sin eleccion no hay organizacion", () => {
    const curador = { role: "CURADOR" as const, orgId: null, orgName: null };
    expect(organizacionElegida({ orgs: lista, membership: curador, orgIdBorrador: "", ciudadRespaldo: "Armenia" })).toBeNull();
    expect(organizacionElegida({ orgs: lista, membership: curador, orgIdBorrador: "o2", ciudadRespaldo: "Armenia" })?.id).toBe("o2");
    expect(organizacionElegida({ orgs: [], membership: curador, orgIdBorrador: "o2", ciudadRespaldo: "Armenia" })).toBeNull();
  });
});
