/**
 * CHIPS de la V2 (HANDOFF §1, §3 y §4).
 * - Chip de estado (forma de píldora, 12–13 px, 600) con tonos de los tokens.
 *   Hacia el adoptante NUNCA hay rojo: no existe un tono rojo en Chip.
 * - ChipSemaforo: SOLO zona del equipo (tema noche, HANDOFF §1.3). El texto va
 *   siempre con punto. Nunca se usa hacia el adoptante.
 * - ChipFiltro: botón de filtro (radio 14 px, no píldora), área táctil ≥ 44 px, aria-pressed.
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type TonoChip = "laguna" | "salvia" | "ambar" | "violeta" | "durazno" | "neutro";

const TONO: Record<TonoChip, string> = {
  laguna: "bg-laguna-50 text-laguna-900",
  salvia: "bg-salvia-100 text-salvia-700",
  ambar: "bg-ambar-50 text-ambar-700",
  violeta: "bg-violeta-50 text-violeta-700",
  durazno: "bg-durazno-100 text-durazno-100-texto",
  neutro: "bg-superficie text-texto-2 noche:bg-noche-2 noche:text-noche-texto-2",
};

export default function Chip({ tono = "neutro", icono, children, className }: { tono?: TonoChip; icono?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      data-tono={tono}
      className={cn("inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold leading-tight", TONO[tono], className)}
    >
      {icono}
      {children}
    </span>
  );
}

export type EstadoSemaforo = "verde" | "amarillo" | "rojo";
const SEMAFORO: Record<EstadoSemaforo, { clase: string; punto: string }> = {
  verde: { clase: "bg-semaforo-verde-fondo text-semaforo-verde", punto: "bg-semaforo-verde" },
  amarillo: { clase: "bg-semaforo-amarillo-fondo text-semaforo-amarillo", punto: "bg-semaforo-amarillo" },
  rojo: { clase: "bg-semaforo-rojo-fondo text-semaforo-rojo", punto: "bg-semaforo-rojo" },
};

/** Semáforo de la fundación (tema noche). Siempre con punto. Solo zona del equipo. */
export function ChipSemaforo({ estado, children, className }: { estado: EstadoSemaforo; children: ReactNode; className?: string }) {
  const s = SEMAFORO[estado];
  return (
    <span data-semaforo={estado} className={cn("inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold", s.clase, className)}>
      <span aria-hidden="true" className={cn("size-[7px] rounded-full", s.punto)} />
      {children}
    </span>
  );
}

export interface ChipFiltroProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  activo: boolean;
  icono?: ReactNode;
}

/** Filtro con estado (CatalogoV4): aria-pressed, 44 px de alto, radio 14 px. */
export function ChipFiltro({ activo, icono, className, children, type = "button", ...rest }: ChipFiltroProps) {
  return (
    <button
      type={type}
      aria-pressed={activo}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-[14px] px-4 font-texto text-[15px] font-semibold transition-colors duration-180 ease-toque",
        activo
          ? "bg-tinta text-blanco noche:bg-noche-texto noche:text-noche"
          : "bg-blanco text-tinta shadow-[inset_0_0_0_1px_var(--color-linea)] hover:bg-superficie noche:bg-noche-2 noche:text-noche-texto noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
        className,
      )}
      {...rest}
    >
      {icono}
      {children}
    </button>
  );
}
