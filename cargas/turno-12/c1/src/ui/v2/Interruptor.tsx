/**
 * INTERRUPTOR de la V2 (HANDOFF §7; maqueta PublicarV4).
 * <button role="switch" aria-checked>, con su etiqueta visible dentro (nombre accesible).
 * Pista de 42 × 26 px y perilla blanca de 20 px. Área táctil de 48 px de alto.
 * Noche: encendido laguna-clara, apagado noche-control-apagado (#33494F).
 * Día (decisión propia D-037, no hay maqueta): encendido laguna-700, apagado texto-3 (≥ 3:1).
 */
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface InterruptorProps {
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  children: ReactNode;
  deshabilitado?: boolean;
  className?: string;
}

export default function Interruptor({ activo, onCambiar, children, deshabilitado = false, className }: InterruptorProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      disabled={deshabilitado}
      onClick={() => onCambiar(!activo)}
      className={cn(
        "inline-flex min-h-12 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left font-texto text-[15px] font-medium text-tinta noche:text-noche-texto",
        "disabled:cursor-default disabled:opacity-60",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-[26px] w-[42px] flex-none rounded-[13px] transition-colors duration-200",
          activo ? "bg-laguna-700 noche:bg-laguna-clara" : "bg-texto-3 noche:bg-noche-control-apagado",
        )}
      >
        <span
          className="absolute top-[3px] size-5 rounded-[10px] bg-blanco transition-[left] duration-200 ease-entrada"
          style={{ left: activo ? 19 : 3 }}
        />
      </span>
      {children}
    </button>
  );
}
