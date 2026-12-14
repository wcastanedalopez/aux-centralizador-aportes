/**
 * A3 · SEG-04 (fallo abierto): un despliegue de producción sin variables de
 * Supabase NO debe correr en Modo Demo con acceso de curaduría.
 */
import { describe, expect, it } from "vitest";
import { banderasUiV2, errorDeBanderasUiV2, errorDeBuild, errorDeCumplimiento, escudoCompartidoActivo, esDespliegueDemo, resolverArranque, UI_V2, UI_V2_PREVIEW } from "./entorno";

const SB = { VITE_SUPABASE_URL: "https://placeholder.supabase.co", VITE_SUPABASE_ANON_KEY: "clave-ficticia" };

describe("resolverArranque (en el navegador)", () => {
  it("producción sin variables y sin bandera → MANTENIMIENTO (nunca demo con curaduría)", () => {
    expect(resolverArranque({ PROD: true, MODE: "production" })).toBe("MANTENIMIENTO");
    expect(resolverArranque({ PROD: true, MODE: "production", VITE_SUPABASE_URL: "  ", VITE_SUPABASE_ANON_KEY: "" })).toBe("MANTENIMIENTO");
  });
  it("producción con solo una de las dos variables → MANTENIMIENTO", () => {
    expect(resolverArranque({ PROD: true, MODE: "production", VITE_SUPABASE_URL: SB.VITE_SUPABASE_URL })).toBe("MANTENIMIENTO");
  });
  it("producción con VITE_MODO_DEMO=1 explícito → DEMO", () => {
    expect(resolverArranque({ PROD: true, MODE: "production", VITE_MODO_DEMO: "1" })).toBe("DEMO");
  });
  it("build con --mode demo → DEMO", () => {
    expect(resolverArranque({ PROD: true, MODE: "demo" })).toBe("DEMO");
  });
  it("con las dos variables → SUPABASE", () => {
    expect(resolverArranque({ PROD: true, MODE: "production", ...SB })).toBe("SUPABASE");
  });
  it("desarrollo local (npm run dev) sin variables → DEMO, como siempre", () => {
    expect(resolverArranque({ PROD: false, MODE: "development" })).toBe("DEMO");
  });
});

describe("errorDeBuild (guardia de vite build)", () => {
  it("producción sin variables → error que explica qué falta", () => {
    const e = errorDeBuild({}, "production");
    expect(e).toMatch(/VITE_SUPABASE_URL/);
    expect(e).toMatch(/VITE_SUPABASE_ANON_KEY/);
    expect(e).toMatch(/VITE_MODO_DEMO=1/);
  });
  it("producción con una sola variable → error que nombra la que falta", () => {
    const e = errorDeBuild({ VITE_SUPABASE_URL: SB.VITE_SUPABASE_URL }, "production");
    expect(e).toMatch(/VITE_SUPABASE_ANON_KEY/);
  });
  it("producción con las dos variables → sin error", () => {
    expect(errorDeBuild(SB, "production")).toBeNull();
  });
  it("VITE_MODO_DEMO=1 sin variables → sin error", () => {
    expect(errorDeBuild({ VITE_MODO_DEMO: "1" }, "production")).toBeNull();
  });
  it("--mode demo sin variables → sin error", () => {
    expect(errorDeBuild({}, "demo")).toBeNull();
  });
  it("bandera demo Y variables de Supabase a la vez → error (configuración ambigua: elige una)", () => {
    expect(errorDeBuild({ ...SB, VITE_MODO_DEMO: "1" }, "production")).toMatch(/elige/i);
    expect(errorDeBuild(SB, "demo")).toMatch(/elige/i);
  });
  it("VITE_MODO_DEMO con un valor distinto de 1 → error (evita 'true', 'si', '0' ambiguos)", () => {
    expect(errorDeBuild({ VITE_MODO_DEMO: "true" }, "production")).toMatch(/VITE_MODO_DEMO/);
  });
});

/**
 * A4 · CUM-01 y CUM-02: el build ESTRICTO de producción no puede salir con los
 * datos del responsable en [PENDIENTE] ni con el Escudo compartido encendido.
 * La demo (Modo Demo local, --mode demo o VITE_DATOS_FICTICIOS=1) sí puede.
 */
describe("errorDeCumplimiento (guardia A4 de vite build)", () => {
  const PEND = ["NOMBRES", "CORREO"];
  it("build estricto con datos del responsable pendientes → error que explica qué completar", () => {
    const e = errorDeCumplimiento({ ...SB }, "production", PEND);
    expect(e).toMatch(/responsable/i);
    expect(e).toMatch(/NOMBRES/);
    expect(e).toMatch(/CORREO/);
    expect(e).toMatch(/src\/config\/responsable\.ts/);
    expect(e).toMatch(/VITE_DATOS_FICTICIOS=1/);
  });
  it("build estricto con el responsable completo → sin error", () => {
    expect(errorDeCumplimiento({ ...SB }, "production", [])).toBeNull();
  });
  it("demo (--mode demo, VITE_MODO_DEMO=1 o VITE_DATOS_FICTICIOS=1) → los marcadores se permiten", () => {
    expect(errorDeCumplimiento({}, "demo", PEND)).toBeNull();
    expect(errorDeCumplimiento({ VITE_MODO_DEMO: "1" }, "production", PEND)).toBeNull();
    expect(errorDeCumplimiento({ ...SB, VITE_DATOS_FICTICIOS: "1" }, "production", PEND)).toBeNull();
  });
  it("VITE_ESCUDO_COMPARTIDO=1 en el build estricto → error (función en revisión legal)", () => {
    const e = errorDeCumplimiento({ ...SB, VITE_ESCUDO_COMPARTIDO: "1" }, "production", []);
    expect(e).toMatch(/VITE_ESCUDO_COMPARTIDO/);
    expect(e).toMatch(/revisión legal/);
  });
  it("VITE_ESCUDO_COMPARTIDO=1 en la demo → permitido", () => {
    expect(errorDeCumplimiento({ ...SB, VITE_DATOS_FICTICIOS: "1", VITE_ESCUDO_COMPARTIDO: "1" }, "production", PEND)).toBeNull();
    expect(errorDeCumplimiento({ VITE_ESCUDO_COMPARTIDO: "1" }, "demo", PEND)).toBeNull();
  });
  it("las banderas nuevas solo aceptan 1", () => {
    expect(errorDeCumplimiento({ ...SB, VITE_DATOS_FICTICIOS: "true" }, "production", [])).toMatch(/VITE_DATOS_FICTICIOS/);
    expect(errorDeCumplimiento({ VITE_ESCUDO_COMPARTIDO: "si" }, "demo", [])).toMatch(/VITE_ESCUDO_COMPARTIDO/);
    expect(errorDeCumplimiento({ ...SB, VITE_ESCUDO_COMPARTIDO: "0" }, "production", [])).toMatch(/VITE_ESCUDO_COMPARTIDO/);
  });
});

describe("esDespliegueDemo y escudoCompartidoActivo (en el navegador)", () => {
  it("demo = Modo Demo o datos ficticios", () => {
    expect(esDespliegueDemo({ PROD: false, MODE: "development" })).toBe(true);
    expect(esDespliegueDemo({ PROD: true, MODE: "demo" })).toBe(true);
    expect(esDespliegueDemo({ PROD: true, MODE: "production", ...SB, VITE_DATOS_FICTICIOS: "1" })).toBe(true);
    expect(esDespliegueDemo({ PROD: true, MODE: "production", ...SB })).toBe(false);
  });
  it("Escudo compartido apagado por defecto", () => {
    expect(escudoCompartidoActivo({ PROD: false, MODE: "development" })).toBe(false);
    expect(escudoCompartidoActivo({ PROD: true, MODE: "production", ...SB, VITE_DATOS_FICTICIOS: "1" })).toBe(false);
  });
  it("encendido solo con la bandera Y en la demo", () => {
    expect(escudoCompartidoActivo({ PROD: true, MODE: "demo", VITE_ESCUDO_COMPARTIDO: "1" })).toBe(true);
    expect(escudoCompartidoActivo({ PROD: true, MODE: "production", ...SB, VITE_DATOS_FICTICIOS: "1", VITE_ESCUDO_COMPARTIDO: "1" })).toBe(true);
    // Fuera de la demo, aunque alguien colara la bandera, la app no la obedece.
    expect(escudoCompartidoActivo({ PROD: true, MODE: "production", ...SB, VITE_ESCUDO_COMPARTIDO: "1" })).toBe(false);
  });
});

describe("S4 · D1 · banderas de la interfaz V2 (D-035)", () => {
  it("sin variables, la V2 está apagada: la V1 es la predeterminada", () => {
    expect(banderasUiV2({})).toEqual({ uiV2: false, preview: false });
  });
  it("VITE_UI_V2=1 enciende la V2; 0 o vacía la deja apagada", () => {
    expect(banderasUiV2({ VITE_UI_V2: "1" }).uiV2).toBe(true);
    expect(banderasUiV2({ VITE_UI_V2: " 1 " }).uiV2).toBe(true);
    expect(banderasUiV2({ VITE_UI_V2: "0" }).uiV2).toBe(false);
    expect(banderasUiV2({ VITE_UI_V2: "" }).uiV2).toBe(false);
  });
  it("PREVIEW solo vale con la V2 encendida", () => {
    expect(banderasUiV2({ VITE_UI_V2_PREVIEW: "1" })).toEqual({ uiV2: false, preview: false });
    expect(banderasUiV2({ VITE_UI_V2: "1", VITE_UI_V2_PREVIEW: "1" })).toEqual({ uiV2: true, preview: true });
  });
  it("el build rechaza valores distintos de 1 o 0", () => {
    expect(errorDeBanderasUiV2({})).toBeNull();
    expect(errorDeBanderasUiV2({ VITE_UI_V2: "1", VITE_UI_V2_PREVIEW: "0" })).toBeNull();
    expect(errorDeBanderasUiV2({ VITE_UI_V2: "true" })).toMatch(/VITE_UI_V2 vale "true"/);
    expect(errorDeBanderasUiV2({ VITE_UI_V2_PREVIEW: "si" })).toMatch(/VITE_UI_V2_PREVIEW/);
  });
  it("en las pruebas (sin la bandera) las constantes de compilación quedan apagadas", () => {
    expect(UI_V2).toBe(false);
    expect(UI_V2_PREVIEW).toBe(false);
  });
});
