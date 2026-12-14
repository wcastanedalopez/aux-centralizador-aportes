/**
 * GUARDA DEL TEST (S2): "catálogo solo tras el test", también en la V1.
 *
 * Quien no haya completado el test en este dispositivo y entre al catálogo o a la
 * ficha de una mascota (por menú, enlace o URL directa) llega al test, sin ver
 * ningún animal. Al terminarlo vuelve a la ruta que había pedido.
 *
 * Es una guarda de INTERFAZ: el catálogo público sale de la RPC get_catalog, que no
 * expone datos personales (ver docs/auditoria/DECISIONES.md, D-016).
 * La V2 debe reutilizar estas funciones y el componente RequiereTest.
 */
import { QUESTIONS, sanitizeAnswers } from "@/lib/psychometrics";
import type { AdopterProfile } from "@/lib/types";

const CATALOGO = "/catalogo";

function soloRuta(ruta: string): string {
  return ruta.split(/[?#]/)[0] ?? "";
}

/** true para /catalogo y /mascota/:id (las rutas que muestran animales). */
export function rutaRequiereTest(ruta: string): boolean {
  const r = soloRuta(ruta);
  return r === CATALOGO || r === `${CATALOGO}/` || /^\/mascota\/[^/]+\/?$/.test(r);
}

/**
 * A dónde volver al terminar el test: la ruta protegida que se pidió, o el catálogo.
 * Nunca otra ruta ni otro sitio (evita redirecciones abiertas con el estado de navegación).
 */
export function destinoTrasTest(desde: unknown): string {
  if (typeof desde !== "string" || !desde.startsWith("/") || desde.startsWith("//") || desde.includes("..") || desde.includes("\\")) return CATALOGO;
  return rutaRequiereTest(desde) ? desde : CATALOGO;
}

/** Hay test completo en este dispositivo: un perfil con TODAS las preguntas vigentes respondidas. */
export function puedeVerCatalogo(p: Pick<AdopterProfile, "answers"> | null | undefined): boolean {
  if (!p) return false;
  return Object.keys(sanitizeAnswers(p.answers)).length === QUESTIONS.length;
}
