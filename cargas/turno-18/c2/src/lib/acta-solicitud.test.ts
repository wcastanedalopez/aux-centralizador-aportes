/**
 * S7 · D4 · Lógica del Acta extraída de LegalAdoptionContract (V1) para compartirla con la V2.
 * Se escribió ANTES de la implementación. Conserva: las 3 autorizaciones legales (Leyes 1774, 1581 y 527),
 * el sello SHA-256, el orden "primero el celular, después la huella" y los mensajes de WhatsApp de la V1.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApplicationRecord } from "./types";

const guardadas: unknown[] = [];
const registros: unknown[] = [];
vi.mock("@/lib/retencion-dispositivo", async (orig) => ({
  ...(await orig<typeof import("./retencion-dispositivo")>()),
  saveActa: vi.fn(async (a: unknown) => void guardadas.push(a)),
}));
vi.mock("@/lib/supabase-service", () => ({
  registerContract: vi.fn(async (i: unknown) => {
    registros.push(i);
    return { ok: true, message: "Modo demo: huella del acta guardada solo en este navegador." };
  }),
}));

import { AUTORIZACIONES_ACTA, camposDelActa, enlaceConfirmacionActa, enlaceRadicadoAdoptante, etiquetaFirmar, pasosFaltantesActa, sellarActa, sha256Hex } from "./acta-solicitud";
import { buildClauses } from "@/data/legal-contrato";

const aplicacion = {
  id: "app-1",
  petId: "pet-1",
  petName: "Brisa",
  petCity: "Armenia",
  petSpecies: "PERRO",
  petSpecialCondition: null,
  applicantName: "Laura Gómez Ríos",
  applicantWhatsapp: "3005550001",
  source: "DEMO",
} as unknown as ApplicationRecord;

const completo = { nombre: "Laura Gómez Ríos", cedulaValida: true, direccion: "La Castellana, Armenia", celularValido: true, firma: true, autorizaciones: [true, true, true] as [boolean, boolean, boolean] };

beforeEach(() => {
  guardadas.length = 0;
  registros.length = 0;
});

describe("las 3 autorizaciones legales (textos de la V1, sin cambios)", () => {
  it("son exactamente tres, con su ley", () => {
    expect(AUTORIZACIONES_ACTA.map((a) => a.id)).toEqual(["1774", "1581", "527"]);
    expect(AUTORIZACIONES_ACTA[0]!.texto).toBe("Acepto las obligaciones de bienestar, esterilización, no cesión y retorno (Ley 84 de 1989 y Ley 1774 de 2016).");
    expect(AUTORIZACIONES_ACTA[1]!.texto).toBe("Autorizo el tratamiento de mis datos para el seguimiento post-adopción (Ley 1581 de 2012).");
    expect(AUTORIZACIONES_ACTA[2]!.texto).toBe("Acepto firmar electrónicamente con mi trazo, el sello SHA-256 y mi confirmación por WhatsApp (Ley 527 de 1999).");
  });
});

describe("pasos que faltan para firmar", () => {
  it("todo completo → 0", () => expect(pasosFaltantesActa(completo)).toBe(0));
  it("cuenta cada requisito de la V1: nombre ≥ 5, cédula válida, dirección ≥ 6, celular válido, firma y las 3 casillas", () => {
    expect(pasosFaltantesActa({ ...completo, nombre: "Ana" })).toBe(1);
    expect(pasosFaltantesActa({ ...completo, direccion: "Cra 1" })).toBe(1);
    expect(pasosFaltantesActa({ ...completo, cedulaValida: false })).toBe(1);
    expect(pasosFaltantesActa({ ...completo, celularValido: false })).toBe(1);
    expect(pasosFaltantesActa({ ...completo, firma: false })).toBe(1);
    expect(pasosFaltantesActa({ ...completo, autorizaciones: [true, false, false] })).toBe(2);
    expect(pasosFaltantesActa({ nombre: "", cedulaValida: false, direccion: "", celularValido: false, firma: false, autorizaciones: [false, false, false] })).toBe(8);
  });
  it("etiqueta del botón de firma", () => {
    expect(etiquetaFirmar(0)).toBe("Firmar y sellar el acta");
    expect(etiquetaFirmar(1)).toBe("Falta 1 paso para firmar el acta");
    expect(etiquetaFirmar(6)).toBe("Faltan 6 pasos para firmar el acta");
  });
});

describe("camposDelActa (los mismos que armaba la V1)", () => {
  const entrada = {
    numero: "ACTA-ARM-20261213-ABCD",
    aplicacion,
    pet: null,
    organizacion: "Fundación de Armenia",
    representante: "  ",
    nombre: "  Laura Gómez Ríos ",
    cedulaNormalizada: "1094123456",
    cedulaCruda: "1094 123 456",
    direccion: " La Castellana ",
    celularNormalizado: "3005550001",
    celularCrudo: "300 555 0001",
    plazoEsterilizacion: 60,
    diasPrueba: 0,
    fecha: "13 de diciembre de 2026",
  };
  it("representante vacío → 'Representante de la organización'; recorta nombre y dirección; usa la cédula y el celular normalizados", () => {
    const f = camposDelActa(entrada);
    expect(f.orgRepresentative).toBe("Representante de la organización");
    expect(f.adopterName).toBe("Laura Gómez Ríos");
    expect(f.adopterAddress).toBe("La Castellana");
    expect(f.adopterDocument).toBe("1094123456");
    expect(f.adopterPhone).toBe("3005550001");
    expect(f.city).toBe("Armenia");
    expect(f.petSex).toBe("HEMBRA");
    expect(f.petAgeLabel).toBe("edad registrada por la organización");
    expect(f.petIsSterilized).toBe(false);
    expect(f.petIsVaccinated).toBe(false);
  });
  it("sin cédula o celular válidos, usa lo escrito (para que el documento no quede vacío)", () => {
    const f = camposDelActa({ ...entrada, cedulaNormalizada: null, celularNormalizado: null });
    expect(f.adopterDocument).toBe("1094 123 456");
    expect(f.adopterPhone).toBe("300 555 0001");
  });
});

describe("sha256Hex", () => {
  it("coincide con el vector conocido de 'abc'", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("enlaces de WhatsApp del acta (mismo texto que la V1)", () => {
  const f = camposDelActa({
    numero: "ACTA-ARM-20261213-ABCD", aplicacion, pet: null, organizacion: "Fundación de Armenia", representante: "Marta R.", nombre: "Laura Gómez Ríos",
    cedulaNormalizada: "1094123456", cedulaCruda: "1094123456", direccion: "La Castellana", celularNormalizado: "3005550001", celularCrudo: "3005550001",
    plazoEsterilizacion: 60, diasPrueba: 0, fecha: "13 de diciembre de 2026",
  });
  const sello = { hash: "a".repeat(64), at: "13 de diciembre de 2026, 9:00:00" };
  it("confirmación de firma: sin número (el adoptante elige el chat), con radicado y sello", () => {
    const url = decodeURIComponent(enlaceConfirmacionActa(f, "ACTA-ARM-20261213-ABCD", sello));
    expect(url).toContain("Radicado: ACTA-ARM-20261213-ABCD");
    expect(url).toContain(`Sello SHA-256: ${"a".repeat(64)}`);
    expect(url).toContain("Confirmo desde mi WhatsApp que firmé esta acta y recibí copia en PDF.");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
  });
  it("radicado al adoptante: a su número, con los 16 primeros caracteres del sello", () => {
    const url = decodeURIComponent(enlaceRadicadoAdoptante("3005550001", f, "ACTA-ARM-20261213-ABCD", sello)!);
    expect(url).toContain("wa.me/573005550001");
    expect(url).toContain(`Sello: ${"a".repeat(16)}…`);
  });
  it("sin celular válido no hay enlace de radicado", () => {
    expect(enlaceRadicadoAdoptante(null, f, "X", sello)).toBeNull();
  });
});

describe("sellarActa: primero el celular, después la huella (funciona sin conexión)", () => {
  it("avisa el sello, guarda el acta en la bóveda y registra solo la huella (nunca la cédula) en el servidor", async () => {
    const f = camposDelActa({
      numero: "ACTA-ARM-20261213-ABCD", aplicacion, pet: null, organizacion: "Fundación de Armenia", representante: "Marta R.", nombre: "Laura Gómez Ríos",
      cedulaNormalizada: "1094123456", cedulaCruda: "1094123456", direccion: "La Castellana", celularNormalizado: "3005550001", celularCrudo: "3005550001",
      plazoEsterilizacion: 60, diasPrueba: 0, fecha: "13 de diciembre de 2026",
    });
    const orden: string[] = [];
    const r = await sellarActa({
      aplicacion, numero: "ACTA-ARM-20261213-ABCD", campos: f, clausulas: buildClauses(f), firma: "data:image/png;base64,AAA",
      alSellar: () => orden.push("sello"), alFallarGuardado: () => orden.push("fallo-guardado"),
    });
    expect(orden).toEqual(["sello"]);
    expect(guardadas).toHaveLength(1);
    expect(registros).toHaveLength(1);
    const pedido = registros[0] as Record<string, unknown>;
    expect(Object.keys(pedido).sort()).toEqual(["applicationId", "contractNumber", "documentSha256", "petId", "signerName"]);
    expect(pedido.applicationId).toBeNull(); // origen DEMO: no es una solicitud del servidor
    expect(pedido.documentSha256).toBe(r.sello.hash);
    expect(JSON.stringify(pedido)).not.toContain("1094123456");
    expect(r.mensaje).toMatch(/huella/);
  });
});
