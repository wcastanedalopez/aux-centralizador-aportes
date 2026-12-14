/**
 * ZONAS de la V2 (S5 · D2 + S6 · D3 · D-019): qué rutas pinta la V2 y cuáles siguen en la V1.
 * Las rutas son las MISMAS de la V1 (no se crea ninguna).
 *  - D2 cubre Inicio, Ingreso, Guía 3-3-3, Privacidad y No encontrada.
 *  - D3 suma Test, Catálogo y Ficha (con Pausa, Postulación y Confirmación dentro de las mismas rutas).
 *  - D4 (S7) suma la zona del equipo en tema noche: /panel (Hoy y Solicitudes), /contrato (Acta), /escudo y /publicar.
 *    Con eso la V2 cubre TODAS las rutas de la V1: RUTAS_V1 queda vacía (se conserva el mecanismo por si una
 *    ruta futura tarda en pasar a la V2, p. ej. en una rama de trabajo).
 */
export type ZonaV2 =
  | "inicio"
  | "ingreso"
  | "seguimiento"
  | "privacidad"
  | "test"
  | "catalogo"
  | "mascota"
  | "panel"
  | "contrato"
  | "escudo"
  | "publicar"
  | "no-encontrada"
  | "v1";

/** Rutas de la V1 que la V2 todavía no cubre. Vacía desde D4 (S7). */
const RUTAS_V1: RegExp[] = [];

const PUBLICAS: Record<string, ZonaV2> = {
  "/": "inicio",
  "/ingresar": "ingreso",
  "/seguimiento": "seguimiento",
  "/privacidad": "privacidad",
  "/test": "test",
  "/catalogo": "catalogo",
  "/panel": "panel",
  "/contrato": "contrato",
  "/escudo": "escudo",
  "/publicar": "publicar",
};

const RUTA_MASCOTA = /^\/mascota\/[^/]+$/;

export function zonaV2(pathname: string): ZonaV2 {
  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname || "/";
  const publica = PUBLICAS[ruta];
  if (publica) return publica;
  if (RUTA_MASCOTA.test(ruta)) return "mascota";
  if (RUTAS_V1.some((r) => r.test(ruta))) return "v1";
  return "no-encontrada";
}
