/**
 * BOTÓN de la V2 (HANDOFF §4 y §5).
 * - Alto 56–58 px el principal (tamano "grande"), 44–52 px los secundarios.
 * - Radio 18 px en el tema día y 14 px en el tema noche. Nunca píldora.
 * - Toque: escala 0,98 en 180 ms. Foco: anillo laguna (v2.css).
 * - Deshabilitado: fondo superficie y texto texto-2 (el texto informa: PLAN §8, precisión k).
 * - "cargando": no hay ruedas giratorias (HANDOFF §5); cambia el texto y marca aria-busy.
 * Variantes: principal (laguna; en la noche, durazno con texto tinta), secundario,
 * durazno (apadrinar, "Escuchar") y fantasma.
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "./cn";
import { clasesBoton, type TamanoBoton, type VarianteBoton } from "./clases-boton";

export type { TamanoBoton, VarianteBoton };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
  tamano?: TamanoBoton;
  anchoCompleto?: boolean;
  /** Muestra `textoCargando` y deshabilita el botón (sin rueda giratoria). */
  cargando?: boolean;
  textoCargando?: string;
  icono?: ReactNode;
  iconoFinal?: ReactNode;
}

export default function Button({
  variante = "principal",
  tamano = "normal",
  anchoCompleto = false,
  cargando = false,
  textoCargando = "Enviando…",
  icono,
  iconoFinal,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      data-variante={variante}
      className={cn(clasesBoton(variante, tamano, anchoCompleto), className)}
      {...rest}
    >
      {icono}
      {cargando ? textoCargando : children}
      {!cargando && iconoFinal}
    </button>
  );
}

/** Enlace con forma de botón (navegación interna con React Router). */
export function BotonEnlace({
  variante = "principal",
  tamano = "normal",
  anchoCompleto = false,
  icono,
  iconoFinal,
  className,
  children,
  ...rest
}: LinkProps & { variante?: VarianteBoton; tamano?: TamanoBoton; anchoCompleto?: boolean; icono?: ReactNode; iconoFinal?: ReactNode }) {
  return (
    <Link data-variante={variante} className={cn(clasesBoton(variante, tamano, anchoCompleto), className)} {...rest}>
      {icono}
      {children}
      {iconoFinal}
    </Link>
  );
}
