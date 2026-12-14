/**
 * Lógica de la Guía 3-3-3 V2 (S5 · D2). El reporte por WhatsApp es EL MISMO de la V1
 * (src/app/routes/Seguimiento.tsx): mismas líneas y mismos emojis en el mensaje, para que
 * la fundación lo reciba igual. En pantalla, la V2 muestra el ánimo sin emoji (HANDOFF §9).
 */
import type { Milestone } from "@/data/followup-333";

export const ANIMOS = [
  { id: "bien", mensaje: "😊 Muy bien", etiqueta: "Muy bien" },
  { id: "adaptando", mensaje: "🙂 Adaptándonos", etiqueta: "Adaptándonos" },
  { id: "ayuda", mensaje: "🆘 Necesito orientación", etiqueta: "Necesito orientación" },
] as const;

export type Animo = (typeof ANIMOS)[number]["id"];

/** Líneas del mensaje, idénticas a las de la V1. */
export function lineasReporte(hito: Pick<Milestone, "title" | "evidence">, animo: Animo, nota: string): string[] {
  return [
    animo === "ayuda" ? `🆘 *Pido orientación · ${hito.title}*` : `🐾 *Reporte de seguimiento · ${hito.title}*`,
    `Ánimo de la familia: ${ANIMOS.find((x) => x.id === animo)?.mensaje ?? animo}`,
    nota ? `Notas: ${nota.slice(0, 500)}` : "",
    `Adjunto: ${hito.evidence}`,
  ].filter(Boolean);
}
