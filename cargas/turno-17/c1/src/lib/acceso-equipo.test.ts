/**
 * S7 · D4 · Guarda de acceso de la zona del equipo (lógica pura, compartida por la V1 y la V2).
 * Se escribió ANTES de la implementación (rojo → verde). Las reglas son las de RequireMembership de la V1:
 * sin sesión → "Acceso para fundaciones"; organización pendiente → sin el Escudo; el resto, permitido.
 */
import { describe, expect, it } from "vitest";
import type { Membership } from "./types";
import { decidirAcceso, organizacionVerificada, rutaRequiereVerificada } from "./acceso-equipo";

const base: Membership = { userId: "u", email: "a@b.co", role: "ORG_EDITOR", orgId: "o", orgName: "Org", orgVerified: true };
const pendiente: Membership = { ...base, orgVerified: false };
const curador: Membership = { ...base, role: "CURADOR", orgId: null, orgVerified: false };
const admin: Membership = { ...base, role: "ADMIN", orgId: null, orgVerified: false };

describe("organizacionVerificada (igual que RequireMembership de la V1)", () => {
  it("editor verificado → true; editor pendiente → false", () => {
    expect(organizacionVerificada(base)).toBe(true);
    expect(organizacionVerificada(pendiente)).toBe(false);
  });
  it("curaduría y administración siempre cuentan como verificadas", () => {
    expect(organizacionVerificada(curador)).toBe(true);
    expect(organizacionVerificada(admin)).toBe(true);
  });
});

describe("decidirAcceso", () => {
  it("mientras carga la membresía, 'cargando' (aunque ya haya una)", () => {
    expect(decidirAcceso({ membership: null, cargando: true, requiereVerificada: false })).toBe("cargando");
    expect(decidirAcceso({ membership: base, cargando: true, requiereVerificada: true })).toBe("cargando");
  });
  it("sin membresía → sin-sesion, también en el Escudo", () => {
    expect(decidirAcceso({ membership: null, cargando: false, requiereVerificada: false })).toBe("sin-sesion");
    expect(decidirAcceso({ membership: null, cargando: false, requiereVerificada: true })).toBe("sin-sesion");
  });
  it("organización pendiente: permitido salvo donde se exige verificación", () => {
    expect(decidirAcceso({ membership: pendiente, cargando: false, requiereVerificada: false })).toBe("permitido");
    expect(decidirAcceso({ membership: pendiente, cargando: false, requiereVerificada: true })).toBe("pendiente");
  });
  it("verificada, curaduría y administración: permitido en todo", () => {
    for (const m of [base, curador, admin]) {
      expect(decidirAcceso({ membership: m, cargando: false, requiereVerificada: true })).toBe("permitido");
      expect(decidirAcceso({ membership: m, cargando: false, requiereVerificada: false })).toBe("permitido");
    }
  });
});

describe("rutaRequiereVerificada: solo el Escudo (como en la V1)", () => {
  it.each([
    ["/escudo", true],
    ["/escudo/", true],
    ["/panel", false],
    ["/publicar", false],
    ["/contrato", false],
  ])("%s → %s", (ruta, esperado) => {
    expect(rutaRequiereVerificada(ruta)).toBe(esperado);
  });
});
