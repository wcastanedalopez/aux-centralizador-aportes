/**
 * A4 · CUM-01: la política debe identificar al responsable (Decreto 1074 de 2015,
 * art. 2.2.2.25.3.1). Mientras un campo siga en [PENDIENTE] o vacío, cuenta como pendiente.
 */
import { describe, expect, it } from "vitest";
import { camposPendientes, PENDIENTE, RESPONSABLE, type DatosResponsable } from "./responsable";

const COMPLETO: DatosResponsable = {
  NOMBRES: "Persona Uno y Persona Dos",
  CIUDAD: "Riohacha",
  DIRECCION: "Apartado de notificaciones 123",
  CORREO: "datos@ejemplo.org",
  TELEFONO: "300 000 0000",
};

describe("camposPendientes", () => {
  it("hoy los 5 campos del responsable están pendientes (marcadores sin llenar)", () => {
    expect(camposPendientes()).toEqual(["NOMBRES", "CIUDAD", "DIRECCION", "CORREO", "TELEFONO"]);
    expect(Object.values(RESPONSABLE).every((v) => v === PENDIENTE)).toBe(true);
  });
  it("con todos los datos no queda nada pendiente", () => {
    expect(camposPendientes(COMPLETO)).toEqual([]);
  });
  it("un campo vacío o con el marcador dentro de otro texto también cuenta", () => {
    expect(camposPendientes({ ...COMPLETO, CORREO: "  " })).toEqual(["CORREO"]);
    expect(camposPendientes({ ...COMPLETO, NOMBRES: "Ana [PENDIENTE]" })).toEqual(["NOMBRES"]);
  });
  it("completar solo la DIRECCION deja 4 pendientes", () => {
    const parcial = { ...RESPONSABLE, DIRECCION: "Calle de notificaciones" };
    expect(camposPendientes(parcial)).toEqual(["NOMBRES", "CIUDAD", "CORREO", "TELEFONO"]);
  });
});
