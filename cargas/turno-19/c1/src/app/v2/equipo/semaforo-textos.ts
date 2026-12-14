/** Textos y cifras de una fila del semáforo (sin componentes: así la lista y el detalle comparten lo mismo). */
import { ciudadTexto } from "./equipo-logica";
import { QUESTIONS } from "@/lib/psychometrics";
import type { Evaluated } from "@/lib/triaje";
import type { ApplicationStatus } from "@/lib/types";
import { housingLabel } from "@/lib/whatsapp";
import type { EstadoSemaforo } from "@/ui/v2/Chip";

export const ESTADO_SEMAFORO: Record<Evaluated["triage"], EstadoSemaforo> = { FILTRO_VERDE: "verde", FILTRO_AMARILLO: "amarillo", FILTRO_ROJO: "rojo" };
export const TEXTO_SEMAFORO: Record<EstadoSemaforo, string> = { verde: "Verde", amarillo: "Amarillo", rojo: "Rojo" };
export const TEXTO_GESTION: Partial<Record<ApplicationStatus, string>> = { CONTACTADO: "Contactada", APROBADO: "Aprobada", DESCARTADO: "Archivada" };

export function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Resumen de una línea: la ciudad, la vivienda y el permiso, como en la V1. */
export function resumenFila(e: Evaluated): string {
  const { app, housing } = e;
  const permiso = housing.isRented ? (housing.hasLandlordPermission ? "arriendo con permiso" : "arriendo SIN permiso") : "vivienda propia/familiar";
  return `${ciudadTexto(app.applicantCity)} · ${housingLabel(housing.housingType)} · ${permiso}`;
}

export function afinidadFila(e: Evaluated): string {
  // Test incompleto: sin afinidad calculada todavía (la maqueta muestra "—").
  return e.answeredCount < QUESTIONS.length ? "—" : `${e.match.score} %`;
}
