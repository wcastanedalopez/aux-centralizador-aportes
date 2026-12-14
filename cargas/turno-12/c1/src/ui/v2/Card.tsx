/**
 * TARJETA de la V2 (HANDOFF §4; maquetas CatalogoV4, FundacionV4).
 * - Radio 22–28 px (por defecto 28, como la tarjeta del catálogo) y borde 1 px `linea`.
 * - `interactiva`: en escritorio sube 4 px y la sombra crece (250 ms, HANDOFF §5).
 * - `destacada`: bloque destacado, radio 36 px.
 * - Tema noche: noche-1 con borde noche-linea por dentro.
 */
import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  como?: "div" | "article" | "section" | "li";
  interactiva?: boolean;
  destacada?: boolean;
  /** Radio en px dentro del rango del HANDOFF (22–28; 32–36 destacada). */
  radio?: 22 | 24 | 28 | 32 | 36;
}

export default function Card({ como: Tag = "div", interactiva = false, destacada = false, radio, className, children, ...rest }: CardProps) {
  const r = radio ?? (destacada ? 36 : 28);
  return (
    <Tag
      data-interactiva={interactiva ? "si" : undefined}
      className={cn(
        "border border-linea bg-blanco text-tinta noche:border-noche-linea noche:bg-noche-1 noche:text-noche-texto",
        interactiva &&
          "transition-[transform,box-shadow,border-color] duration-250 ease-toque hover:-translate-y-1 hover:border-transparent hover:shadow-sombra-2 noche:hover:border-noche-seleccion-borde noche:hover:shadow-none",
        className,
      )}
      style={{ borderRadius: r }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
