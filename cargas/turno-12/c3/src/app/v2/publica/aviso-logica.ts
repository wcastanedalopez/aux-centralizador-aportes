/**
 * AVISO ANTIESTAFA (S5 · D2; maquetas AvisoV4 y AvisoMovilV4): bandera "visto" de la
 * primera visita. Se guarda con src/lib/safe-storage.ts (nunca localStorage directo, regla 5),
 * con el prefijo "aleya:" de la app: "Borrar todo de este celular" (/privacidad) también la quita.
 * No es un dato personal: solo recuerda que este navegador ya vio el aviso.
 */
import { readJSON, writeJSON } from "@/lib/safe-storage";

export const AVISO_CLAVE = "aviso-estafas-visto-v1";

export function avisoVisto(): boolean {
  return readJSON<boolean>(AVISO_CLAVE, false) === true;
}

export function marcarAvisoVisto(): void {
  writeJSON(AVISO_CLAVE, true);
}
