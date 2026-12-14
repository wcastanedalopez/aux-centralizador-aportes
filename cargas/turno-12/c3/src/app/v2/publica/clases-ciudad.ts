/**
 * Clases V2 (tokens) para CitySelector dentro del diálogo de ciudad (S5 · D2).
 * Viven en src/app/v2 para que la hoja de la V2 las genere; la V1 no las ve (D-040).
 * Las opciones siguen el patrón de ChoiceList (HANDOFF §4): elegida en laguna-700.
 */
import type { ClasesCiudadV2 } from "@/components/CitySelector";

export const CLASES_CIUDAD: ClasesCiudadV2 = {
  leyenda: "mb-3 text-[15px] font-semibold text-tinta",
  grupo: "grid grid-cols-2 gap-2.5",
  opcion: "flex min-h-[76px] cursor-pointer flex-col items-start justify-center gap-0.5 rounded-[18px] border-0 px-4 text-left font-texto",
  activa: "bg-laguna-700 text-blanco",
  inactiva: "bg-blanco text-tinta shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] hover:bg-superficie",
  nombre: "font-display text-lg font-bold",
  detalle: "text-sm opacity-80",
};
