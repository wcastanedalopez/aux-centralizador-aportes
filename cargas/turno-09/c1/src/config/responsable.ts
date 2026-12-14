/**
 * ============================================================================
 *  RESPONSABLES DEL TRATAMIENTO DE DATOS (Ley 1581 de 2012 · CUM-01)
 * ============================================================================
 *  Adriana: reemplaza cada "[PENDIENTE]" por el dato real, entre las comillas.
 *  Los responsables son PERSONAS NATURALES (decisión de la fase A4).
 *
 *  Mientras quede un solo "[PENDIENTE]":
 *   - El build ESTRICTO de producción (`npm run build` sin VITE_DATOS_FICTICIOS)
 *     FALLA a propósito: no se puede publicar una política sin responsable.
 *   - La demo compila y /privacidad muestra "Datos del responsable pendientes".
 *
 *  La CIUDAD y la DIRECCIÓN son el domicilio para notificaciones de los
 *  responsables, NO una ciudad de operación: pueden ser de cualquier lugar.
 *  Por eso este archivo está excluido del guardián territorial
 *  (scripts/verificar-ciudades.mjs).
 *
 *  Sin dependencias: lo importan la app y vite.config.ts.
 * ============================================================================
 */

export const PENDIENTE = "[PENDIENTE]";

export interface DatosResponsable {
  /** Nombres completos de las personas naturales responsables. Ej.: "Nombre Apellido y Nombre Apellido". */
  NOMBRES: string;
  /** Ciudad del domicilio de notificaciones (puede ser cualquier ciudad). */
  CIUDAD: string;
  /** Dirección para notificaciones (la exige el Decreto 1074 de 2015, art. 2.2.2.25.3.1). No tiene que ser la residencia. */
  DIRECCION: string;
  /** Correo exclusivo para consultas y reclamos de datos personales (habeas data). */
  CORREO: string;
  /** Teléfono o WhatsApp de contacto para habeas data. */
  TELEFONO: string;
}

export const RESPONSABLE: DatosResponsable = {
  NOMBRES: "[PENDIENTE]",
  CIUDAD: "[PENDIENTE]",
  DIRECCION: "[PENDIENTE]",
  CORREO: "[PENDIENTE]",
  TELEFONO: "[PENDIENTE]",
};

export const CAMPOS_RESPONSABLE = ["NOMBRES", "CIUDAD", "DIRECCION", "CORREO", "TELEFONO"] as const;
export type CampoResponsable = (typeof CAMPOS_RESPONSABLE)[number];

/** Campos que siguen vacíos o con el marcador [PENDIENTE]. */
export function camposPendientes(r: DatosResponsable = RESPONSABLE): CampoResponsable[] {
  return CAMPOS_RESPONSABLE.filter((k) => {
    const v = r[k]?.trim() ?? "";
    return v === "" || v.includes(PENDIENTE);
  });
}
