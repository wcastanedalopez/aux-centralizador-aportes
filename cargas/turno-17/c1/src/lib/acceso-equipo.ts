/**
 * ACCESO A LA ZONA DEL EQUIPO · lógica pura compartida por la V1 (RequireMembership) y la V2 (ZonaEquipo).
 * Es solo UX: la protección real la hace la base de datos (RLS) aunque alguien salte la pantalla.
 *
 * Reglas (idénticas a las de la V1, S7 · D4 las extrajo sin cambiarlas):
 *  - sin sesión → "sin-sesion" ("Acceso para fundaciones");
 *  - organización pendiente → "pendiente", pero SOLO donde se exige verificación (el Escudo);
 *  - curaduría y administración cuentan como verificadas.
 */
import type { Membership } from "@/lib/types";

export type DecisionAcceso = "cargando" | "sin-sesion" | "pendiente" | "permitido";

export function organizacionVerificada(m: Membership): boolean {
  return m.role !== "ORG_EDITOR" || m.orgVerified;
}

export function decidirAcceso(i: { membership: Membership | null; cargando: boolean; requiereVerificada: boolean }): DecisionAcceso {
  if (i.cargando) return "cargando";
  if (!i.membership) return "sin-sesion";
  if (i.requiereVerificada && !organizacionVerificada(i.membership)) return "pendiente";
  return "permitido";
}

/** Rutas de la zona del equipo que exigen organización verificada (hoy, solo el Escudo). */
const RUTAS_VERIFICADAS = [/^\/escudo$/];

export function rutaRequiereVerificada(ruta: string): boolean {
  const limpia = ruta.length > 1 ? ruta.replace(/\/+$/, "") : ruta;
  return RUTAS_VERIFICADAS.some((r) => r.test(limpia));
}
