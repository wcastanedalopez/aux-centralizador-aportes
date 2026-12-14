import type { AdopterProfile, ApplicationType } from "@/lib/types";

/** Resultado de un envío de postulación (lo que devuelve submitApplication + lo necesario para la Confirmación). */
export interface EnvioPostulacion {
  ok: boolean;
  id: string | null;
  message: string;
  /** Perfil con el WhatsApp ya normalizado (solo en memoria, SEG-08). */
  perfil: AdopterProfile;
  tipo: ApplicationType;
}
