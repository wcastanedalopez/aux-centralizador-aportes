/**
 * CAMPO de texto de la V2 (HANDOFF §4; maqueta PostulacionMovilV4).
 * - label siempre visible y unido al input (htmlFor/id).
 * - Alto 56 px, radio 16 px, borde 1,5 px borde-input por dentro, texto 17 px.
 * - Error: borde 2 px `error`, fondo `error-fondo` y mensaje con ícono debajo,
 *   unido con aria-describedby y aria-invalid. El error es el ÚNICO rojo de la V2
 *   en la zona pública (error de campo, no un juicio sobre la persona).
 * - Ayuda opcional (texto-3) también por aria-describedby.
 */
import { useId, type InputHTMLAttributes } from "react";
import Icono from "./Icono";
import { WarningCircle } from "./iconos/phosphor";
import { cn } from "./cn";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  etiqueta: string;
  /** Muestra el asterisco (decorativo) y marca el input como required. */
  obligatorio?: boolean;
  /** "(opcional)" junto a la etiqueta. */
  opcional?: boolean;
  ayuda?: string;
  error?: string | null;
  id?: string;
}

export default function Field({ etiqueta, obligatorio = false, opcional = false, ayuda, error, id, className, ...rest }: FieldProps) {
  const auto = useId();
  const campoId = id ?? `campo-${auto}`;
  const ayudaId = ayuda ? `${campoId}-ayuda` : undefined;
  const errorId = error ? `${campoId}-error` : undefined;
  const describedBy = [errorId, ayudaId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={campoId} className="text-[15px] font-semibold text-tinta noche:text-noche-texto">
        {etiqueta}
        {obligatorio && (
          <span aria-hidden="true" className="text-error noche:text-semaforo-rojo">
            {" "}
            *
          </span>
        )}
        {opcional && <span className="font-normal text-texto-3 noche:text-noche-texto-3"> (opcional)</span>}
      </label>
      <input
        id={campoId}
        required={obligatorio || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-14 w-full rounded-2xl border-0 px-4 font-texto text-[17px] text-tinta outline-none placeholder:text-texto-3",
          "noche:bg-noche-2 noche:text-noche-texto noche:placeholder:text-noche-texto-3",
          error
            ? "bg-error-fondo shadow-[inset_0_0_0_2px_var(--color-error)] noche:shadow-[inset_0_0_0_2px_var(--color-semaforo-rojo)]"
            : "bg-blanco shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
          "focus-visible:outline-2 focus-visible:outline-offset-3",
          "disabled:cursor-not-allowed disabled:bg-superficie disabled:text-texto-2 disabled:shadow-[inset_0_0_0_1px_var(--color-linea)] noche:disabled:bg-noche-1 noche:disabled:text-noche-texto-2 noche:disabled:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
        )}
        {...rest}
      />
      {error && (
        <span id={errorId} className="flex items-center gap-1.5 text-sm font-semibold text-error noche:text-semaforo-rojo">
          <Icono nombre={WarningCircle} tamano={16} />
          {error}
        </span>
      )}
      {ayuda && (
        <span id={ayudaId} className="text-sm text-texto-3 noche:text-noche-texto-3">
          {ayuda}
        </span>
      )}
    </div>
  );
}
