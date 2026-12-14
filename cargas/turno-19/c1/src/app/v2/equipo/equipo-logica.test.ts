/**
 * S7 · D4 · Lógica pura de la zona del equipo V2 (menú por rol, aterrizaje, textos de Hoy y del Escudo).
 * Se escribió ANTES de la implementación (rojo → verde).
 * Regla de oro (HANDOFF §11): la interfaz oculta, la base de datos impide. El menú muestra SOLO lo del rol.
 */
import { describe, expect, it } from "vitest";
import type { Membership } from "@/lib/types";
import { RETENCION_SERVIDOR } from "@/data/politica-privacidad";
import { aterrizajeEquipo, avisoVerificacion, ejemploEscudoVisible, enlacesEquipo, enlacesMovilEquipo, etiquetaRol, fechaLarga, haceTiempo, mesLargo, saludoHoy, textosEscudo } from "./equipo-logica";

const editor: Membership = { userId: "u", email: "marta@fundacion.org", role: "ORG_EDITOR", orgId: "o", orgName: "Fundación de Armenia", orgVerified: true };
const pendiente: Membership = { ...editor, orgVerified: false };
const curador: Membership = { ...editor, role: "CURADOR", orgId: null, orgName: "Curaduría" };
const admin: Membership = { ...editor, role: "ADMIN", orgId: null, orgName: null };
const ctx = (m: Membership, ruta = "/panel", hash = "", nuevas = 0) => ({ membership: m, ruta, hash, nuevas });

describe("menú del equipo: SOLO lo de su rol (precisión m)", () => {
  it("organización verificada: Hoy · Solicitudes · Publicar · Escudo", () => {
    expect(enlacesEquipo(ctx(editor)).map((e) => [e.a, e.etiqueta])).toEqual([
      ["/panel", "Hoy"],
      ["/panel#solicitudes", "Solicitudes"],
      ["/publicar", "Publicar"],
      ["/escudo", "Escudo"],
    ]);
  });
  it("organización pendiente: SIN Escudo (como requireVerified)", () => {
    const m = enlacesEquipo(ctx(pendiente));
    expect(m.map((e) => e.etiqueta)).toEqual(["Hoy", "Solicitudes", "Publicar"]);
    expect(enlacesMovilEquipo(ctx(pendiente)).some((e) => e.a === "/escudo")).toBe(false);
  });
  it("curaduría y administración ven el Escudo (en la V1 cuentan como verificadas)", () => {
    for (const m of [curador, admin]) expect(enlacesEquipo(ctx(m)).map((e) => e.etiqueta)).toContain("Escudo");
  });
  it("nunca enlaza a rutas públicas ni a rutas que no existen (/fundacion, /postular, /animales…)", () => {
    for (const m of [editor, pendiente, curador, admin]) {
      for (const e of [...enlacesEquipo(ctx(m)), ...enlacesMovilEquipo(ctx(m))]) expect(e.a).toMatch(/^\/(panel|publicar|escudo)(#solicitudes)?$/);
    }
  });
  it("marca la pantalla actual: Hoy, Solicitudes (también el Acta), Publicar y Escudo", () => {
    const actual = (ruta: string, hash = "") => enlacesEquipo(ctx(editor, ruta, hash)).filter((e) => e.actual).map((e) => e.etiqueta);
    expect(actual("/panel")).toEqual(["Hoy"]);
    expect(actual("/panel", "#solicitudes")).toEqual(["Solicitudes"]);
    expect(actual("/contrato")).toEqual(["Solicitudes"]);
    expect(actual("/publicar")).toEqual(["Publicar"]);
    expect(actual("/escudo")).toEqual(["Escudo"]);
  });
  it("el contador de Solicitudes son las nuevas reales (y no sale en 0)", () => {
    expect(enlacesEquipo(ctx(editor, "/panel", "", 5))[1]!.contador).toBe(5);
    expect(enlacesEquipo(ctx(editor, "/panel", "", 0))[1]!.contador).toBeUndefined();
  });
  it("celular: mismos ítems y 'Publicar' destacado (durazno)", () => {
    const movil = enlacesMovilEquipo(ctx(editor));
    expect(movil.map((e) => e.etiqueta)).toEqual(["Hoy", "Solicitudes", "Publicar", "Escudo"]);
    expect(movil.filter((e) => e.destacado).map((e) => e.etiqueta)).toEqual(["Publicar"]);
    expect(movil.find((e) => e.etiqueta === "Publicar")!.ariaLabel).toBe("Publicar un animal");
  });
});

describe("aterrizaje tras ingresar (precisión m)", () => {
  it("todos los roles de hoy llegan a Hoy (/panel): verificada, pendiente (con aviso) y curaduría", () => {
    for (const m of [editor, pendiente, curador, admin]) expect(aterrizajeEquipo(m)).toBe("/panel");
  });
  it("la organización pendiente ve el aviso de verificación; el resto no", () => {
    expect(avisoVerificacion(pendiente)).toEqual({
      titulo: "Tu fundación está en verificación.",
      detalle: "Puedes publicar, pero tus animales no salen en el catálogo hasta que curaduría te verifique.",
      escudo: "Mientras verificamos tu fundación, el Escudo no está disponible.",
    });
    for (const m of [editor, curador, admin]) expect(avisoVerificacion(m)).toBeNull();
  });
});

describe("etiquetas y saludo (la membresía no trae nombre: se usa el correo, D-048)", () => {
  it("rol legible, igual que la V1", () => {
    expect(etiquetaRol(editor)).toBe("Fundación");
    expect(etiquetaRol(curador)).toBe("Curaduría");
    expect(etiquetaRol(admin)).toBe("Administración");
  });
  it("saludo con el correo; sin correo (demo), con el nombre de la organización", () => {
    expect(saludoHoy(editor)).toBe("Hola, marta@fundacion.org");
    expect(saludoHoy({ ...curador, email: null, orgName: "Curaduría (modo demo)" })).toBe("Hola, Curaduría (modo demo)");
    expect(saludoHoy({ ...admin, email: null })).toBe("Hola");
  });
});

describe("fechas", () => {
  it("fecha larga con la primera letra en mayúscula", () => {
    expect(fechaLarga(new Date(2026, 11, 13, 10))).toBe("Domingo 13 de diciembre");
  });
  it("hace cuánto llegó una solicitud", () => {
    const ahora = new Date(2026, 11, 13, 12, 0, 0);
    expect(haceTiempo(new Date(2026, 11, 13, 11, 55).toISOString(), ahora)).toBe("Hace 5 min");
    expect(haceTiempo(new Date(2026, 11, 13, 10, 0).toISOString(), ahora)).toBe("Hace 2 h");
    expect(haceTiempo(new Date(2026, 11, 13, 12, 0).toISOString(), ahora)).toBe("Ahora");
    expect(haceTiempo(new Date(2026, 11, 12, 20, 0).toISOString(), ahora)).toBe("Ayer");
    expect(haceTiempo(new Date(2026, 11, 10, 9, 0).toISOString(), ahora)).toBe("Jue");
    expect(haceTiempo(new Date(2026, 10, 1, 9, 0).toISOString(), ahora)).toBe("1 nov");
  });
  it("mes largo del reporte del Escudo ('2026-08' → 'agosto de 2026'); lo inválido se muestra tal cual", () => {
    expect(mesLargo("2026-08")).toBe("agosto de 2026");
    expect(mesLargo("raro")).toBe("raro");
  });
});

describe("textos del Escudo según el alcance real (D-026)", () => {
  it("PROPIO: el texto del HANDOFF", () => {
    const t = textosEscudo(false);
    expect(t.alcance).toBe("Ves solo los reportes de tu fundación.");
    expect(t.detalleAlcance).toBe("Compartir reportes entre fundaciones está apagado mientras se valida su base legal.");
    expect(t.enRevisionLegal).toBeNull();
  });
  it("COMPARTIDO (solo demo): el texto de la V1, no el del HANDOFF (sería falso)", () => {
    const t = textosEscudo(true);
    expect(t.intro).toBe("Verifica si un contacto tiene un reporte grave de alguna organización aliada.");
    expect(t.enRevisionLegal).toBe("Función en revisión legal: en esta demo con datos ficticios el Escudo cruza reportes entre organizaciones.");
    expect(t.alcance).toBeNull();
    expect(t.detalleAlcance).toBeNull();
  });
  it("nunca muestra 'La persona no ve el motivo…' (choca con la política: PENDIENTE VALIDACIÓN LEGAL)", () => {
    for (const compartido of [true, false]) expect(JSON.stringify(textosEscudo(compartido))).not.toMatch(/no ve el motivo/);
  });
  it("la retención sale de RETENCION_SERVIDOR, no escrita a mano", () => {
    const t = textosEscudo(false);
    expect(t.retencion).toBe(`La huella del reporte se conserva ${RETENCION_SERVIDOR.escudoAnios} años; la bitácora de consultas, ${RETENCION_SERVIDOR.bitacoraEscudoDias} días.`);
  });
  it("jamás dice que la cédula se cifra", () => {
    for (const compartido of [true, false]) expect(JSON.stringify(textosEscudo(compartido)).toLowerCase()).not.toMatch(/cifra/);
  });
});

describe("'Ver ejemplo con reporte' solo con VITE_DATOS_FICTICIOS=1", () => {
  it("visible únicamente con la variable exacta '1'", () => {
    expect(ejemploEscudoVisible({ VITE_DATOS_FICTICIOS: "1" })).toBe(true);
    expect(ejemploEscudoVisible({ VITE_DATOS_FICTICIOS: "0" })).toBe(false);
    expect(ejemploEscudoVisible({ VITE_DATOS_FICTICIOS: " 1 " })).toBe(true);
    expect(ejemploEscudoVisible({})).toBe(false);
    expect(ejemploEscudoVisible({ VITE_DATOS_FICTICIOS: "true" })).toBe(false);
  });
});
