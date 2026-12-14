/**
 * S6 · D3 · Lógica pura de Postulación (3 pasos, D-023) y Confirmación (D-024).
 */
import { OPCIONES_VIVIENDA } from "@/lib/borrador-test";
import { QUESTIONS } from "@/lib/psychometrics";
import type { AdopterProfile, ApplicationType } from "@/lib/types";

export function textoOpcionElegida(questionId: string, answers: Record<string, string>): string | null {
  const q = QUESTIONS.find((x) => x.id === questionId);
  const optId = answers[questionId];
  if (!q || !optId) return null;
  return q.options.find((o) => o.id === optId)?.text ?? null;
}

/**
 * Paso 1 ("Confirma tu hogar", D-023): muestra Vivienda y Quiénes viven
 * tomados directamente del perfil real guardado por el test.
 */
export function resumenHogarPostulacion(perfil: Pick<AdopterProfile, "housing" | "answers">): {
  vivienda: string;
  detalleVivienda: string | null;
  convivencia: string;
} {
  const opcionVivienda = OPCIONES_VIVIENDA.find((o) => o.id === perfil.housing.housingType);
  const tipoNombre = opcionVivienda?.nombre ?? perfil.housing.housingType;
  const situacionVivienda = textoOpcionElegida("q4_vivienda_dos_anos", perfil.answers);
  const convivencia = textoOpcionElegida("q6_hogar_convivencia", perfil.answers) ?? "Tomado de tu test";
  return {
    vivienda: tipoNombre,
    detalleVivienda: situacionVivienda,
    convivencia,
  };
}

export function encabezadoTipoPostulacion(tipo: ApplicationType): string {
  if (tipo === "HOGAR_DE_PASO") return "Ser su hogar de paso";
  if (tipo === "APADRINAMIENTO") return "Apadrinar a";
  return "Te postulas para adoptar a";
}

export function etiquetaBotonPostulacion(pendientes: number): string {
  if (pendientes <= 0) return "Enviar postulación";
  return pendientes === 1 ? "Marca 1 casilla más" : `Marca ${pendientes} casillas más`;
}

export function parametroTipoSolicitud(valor: string | null): ApplicationType | null {
  if (valor === "ADOPCION" || valor === "HOGAR_DE_PASO" || valor === "APADRINAMIENTO") return valor;
  return null;
}

/** Código corto de demostración (solo visible con VITE_UI_V2_PREVIEW=1, D-024). */
export function codigoDemostracion(applicationId: string | null): string {
  const limpio = (applicationId ?? "DEMO").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const sufijo = (limpio.slice(-4) || "DEMO").padStart(4, "0");
  return `ALY-${sufijo}`;
}
