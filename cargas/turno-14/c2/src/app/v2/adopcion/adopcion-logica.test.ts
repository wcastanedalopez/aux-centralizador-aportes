/**
 * S6 · D3 · Lógica pura compartida V1/V2 y del flujo de adopción V2
 * (Test, Pausa, Catálogo, Ficha, Postulación y Confirmación).
 * Escrita ANTES de la implementación (rojo → verde).
 */
import { describe, expect, it } from "vitest";
import { DEMO_PETS } from "@/data/demo-seed";
import { FLAG_DEFINITIONS, matchPetWithProfile } from "@/lib/matching-engine";
import { buildAdopterProfile, DIMENSION_LABELS, QUESTIONS, shuffledOptions } from "@/lib/psychometrics";
import { esTextoParaFundacion } from "@/lib/razones-adoptante";
import type { HousingType } from "@/lib/types";
import {
  construirPerfilDesdeBorrador,
  contextoTestListo,
  MAX_LARGO_NOMBRE_ADOPTANTE,
  nombreParaPerfil,
  nuevoBorradorTest,
  OPCIONES_VIVIENDA,
  opcionesBarajadasParaPregunta,
  TEXTOS_ANTES_DE_EMPEZAR,
} from "@/lib/borrador-test";
import {
  armarPayloadSolicitud,
  casillasPendientesSolicitud,
  COMPROMISOS_INICIALES,
  compromisosCompletos,
  compromisosDeMascota,
  enlaceWhatsAppFundacion,
  ERROR_CELULAR_COLOMBIA,
  evaluarAccionesFicha,
  intencionInicialMascota,
  puedeEnviarSolicitud,
  validarCelularSolicitud,
} from "@/lib/ficha-solicitud";
import {
  accionTecladoTest,
  esRutaPausa,
  etiquetaBotonTest,
  ideasDelHogar,
  motivosPausa,
  textoNivelDimension,
  textoEscucharSituacion,
} from "./test-logica";
import { evaluarCatalogoV2, FILTROS_INICIALES_CATALOGO, razonesTarjetaAnimal } from "./catalogo-logica";
import { filasSaludReales, rasgosFichaAnimal, seccionesFichaReales } from "./ficha-logica";
import { codigoDemostracion, etiquetaBotonPostulacion, resumenHogarPostulacion } from "./postulacion-logica";

const RESPUESTAS = {
  compatible: {
    q1_frustracion_adaptacion: "q1_a",
    q2_presencia_diaria: "q2_a",
    q3_imprevisto_veterinario: "q3_a",
    q4_vivienda_dos_anos: "q4_a",
    q5_ritmo_de_vida: "q5_b",
    q6_hogar_convivencia: "q6_a",
    q7_compromiso_etico: "q7_a",
  },
  riesgoBienestar: {
    q1_frustracion_adaptacion: "q1_d",
    q2_presencia_diaria: "q2_d",
    q3_imprevisto_veterinario: "q3_d",
    q4_vivienda_dos_anos: "q4_c",
    q5_ritmo_de_vida: "q5_d",
    q6_hogar_convivencia: "q6_d",
    q7_compromiso_etico: "q7_d",
  },
  sinPermisoVivienda: {
    q1_frustracion_adaptacion: "q1_a",
    q2_presencia_diaria: "q2_a",
    q3_imprevisto_veterinario: "q3_a",
    q4_vivienda_dos_anos: "q4_c",
    q5_ritmo_de_vida: "q5_b",
    q6_hogar_convivencia: "q6_a",
    q7_compromiso_etico: "q7_a",
  },
  mudanza: {
    q1_frustracion_adaptacion: "q1_a",
    q2_presencia_diaria: "q2_b",
    q3_imprevisto_veterinario: "q3_b",
    q4_vivienda_dos_anos: "q4_d",
    q5_ritmo_de_vida: "q5_b",
    q6_hogar_convivencia: "q6_a",
    q7_compromiso_etico: "q7_b",
  },
} as const;

function crearPerfil(
  tipo: keyof typeof RESPUESTAS,
  ciudad: "Riohacha" | "Armenia" = "Riohacha",
  housingType: HousingType = "CASA_CON_PATIO",
  fullName = "Laura Prueba",
  hasSafetyNets = true,
) {
  return buildAdopterProfile({
    fullName,
    whatsapp: "",
    city: ciudad,
    housingType,
    hasSafetyNets,
    answers: { ...RESPUESTAS[tipo] },
  });
}

describe("borrador-test compartido V1/V2 (D-031, condiciones 3 y 5)", () => {
  it("conserva las 3 opciones exactas de vivienda y textos de Antes de empezar de la V1", () => {
    expect(OPCIONES_VIVIENDA.map((o) => ({ id: o.id, nombre: o.nombre, hint: o.hint }))).toEqual([
      { id: "APARTAMENTO", nombre: "Apartamento", hint: "Sin patio propio" },
      { id: "CASA", nombre: "Casa", hint: "Sin patio cerrado" },
      { id: "CASA_CON_PATIO", nombre: "Casa con patio", hint: "Patio o solar cerrado" },
    ]);
    expect(OPCIONES_VIVIENDA.map((o) => o.label)).toEqual(["🏢 Apartamento", "🏠 Casa", "🌳 Casa con patio"]);
    expect(TEXTOS_ANTES_DE_EMPEZAR.mallasPregunta).toBe("¿Tienes (o instalarías) mallas en ventanas y balcones? Importante para gatos.");
    expect(TEXTOS_ANTES_DE_EMPEZAR.mallasSi).toBe("SÍ");
    expect(TEXTOS_ANTES_DE_EMPEZAR.mallasNo).toBe("AÚN NO");
    expect(MAX_LARGO_NOMBRE_ADOPTANTE).toBe(60);
  });

  it("requiere ciudad y tipo de vivienda antes de empezar las 7 situaciones", () => {
    const b = nuevoBorradorTest(null, 123456);
    expect(contextoTestListo(b)).toBe(false);
    expect(contextoTestListo({ ...b, city: "Armenia" })).toBe(false);
    expect(contextoTestListo({ ...b, city: "Armenia", housingType: "APARTAMENTO" })).toBe(true);
  });

  it("con la misma semilla devuelve exactamente el mismo orden barajado que shuffledOptions en las 7 preguntas", () => {
    const semilla = 987654321;
    for (const q of QUESTIONS) {
      expect(opcionesBarajadasParaPregunta(q, semilla).map((o) => o.id)).toEqual(shuffledOptions(q, semilla).map((o) => o.id));
    }
  });

  it("construirPerfilDesdeBorrador produce el mismo resultado que buildAdopterProfile y usa 'Adoptante' si el nombre va vacío", () => {
    const b = {
      ...nuevoBorradorTest("Riohacha", 42),
      step: 8,
      fullName: "",
      housingType: "CASA_CON_PATIO" as const,
      hasSafetyNets: true,
      answers: { ...RESPUESTAS.compatible },
    };
    const p1 = construirPerfilDesdeBorrador(b)!;
    expect(p1.fullName).toBe("Adoptante");
    expect(nombreParaPerfil("Laura Prueba")).toBe("Laura Prueba");
    // Paridad exacta con la V1 (`draft.fullName || "Adoptante"`): sin trim previo (lo hace buildAdopterProfile).
    expect(nombreParaPerfil("")).toBe("Adoptante");
    expect(nombreParaPerfil("  Ana ")).toBe("  Ana ");
    expect(construirPerfilDesdeBorrador({ ...b, fullName: "  Ana " })!.fullName).toBe("Ana");
    const pDirecto = crearPerfil("compatible", "Riohacha", "CASA_CON_PATIO", "Adoptante", true);
    expect({ ...p1, completedAt: "" }).toEqual({ ...pDirecto, completedAt: "" });
  });
});

describe("test-logica y Pausa (D-025, D-031)", () => {
  it("etiqueta del botón principal del test cambia según selección y paso final", () => {
    expect(etiquetaBotonTest(1, 7, false)).toBe("Elige una opción");
    expect(etiquetaBotonTest(1, 7, true)).toBe("Continuar");
    expect(etiquetaBotonTest(7, 7, false)).toBe("Elige una opción");
    expect(etiquetaBotonTest(7, 7, true)).toBe("Ver mi resultado");
  });

  it("atajos 1–4 y Enter solo actúan en pasos 1..7, desde 1024 px y fuera de campos editables o diálogos", () => {
    const base = { paso: 3, total: 7, anchoVentana: 1366, cantidadOpciones: 4, haySeleccion: true, enCampoEditable: false, dialogoAbierto: false, conModificador: false };
    expect(accionTecladoTest("1", base)).toEqual({ tipo: "elegir", indice: 0 });
    expect(accionTecladoTest("4", base)).toEqual({ tipo: "elegir", indice: 3 });
    expect(accionTecladoTest("5", base)).toBeNull();
    expect(accionTecladoTest("Enter", base)).toEqual({ tipo: "continuar" });
    expect(accionTecladoTest("Enter", { ...base, haySeleccion: false })).toBeNull();
    // Menos de 1024 px (celular / tableta vertical): desactivados.
    expect(accionTecladoTest("1", { ...base, anchoVentana: 1023 })).toBeNull();
    expect(accionTecladoTest("Enter", { ...base, anchoVentana: 390 })).toBeNull();
    // En Paso 0 ("Antes de empezar") o en resultado (paso 8): desactivados.
    expect(accionTecladoTest("1", { ...base, paso: 0 })).toBeNull();
    expect(accionTecladoTest("Enter", { ...base, paso: 8 })).toBeNull();
    // Con foco en input, modificador o diálogo abierto: desactivados.
    expect(accionTecladoTest("2", { ...base, enCampoEditable: true })).toBeNull();
    expect(accionTecladoTest("2", { ...base, dialogoAbierto: true })).toBeNull();
    expect(accionTecladoTest("2", { ...base, conModificador: true })).toBeNull();
  });

  it("textoEscucharSituacion incluye título, escenario con ciudad y las 4 opciones numeradas", () => {
    const q = QUESTIONS[2]!;
    const opts = opcionesBarajadasParaPregunta(q, 77);
    const txt = textoEscucharSituacion(q, "Riohacha", opts);
    expect(txt).toContain(q.title);
    expect(txt).toContain("Riohacha");
    expect(txt).toContain("Opción 1:");
    expect(txt).toContain("Opción 4:");
  });

  it("ideasDelHogar devuelve 3 ideas reales basadas en DIMENSION_LABELS y el vector del perfil", () => {
    const perfil = crearPerfil("compatible");
    const ideas = ideasDelHogar(perfil);
    expect(ideas).toHaveLength(3);
    for (const idea of ideas) expect(idea.texto.length).toBeGreaterThan(5);
  });

  it("esRutaPausa se activa cuando recommendedPath es APADRINAR y motivosPausa usa solo adopterMessage (nunca foundationMessage)", () => {
    const compatible = crearPerfil("compatible");
    const riesgo = crearPerfil("riesgoBienestar", "Armenia", "APARTAMENTO");
    const permiso = crearPerfil("sinPermisoVivienda", "Armenia");
    expect(esRutaPausa(compatible)).toBe(false);
    expect(esRutaPausa(riesgo)).toBe(true);
    expect(esRutaPausa(permiso)).toBe(true);

    const motivos = motivosPausa(riesgo);
    expect(motivos.length).toBeGreaterThan(0);
    for (const m of motivos) {
      expect(esTextoParaFundacion(m.mensaje)).toBe(false);
      expect(m.mensaje).toBe(FLAG_DEFINITIONS[m.bandera]?.adopterMessage);
    }
  });
});

describe("barras 5D del resultado (mismo criterio que DimensionBars de la V1)", () => {
  it("textoNivelDimension: ≥ 4 alto, ≤ 2 bajo y el resto 'Punto medio', con los textos reales del JSON", () => {
    const perfil = crearPerfil("compatible");
    for (const d of ["E", "S", "T", "F", "C"] as const) {
      const v = perfil.vector[d];
      const esperado = v >= 4 ? DIMENSION_LABELS[d].high : v <= 2 ? DIMENSION_LABELS[d].low : "Punto medio";
      expect(textoNivelDimension(d, v)).toBe(esperado);
    }
    expect(textoNivelDimension("E", 3)).toBe("Punto medio");
  });
});

describe("catalogo-logica (guarda territorial estricta, orden por afinidad y razones sin foundationMessage)", () => {
  it("muestra únicamente animales de la ciudad elegida y los ordena de mayor a menor afinidad", () => {
    const perfilRio = crearPerfil("compatible", "Riohacha");
    const res = evaluarCatalogoV2(DEMO_PETS, "Riohacha", perfilRio, FILTROS_INICIALES_CATALOGO);
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.every((x) => x.pet.city === "Riohacha")).toBe(true);
    expect(res.items.some((x) => x.pet.status === "ADOPTADO")).toBe(false);
    for (let i = 1; i < res.items.length; i++) {
      expect(res.items[i - 1]!.match.score).toBeGreaterThanOrEqual(res.items[i]!.match.score);
    }
  });

  it("en ?modo=apadrinar sigue mostrando en la grilla SOLO la ciudad elegida e informa cuántos hay en la ciudad puente", () => {
    const perfilArm = crearPerfil("riesgoBienestar", "Armenia", "APARTAMENTO");
    const res = evaluarCatalogoV2(DEMO_PETS, "Armenia", perfilArm, { ...FILTROS_INICIALES_CATALOGO, modo: "apadrinar" });
    expect(res.items.every((x) => x.pet.city === "Armenia")).toBe(true);
    expect(res.items.every((x) => x.pet.status !== "DISPONIBLE_ADOPCION")).toBe(true);
    expect(res.cantidadPuenteOtraCiudad).toBeGreaterThanOrEqual(0);
  });

  it("filtra por especie, tamaño, edad y hogar de paso", () => {
    const perfil = crearPerfil("compatible", "Riohacha");
    const gatos = evaluarCatalogoV2(DEMO_PETS, "Riohacha", perfil, { ...FILTROS_INICIALES_CATALOGO, especie: "GATO" });
    expect(gatos.items.every((x) => x.pet.species === "GATO")).toBe(true);
    const hogarPaso = evaluarCatalogoV2(DEMO_PETS, "Riohacha", perfil, { ...FILTROS_INICIALES_CATALOGO, soloHogarDePaso: true });
    expect(hogarPaso.items.every((x) => x.pet.status === "URGENTE_HOGAR_PASO")).toBe(true);
  });

  it("razonesTarjetaAnimal nunca expone un foundationMessage ni textos de knockout, ni siquiera con perfil de riesgo", () => {
    const riesgo = crearPerfil("riesgoBienestar", "Armenia", "APARTAMENTO");
    for (const pet of DEMO_PETS) {
      const match = matchPetWithProfile(pet, riesgo);
      const razones = razonesTarjetaAnimal(pet, match, riesgo);
      expect(razones.length).toBeLessThanOrEqual(2);
      for (const r of razones) {
        expect(esTextoParaFundacion(r)).toBe(false);
        expect(match.knockouts).not.toContain(r);
        expect(r).not.toMatch(/rechazad/i);
      }
    }
  });
});

describe("ficha-solicitud compartida V1/V2 (DOM-02, condición 2 y condición 4)", () => {
  const brisa = DEMO_PETS.find((p) => p.id === "00000000-0000-4000-8000-000000000101")!;
  const tinto = DEMO_PETS.find((p) => p.id === "00000000-0000-4000-8000-000000000201")!;

  it("intencionInicialMascota coincide con Mascota.tsx según el estado del animal", () => {
    expect(intencionInicialMascota("DISPONIBLE_ADOPCION")).toBe("ADOPCION");
    expect(intencionInicialMascota("URGENTE_HOGAR_PASO")).toBe("HOGAR_DE_PASO");
    expect(intencionInicialMascota("EN_RECUPERACION_APADRINABLE")).toBe("APADRINAMIENTO");
    expect(intencionInicialMascota("EN_PROCESO")).toBe("APADRINAMIENTO");
  });

  it("perfil compatible: los 3 tipos quedan permitidos y habilitados", () => {
    const perfil = crearPerfil("compatible", "Riohacha");
    const match = matchPetWithProfile(brisa, perfil);
    const est = evaluarAccionesFicha(perfil, match, "ADOPCION", brisa.name);
    expect(est.soloApadrinar).toBe(false);
    expect(est.adopcionBloqueada).toBe(false);
    expect(est.acciones.ADOPCION).toMatchObject({ permitido: true, habilitado: true, bloqueadoPorSeguridad: false });
    expect(est.acciones.HOGAR_DE_PASO).toMatchObject({ permitido: true, habilitado: true, bloqueadoPorSeguridad: false });
    expect(est.acciones.APADRINAMIENTO).toMatchObject({ permitido: true, habilitado: true, bloqueadoPorSeguridad: false });
  });

  it("bandera de bienestar (TENENCIA_AISLADA / RECHAZA_ESTERILIZACION): solo Apadrinar queda permitido y habilitado (DOM-02)", () => {
    const perfil = crearPerfil("riesgoBienestar", "Armenia", "APARTAMENTO");
    const match = matchPetWithProfile(tinto, perfil);
    const est = evaluarAccionesFicha(perfil, match, "ADOPCION", tinto.name);
    expect(est.soloApadrinar).toBe(true);
    expect(est.tipoSeleccionado).toBe("APADRINAMIENTO");
    expect(est.acciones.ADOPCION).toMatchObject({ permitido: false, habilitado: false });
    expect(est.acciones.HOGAR_DE_PASO).toMatchObject({ permitido: false, habilitado: false });
    expect(est.acciones.APADRINAMIENTO).toMatchObject({ permitido: true, habilitado: true });
  });

  it("SIN_PERMISO_VIVIENDA (bandera de contexto): los 3 tipos están permitidos, Adoptar bloqueado con aviso neutro, Hogar de paso y Apadrinar habilitados", () => {
    const perfil = crearPerfil("sinPermisoVivienda", "Armenia");
    const match = matchPetWithProfile(tinto, perfil);
    const estAdopcion = evaluarAccionesFicha(perfil, match, "ADOPCION", tinto.name);
    expect(estAdopcion.soloApadrinar).toBe(false);
    expect(estAdopcion.permitidos).toEqual(["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]);
    expect(estAdopcion.adopcionBloqueada).toBe(true);
    expect(estAdopcion.mensajeAdopcionBloqueada).toContain(`Hoy la adopción de ${tinto.name} no es segura`);
    expect(estAdopcion.acciones.ADOPCION).toMatchObject({ permitido: true, habilitado: false, bloqueadoPorSeguridad: true });
    expect(estAdopcion.acciones.HOGAR_DE_PASO).toMatchObject({ permitido: true, habilitado: true, bloqueadoPorSeguridad: false });
    expect(estAdopcion.acciones.APADRINAMIENTO).toMatchObject({ permitido: true, habilitado: true, bloqueadoPorSeguridad: false });
  });

  it("validarCelularSolicitud, las 5 casillas desmarcadas y puedeEnviarSolicitud replican exactamente la V1", () => {
    expect(validarCelularSolicitud("6012345678")).toEqual({ normalizado: null, error: ERROR_CELULAR_COLOMBIA, ayuda: null });
    expect(validarCelularSolicitud("", false)).toEqual({ normalizado: null, error: null, ayuda: null });
    expect(validarCelularSolicitud("", true)).toEqual({ normalizado: null, error: ERROR_CELULAR_COLOMBIA, ayuda: null });
    expect(validarCelularSolicitud("+57 300 123 4567")).toEqual({
      normalizado: "3001234567",
      error: null,
      ayuda: "Se guardará como 300 123 4567",
    });

    const compromisos = compromisosDeMascota(brisa);
    expect(compromisos).toHaveLength(3);
    expect(casillasPendientesSolicitud({ tipo: "ADOPCION", checks: COMPROMISOS_INICIALES, adult: false, consent: false })).toBe(5);
    expect(casillasPendientesSolicitud({ tipo: "APADRINAMIENTO", checks: COMPROMISOS_INICIALES, adult: false, consent: false })).toBe(2);
    expect(etiquetaBotonPostulacion(5)).toBe("Marca 5 casillas más");
    expect(etiquetaBotonPostulacion(1)).toBe("Marca 1 casilla más");
    expect(etiquetaBotonPostulacion(0)).toBe("Enviar postulación");

    const perfil = crearPerfil("compatible", "Riohacha");
    const match = matchPetWithProfile(brisa, perfil);
    const todas = { condicion: true, hogar: true, seguimiento: true };
    expect(compromisosCompletos("ADOPCION", COMPROMISOS_INICIALES)).toBe(false);
    expect(compromisosCompletos("ADOPCION", todas)).toBe(true);
    expect(compromisosCompletos("APADRINAMIENTO", COMPROMISOS_INICIALES)).toBe(true);

    expect(
      puedeEnviarSolicitud({
        profile: perfil,
        match,
        tipo: "ADOPCION",
        normalizedPhone: "3001234567",
        checks: todas,
        adult: true,
        consent: false,
        sending: false,
      }),
    ).toBe(false);
    expect(
      puedeEnviarSolicitud({
        profile: perfil,
        match,
        tipo: "ADOPCION",
        normalizedPhone: "3001234567",
        checks: todas,
        adult: false,
        consent: true,
        sending: false,
      }),
    ).toBe(false);
    expect(
      puedeEnviarSolicitud({
        profile: perfil,
        match,
        tipo: "ADOPCION",
        normalizedPhone: "3001234567",
        checks: todas,
        adult: true,
        consent: true,
        sending: false,
      }),
    ).toBe(true);
  });

  it("armarPayloadSolicitud y enlaceWhatsAppFundacion producen exactamente el mismo payload en V1 (sin fullName extra) y V2 (con fullName del paso 2)", () => {
    for (const clave of ["compatible", "riesgoBienestar", "sinPermisoVivienda", "mudanza"] as const) {
      const pet = clave === "compatible" ? brisa : tinto;
      const ciudad = pet.city;
      const perfil = crearPerfil(clave, ciudad, "CASA_CON_PATIO", "Laura Prueba", true);
      const match = matchPetWithProfile(pet, perfil);
      const tipoPedido = clave === "sinPermisoVivienda" ? "HOGAR_DE_PASO" : "ADOPCION";
      const v1 = armarPayloadSolicitud({
        pet,
        profile: perfil,
        normalizedPhone: "3001234567",
        tipo: tipoPedido,
        match,
        consent: true,
        honeypot: "",
      });
      const v2 = armarPayloadSolicitud({
        pet,
        profile: perfil,
        fullName: perfil.fullName,
        normalizedPhone: "3001234567",
        tipo: tipoPedido,
        match,
        consent: true,
        honeypot: "",
      });
      expect(v2).toEqual(v1);
      if (clave === "riesgoBienestar") expect(v2.payload.type).toBe("APADRINAMIENTO");
      expect(enlaceWhatsAppFundacion(pet, v2.perfilActualizado, match, v2.payload.type)).toContain("wa.me");
    }
  });
});

describe("ficha-logica y postulacion-logica (datos reales sin inventos)", () => {
  const brisa = DEMO_PETS.find((p) => p.id === "00000000-0000-4000-8000-000000000101")!;

  it("filasSaludReales omite 'Desparasitada' y usa únicamente campos reales del animal", () => {
    const filas = filasSaludReales(brisa);
    expect(filas.map((f) => f.titulo).join(" ")).not.toMatch(/desparasit/i);
    expect(filas.some((f) => /Vacuna/.test(f.titulo))).toBe(true);
    expect(filas.some((f) => /Esteriliz/.test(f.titulo))).toBe(true);
    expect(rasgosFichaAnimal(brisa)).toHaveLength(3);
    expect(seccionesFichaReales().map((s) => s.id)).toEqual(["sec-porque", "sec-historia", "sec-salud", "sec-apadrinar", "sec-fundacion"]);
  });

  it("resumenHogarPostulacion toma vivienda y convivencia del test real, y codigoDemostracion formatea ALY-XXXX", () => {
    const perfil = crearPerfil("compatible", "Riohacha", "CASA_CON_PATIO");
    const resumen = resumenHogarPostulacion(perfil);
    expect(resumen.vivienda).toContain("Casa con patio");
    expect(resumen.convivencia).toContain("Solo adultos");
    expect(codigoDemostracion("00000000-0000-4000-8000-000000000101")).toMatch(/^ALY-[0-9A-Z]{4}$/);
  });
});
