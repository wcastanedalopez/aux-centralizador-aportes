/**
 * ZONAS de la V2 (S5 · D2 + S6 · D3 · D-019): qué rutas pinta la V2 y cuáles siguen en la V1.
 * Las rutas son las MISMAS de la V1 (no se crea ninguna).
 *  - D2 cubre Inicio, Ingreso, Guía 3-3-3, Privacidad y No encontrada.
 *  - D3 suma Test, Catálogo y Ficha (con Pausa, Postulación y Confirmación dentro de las mismas rutas).
 *  - La zona del equipo (D4: /publicar, /panel, /contrato, /escudo) sigue con la V1.
 */
export type ZonaV2 = "inicio" | "ingreso" | "seguimiento" | "privacidad" | "test" | "catalogo" | "mascota" | "no-encontrada" | "v1";

/** Rutas de la V1 que D2 y D3 todavía no cubren (zona del equipo, D4). */
const RUTAS_V1 = [/^\/publicar$/, /^\/panel$/, /^\/contrato$/, /^\/escudo$/];

const PUBLICAS: Record<string, ZonaV2> = {
  "/": "inicio",
  "/ingresar": "ingreso",
  "/seguimiento": "seguimiento",
  "/privacidad": "privacidad",
  "/test": "test",
  "/catalogo": "catalogo",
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
