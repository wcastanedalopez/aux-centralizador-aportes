/**
 * S5 · D2 · Lógica pura de la zona pública V2 (rutas, menú, botón principal, aviso y OTP).
 * Se escribieron ANTES de la implementación (rojo → verde).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { zonaV2 } from "./zonas";
import { botonPrincipal, destinoFormas, enlacesEscritorio, enlacesMovil } from "./publica/navegacion-publica";
import { AVISO_CLAVE, avisoVisto, marcarAvisoVisto } from "./publica/aviso-logica";
import { codigoCompleto, digitosDesde, nombreRol, pegarCodigo, SEGUNDOS_REENVIO } from "./ingreso/otp-logica";

describe("zonaV2: qué rutas pinta la V2 en D2 y D3 (D-019: mismas rutas de la V1)", () => {
  it.each([
    ["/", "inicio"],
    ["/ingresar", "ingreso"],
    ["/seguimiento", "seguimiento"],
    ["/privacidad", "privacidad"],
    ["/test", "test"],
    ["/catalogo", "catalogo"],
    ["/catalogo/", "catalogo"],
    ["/mascota/abc", "mascota"],
    ["/mascota/00000000-0000-4000-8000-000000000101/", "mascota"],
    ["/panel", "panel"],
    ["/panel/", "panel"],
    ["/publicar", "publicar"],
    ["/contrato", "contrato"],
    ["/escudo", "escudo"],
    ["/ruta-que-no-existe", "no-encontrada"],
    ["/fundacion", "no-encontrada"],
    ["/postular/abc", "no-encontrada"],
    ["/__v2", "no-encontrada"],
    ["/mascota", "no-encontrada"],
    ["/mascota/abc/extra", "no-encontrada"],
  ] as const)("%s → %s", (ruta, zona) => {
    expect(zonaV2(ruta)).toBe(zona);
  });

  it("S7 · D4: la zona del equipo ya es V2 y no queda ninguna ruta pintada por la V1 (D-019: sin rutas nuevas)", () => {
    for (const ruta of ["/publicar", "/panel", "/contrato", "/escudo"]) expect(zonaV2(ruta)).not.toBe("v1");
  });

  it("tolera la barra final", () => {
    expect(zonaV2("/seguimiento/")).toBe("seguimiento");
    expect(zonaV2("/ingresar/")).toBe("ingreso");
    expect(zonaV2("/test/")).toBe("test");
  });
});

describe("botón principal del Inicio (un único botón principal, D-030)", () => {
  it("sin test: 'Hacer el test · 2 min' → /test", () => {
    expect(botonPrincipal(false)).toEqual({ texto: "Hacer el test · 2 min", corto: "Hacer el test", a: "/test" });
  });
  it("con test completo: 'Ver mis compatibles' → /catalogo", () => {
    expect(botonPrincipal(true)).toEqual({ texto: "Ver mis compatibles", corto: "Ver mis compatibles", a: "/catalogo" });
  });
});

describe("Tres formas de ayudar (D-030)", () => {
  it("Adoptar y Hogar de paso → /test; Apadrinar → /catalogo?modo=apadrinar", () => {
    expect(destinoFormas()).toEqual({ adoptar: "/test", hogar: "/test", apadrinar: "/catalogo?modo=apadrinar" });
  });
});

describe("menú público (D-022, HANDOFF §11)", () => {
  const base = { ruta: "/", membresia: false, testCompleto: false, vistaPrevia: false };

  it("celular sin PREVIEW: Inicio · Test · Catálogo (candado) · 3-3-3", () => {
    const m = enlacesMovil(base);
    expect(m.map((e) => [e.a, e.etiqueta])).toEqual([
      ["/", "Inicio"],
      ["/test", "Test"],
      ["/catalogo", "Catálogo"],
      ["/seguimiento", "3-3-3"],
    ]);
    expect(m[2]?.candado).toBe(true);
    expect(m[0]?.actual).toBe(true);
  });

  it("con el test completo el catálogo pierde el candado", () => {
    expect(enlacesMovil({ ...base, testCompleto: true })[2]?.candado).toBe(false);
  });

  it("con membresía, el 4.º ítem lleva a /panel (el rol sale de la membresía)", () => {
    const cuarto = enlacesMovil({ ...base, membresia: true })[3];
    expect(cuarto?.a).toBe("/panel");
    expect(cuarto?.etiqueta).toBe("Mi refugio");
  });

  it("'Mi proceso' solo con PREVIEW y, sin sesión, lleva a /ingresar", () => {
    expect(enlacesMovil(base).some((e) => e.etiqueta === "Mi proceso")).toBe(false);
    const cuarto = enlacesMovil({ ...base, vistaPrevia: true })[3];
    expect(cuarto).toMatchObject({ a: "/ingresar", etiqueta: "Mi proceso" });
  });

  it("escritorio: Inicio · Cómo funciona · Guía · Catálogo, sin herramientas internas", () => {
    const e = enlacesEscritorio({ ...base, ruta: "/seguimiento" });
    expect(e.map((x) => x.etiqueta)).toEqual(["Inicio", "Cómo funciona", "Guía", "Catálogo"]);
    expect(e.find((x) => x.etiqueta === "Guía")).toMatchObject({ a: "/seguimiento", actual: true });
    expect(e.find((x) => x.etiqueta === "Cómo funciona")?.a).toBe("/#como");
    for (const x of [...e, ...enlacesMovil(base)]) expect(x.a).not.toMatch(/^\/(panel|publicar|contrato|escudo)/);
  });
});

describe("aviso antiestafa: solo en la primera visita (safe-storage)", () => {
  const almacen = new Map<string, string>();
  beforeEach(() => {
    almacen.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => almacen.get(k) ?? null,
        setItem: (k: string, v: string) => void almacen.set(k, v),
        removeItem: (k: string) => void almacen.delete(k),
      },
    });
  });

  it("no visto al principio; visto después de marcarlo, con el prefijo de safe-storage", () => {
    expect(avisoVisto()).toBe(false);
    marcarAvisoVisto();
    expect(avisoVisto()).toBe(true);
    expect([...almacen.keys()]).toEqual([`aleya:${AVISO_CLAVE}`]);
  });

  it("sin almacenamiento (incógnito) no rompe: se considera no visto", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("bloqueado");
        },
        setItem: () => {
          throw new Error("bloqueado");
        },
      },
    });
    expect(avisoVisto()).toBe(false);
    expect(() => marcarAvisoVisto()).not.toThrow();
  });
});

describe("OTP de 6 casillas (reutiliza el servicio existente)", () => {
  it("digitosDesde deja solo números y como máximo 6", () => {
    expect(digitosDesde("48 19-02x7")).toEqual(["4", "8", "1", "9", "0", "2"]);
    expect(digitosDesde("abc")).toEqual([]);
  });

  it("pegar el código completo llena todas las casillas desde la primera", () => {
    expect(pegarCodigo(["", "", "", "", "", ""], 0, "481902")).toEqual({ casillas: ["4", "8", "1", "9", "0", "2"], foco: 5 });
  });

  it("pegar desde una casilla intermedia llena desde ahí", () => {
    expect(pegarCodigo(["4", "8", "", "", "", ""], 2, "1902")).toEqual({ casillas: ["4", "8", "1", "9", "0", "2"], foco: 5 });
  });

  it("codigoCompleto solo con 6 dígitos", () => {
    expect(codigoCompleto(["4", "8", "1", "9", "0", "2"])).toBe("481902");
    expect(codigoCompleto(["4", "8", "", "9", "0", "2"])).toBeNull();
  });

  it("el rol que se muestra sale de la membresía", () => {
    expect(nombreRol("ORG_EDITOR")).toBe("Fundación");
    expect(nombreRol("CURADOR")).toBe("Curaduría");
    expect(nombreRol("ADMIN")).toBe("Administración");
  });

  it("reenviar el código: espera de 60 s (intervalo mínimo de Supabase entre correos)", () => {
    expect(SEGUNDOS_REENVIO).toBe(60);
  });
});

describe("S5 · D2 · Apadrinar desde el Inicio conserva ?modo=apadrinar tras el test (precisión n)", () => {
  it("la guarda devuelve exactamente /catalogo?modo=apadrinar al terminar el test", async () => {
    const { destinoTrasTest, rutaRequiereTest } = await import("@/lib/guarda-test");
    const apadrinar = destinoFormas().apadrinar;
    expect(rutaRequiereTest(apadrinar)).toBe(true);
    expect(destinoTrasTest(apadrinar)).toBe("/catalogo?modo=apadrinar");
  });
});

describe("S5 · D2 · Guía 3-3-3: el reporte por WhatsApp es el mismo de la V1", () => {
  it("mismas líneas y emojis que src/app/routes/Seguimiento.tsx", async () => {
    const { lineasReporte } = await import("./publica/seguimiento-logica");
    const hito = { title: "Día 3 · Descompresión", evidence: "Foto de su rincón de descanso." };
    expect(lineasReporte(hito, "bien", "")).toEqual([
      "🐾 *Reporte de seguimiento · Día 3 · Descompresión*",
      "Ánimo de la familia: 😊 Muy bien",
      "Adjunto: Foto de su rincón de descanso.",
    ]);
    expect(lineasReporte(hito, "ayuda", "x".repeat(600))).toEqual([
      "🆘 *Pido orientación · Día 3 · Descompresión*",
      "Ánimo de la familia: 🆘 Necesito orientación",
      `Notas: ${"x".repeat(500)}`,
      "Adjunto: Foto de su rincón de descanso.",
    ]);
    expect(lineasReporte(hito, "adaptando", "Come bien")[1]).toBe("Ánimo de la familia: 🙂 Adaptándonos");
  });
});
