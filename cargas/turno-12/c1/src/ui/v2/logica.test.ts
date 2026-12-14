/** S4 · D1 · Lógica pura de los componentes V2 (sin DOM). */
import { describe, expect, it } from "vitest";
import type { Historia } from "@/data/historias";
import { HISTORIAS } from "@/data/historias";
import { anteriorIndice, estadoPerritoTest, historiasAutorizadas, porcentajeSeguro, siguienteIndice, textoConexion } from "./logica";
import { clasesBoton } from "./clases-boton";
import {
  debeMostrarse,
  fraccionSeccion,
  huellasFranja,
  huellasRiel,
  LLEGADA,
  minutosRestantes,
  progresoLectura,
  RIEL,
  separarTops,
  seccionesPasadas,
  textoAccesible,
  textoChip,
  topPerrito,
} from "./camino-logica";

const BASE: Historia = { foto: "/historias/x.webp", alt: "Un perro criollo", encuadre: "50% 50%", titulo: "X encontró su hogar", subtitulo: "Adoptado", autorizada: true, autorizadaEl: "2026-12-01" };

describe("historias de hogar", () => {
  it("una lista vacía no produce historias (precisión b: sin autorización no hay foto)", () => {
    expect(historiasAutorizadas([])).toEqual([]);
  });
  it("src/data/historias.ts trae las 4 historias autorizadas (D-063), en el orden de LEEME.md", () => {
    const h = historiasAutorizadas(HISTORIAS);
    expect(h).toHaveLength(4);
    expect(h.map((x) => x.titulo)).toEqual(["Apolo encontró su hogar", "Siki encontró su hogar", "Luna encontró su hogar", "Trueno y Apolo, hermanos de hogar"]);
    expect(h.map((x) => x.subtitulo)).toEqual([
      "Adoptado · compartida por su familia",
      "Adoptada · compartida por su familia",
      "Adoptada · compartida por su familia",
      "Adoptados · compartida por su familia",
    ]);
    expect(h.map((x) => x.encuadre)).toEqual(["50% 22%", "50% 6%", "50% 62%", "42% 60%"]);
  });
  it("con `autorizada: false` la historia no se muestra aunque tenga fecha", () => {
    expect(historiasAutorizadas([{ ...BASE, autorizada: false }])).toHaveLength(0);
  });
  it("sin fecha de autorización escrita (o incompleta) no hay historia", () => {
    expect(historiasAutorizadas([BASE])).toHaveLength(1);
    expect(historiasAutorizadas([{ ...BASE, autorizadaEl: "" }])).toHaveLength(0);
    expect(historiasAutorizadas([{ ...BASE, autorizadaEl: "pendiente" }])).toHaveLength(0);
    expect(historiasAutorizadas([{ ...BASE, alt: " " }])).toHaveLength(0);
    expect(historiasAutorizadas([{ ...BASE, foto: "" }])).toHaveLength(0);
  });
  it("avanza y retrocede en círculo", () => {
    expect(siguienteIndice(0, 4)).toBe(1);
    expect(siguienteIndice(3, 4)).toBe(0);
    expect(anteriorIndice(0, 4)).toBe(3);
    expect(anteriorIndice(2, 4)).toBe(1);
    expect(siguienteIndice(0, 0)).toBe(0);
  });
});

describe("anillo, conexión, test y botones", () => {
  it("porcentajeSeguro acota y redondea", () => {
    expect(porcentajeSeguro(87.6)).toBe(88);
    expect(porcentajeSeguro(-5)).toBe(0);
    expect(porcentajeSeguro(140)).toBe(100);
    expect(porcentajeSeguro(Number.NaN)).toBe(0);
  });
  it("textoConexion", () => {
    expect(textoConexion(false, 3)).toBe("Sin conexión");
    expect(textoConexion(true, 0)).toBe("En línea · todo guardado");
    expect(textoConexion(true, 2)).toBe("En línea · 2 por subir");
  });
  it("el perrito del test: trota al cambiar, feliz al elegir, curioso antes (HANDOFF §7)", () => {
    expect(estadoPerritoTest(true, true)).toBe("movimiento");
    expect(estadoPerritoTest(false, true)).toBe("feliz");
    expect(estadoPerritoTest(false, false)).toBe("curioso");
  });
  it("botón deshabilitado: texto informativo en texto-2, no #8F877C (precisión k)", () => {
    const c = clasesBoton("principal");
    expect(c).toContain("disabled:text-texto-2");
    expect(c).not.toMatch(/8F877C/i);
    expect(clasesBoton("principal", "grande")).toContain("min-h-[58px]");
  });
});

describe("CaminoACasa (lógica)", () => {
  it("progreso entre 0 y 1; páginas sin recorrido cuentan 0", () => {
    expect(progresoLectura(0, 3000, 800)).toBe(0);
    expect(progresoLectura(1100, 3000, 800)).toBeCloseTo(0.5);
    expect(progresoLectura(9999, 3000, 800)).toBe(1);
    expect(progresoLectura(10, 850, 800)).toBe(0);
  });
  it("solo en páginas de más de dos pantallas", () => {
    expect(debeMostrarse(1600, 800)).toBe(false);
    expect(debeMostrarse(1601, 800)).toBe(true);
  });
  it("textos accesibles y del chip en orden de prioridad", () => {
    expect(minutosRestantes(0.99, 3)).toBe(1);
    expect(textoAccesible(0.5, 4)).toBe("50 %, faltan 2 min");
    expect(textoAccesible(LLEGADA, 4)).toBe("Leído completo");
    expect(textoChip({ p: 0.2, minutosTotales: 4, seccionEnfocada: "Cómo funciona" })).toBe("Cómo funciona");
    expect(textoChip({ p: 1, minutosTotales: 4 })).toBe("¡Llegó a casa! Gracias por leer");
    expect(textoChip({ p: 0.3, minutosTotales: 4, pasoSeccion: true })).toBe("¡Una sección más!");
    expect(textoChip({ p: 0.85, minutosTotales: 4 })).toBe("¡Ya casi llegamos!");
    expect(textoChip({ p: 0, minutosTotales: 4 })).toBe("Faltan 4 min");
  });
  it("secciones acotadas al sendero y contadas al pasar", () => {
    expect(fraccionSeccion(null, 0.5)).toBe(0.5);
    expect(fraccionSeccion(0, 0.5)).toBe(0.06);
    expect(fraccionSeccion(1, 0.5)).toBe(0.94);
    expect(seccionesPasadas(0.5, [0.2, 0.4, 0.6])).toBe(2);
  });
  it("los botones de sección quedan a ≥ 26 px dentro del sendero (área táctil de 24 px)", () => {
    expect(separarTops([40, 120, 200])).toEqual([40, 120, 200]);
    const r = separarTops([46, 48, 50, 299, 300]);
    for (let i = 1; i < r.length; i++) expect(r[i]! - r[i - 1]!).toBeGreaterThanOrEqual(26);
    expect(Math.min(...r)).toBeGreaterThanOrEqual(RIEL.Y0);
    expect(Math.max(...r)).toBeLessThanOrEqual(RIEL.Y1);
  });
  it("13 huellas detrás del perrito; al llegar se queda junto a la casa", () => {
    expect(huellasRiel(0)).toHaveLength(RIEL.HUELLAS);
    expect(huellasRiel(0).some((h) => h.encendida)).toBe(false);
    expect(huellasRiel(1).filter((h) => h.encendida).length).toBeGreaterThan(10);
    expect(topPerrito(1)).toBe(300);
    expect(topPerrito(0)).toBe(RIEL.Y0 - 20);
    expect(huellasFranja(0).every((h) => !h)).toBe(true);
    expect(huellasFranja(1).every(Boolean)).toBe(true);
  });
});
