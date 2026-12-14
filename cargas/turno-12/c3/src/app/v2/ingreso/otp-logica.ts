/**
 * OTP de 6 casillas del ingreso V2 (S5 · D2; maquetas IngresoV4 e IngresoMovilV4).
 * Solo la presentación: el código se envía y se verifica con sendLoginCode y
 * verifyLoginCode de src/lib/supabase-service.ts, sin cambiarlos.
 */
import type { Membership } from "@/lib/types";

export const LARGO_CODIGO = 6;

/** Segundos antes de poder pedir otro código (Supabase pide 60 s entre correos de OTP). */
export const SEGUNDOS_REENVIO = 60;

export function digitosDesde(texto: string): string[] {
  return (texto.match(/\d/g) ?? []).slice(0, LARGO_CODIGO);
}

/** Pega un texto desde la casilla `desde`: llena las siguientes y devuelve dónde dejar el foco. */
export function pegarCodigo(casillas: readonly string[], desde: number, texto: string): { casillas: string[]; foco: number } {
  const nuevas = [...casillas];
  const d = digitosDesde(texto);
  let i = desde;
  for (const x of d) {
    if (i >= LARGO_CODIGO) break;
    nuevas[i] = x;
    i++;
  }
  return { casillas: nuevas, foco: Math.min(LARGO_CODIGO - 1, Math.max(desde, i - 1)) };
}

export function codigoCompleto(casillas: readonly string[]): string | null {
  const c = casillas.join("");
  return /^\d{6}$/.test(c) ? c : null;
}

const ROLES: Record<Membership["role"], string> = {
  ORG_EDITOR: "Fundación",
  CURADOR: "Curaduría",
  ADMIN: "Administración",
};

export function nombreRol(rol: Membership["role"]): string {
  return ROLES[rol];
}
