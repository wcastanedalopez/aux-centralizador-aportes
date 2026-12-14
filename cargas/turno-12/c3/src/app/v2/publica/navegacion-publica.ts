/**
 * MENÚ y BOTÓN PRINCIPAL de la zona pública V2 (S5 · D2). Lógica pura, probada en Vitest.
 * - HANDOFF §11: desde la zona pública no hay enlaces a herramientas internas. El único
 *   camino al equipo es "¿Eres de una fundación?" del pie (va en ZonaPublica, no aquí).
 * - D-022: sin cuentas de persona. "Mi proceso" solo con VITE_UI_V2_PREVIEW (y sin sesión
 *   lleva a /ingresar). Sin PREVIEW, el 4.º ítem del celular es "3-3-3"; con membresía, /panel.
 * - D-030: un único botón principal, "Hacer el test"; con el test completo, "Ver mis compatibles".
 * - Escritorio (maqueta InicioV4): Inicio · Cómo funciona · Guía · Catálogo. "Guía" lleva a
 *   /seguimiento, la única guía que existe hoy (la regla 3-3-3, D-042).
 */
import type { EnlaceNav } from "@/ui/v2/navegacion";
import { BookOpenText, Buildings, CalendarHeart, ClipboardText, HouseLine, PawPrint, Sparkle, UserCircle } from "@/ui/v2/iconos/phosphor";

export interface ContextoMenu {
  /** pathname actual (para marcar el ítem actual). */
  ruta: string;
  /** Hay una membresía de equipo (el rol sale SIEMPRE de ella, nunca de lo que se elige en el ingreso). */
  membresia: boolean;
  /** Test completo en este dispositivo (puedeVerCatalogo). */
  testCompleto: boolean;
  /** VITE_UI_V2_PREVIEW: demostraciones marcadas. */
  vistaPrevia: boolean;
}

export interface BotonPrincipal {
  texto: string;
  /** Versión corta para el encabezado. */
  corto: string;
  a: string;
}

export function botonPrincipal(testCompleto: boolean): BotonPrincipal {
  return testCompleto
    ? { texto: "Ver mis compatibles", corto: "Ver mis compatibles", a: "/catalogo" }
    : { texto: "Hacer el test · 2 min", corto: "Hacer el test", a: "/test" };
}

/** Destinos de "Tres formas de ayudar" (D-030). Apadrinar pasa por la guarda del test. */
export function destinoFormas() {
  return { adoptar: "/test", hogar: "/test", apadrinar: "/catalogo?modo=apadrinar" } as const;
}

function catalogo(c: ContextoMenu): EnlaceNav {
  return {
    a: "/catalogo",
    etiqueta: "Catálogo",
    icono: PawPrint,
    actual: c.ruta.startsWith("/catalogo"),
    candado: !c.testCompleto,
    ariaLabel: c.testCompleto ? undefined : "Catálogo: se abre al terminar el test",
  };
}

/** Menú inferior del celular (< 1024 px): 4 ítems. */
export function enlacesMovil(c: ContextoMenu): EnlaceNav[] {
  const cuarto: EnlaceNav = c.membresia
    ? { a: "/panel", etiqueta: "Mi refugio", icono: Buildings }
    : c.vistaPrevia
      ? { a: "/ingresar", etiqueta: "Mi proceso", icono: UserCircle, actual: c.ruta === "/ingresar" }
      : { a: "/seguimiento", etiqueta: "3-3-3", icono: CalendarHeart, actual: c.ruta === "/seguimiento" };
  return [
    { a: "/", etiqueta: "Inicio", icono: HouseLine, actual: c.ruta === "/" },
    { a: "/test", etiqueta: "Test", icono: ClipboardText, actual: c.ruta === "/test" },
    catalogo(c),
    cuarto,
  ];
}

/** Menú central del encabezado de escritorio (≥ 1024 px). */
export function enlacesEscritorio(c: ContextoMenu): EnlaceNav[] {
  return [
    { a: "/", etiqueta: "Inicio", icono: HouseLine, actual: c.ruta === "/" },
    { a: "/#como", etiqueta: "Cómo funciona", icono: Sparkle },
    { a: "/seguimiento", etiqueta: "Guía", icono: BookOpenText, actual: c.ruta === "/seguimiento" },
    catalogo(c),
  ];
}
