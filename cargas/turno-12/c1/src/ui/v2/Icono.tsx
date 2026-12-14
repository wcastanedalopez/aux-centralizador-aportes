/**
 * ÍCONO de la V2 (ADR de íconos v4, alternativa (a) · D-020, D-036).
 * Envuelve las rutas de Phosphor generadas en ./iconos/phosphor.ts:
 *   <Icono nombre={HouseLine} />                        → regular, currentColor
 *   <Icono nombre={HouseLine} duo acento="laguna-100" /> → duotone: la capa de
 *     acento (la ruta con opacity="0.2" en Phosphor) se pinta con el token, opacidad 1.
 * Siempre aria-hidden: si es el único contenido de un botón, el BOTÓN lleva aria-label.
 */
import type { CSSProperties } from "react";
import type { IconoSvg } from "./iconos/tipos";

/** Tokens permitidos como acento de la capa duotono (HANDOFF §3). */
export type AcentoIcono = "laguna-100" | "durazno-100" | "salvia-100" | "ambar-capa" | "violeta-50" | "noche-capa" | "blanco";

export interface IconoProps {
  nombre: IconoSvg;
  /** Peso duotone (conceptos). Sin `duo`: regular (controles). */
  duo?: boolean;
  /** Token de la capa secundaria. Por defecto laguna-100 (o noche-capa dentro del tema noche). */
  acento?: AcentoIcono;
  /** 14–16 px en chips · 18–22 en filas y botones · 24–28 en mosaicos (HANDOFF §3). */
  tamano?: number;
  className?: string;
}

export default function Icono({ nombre, duo = false, acento, tamano = 20, className }: IconoProps) {
  const capas = duo && nombre.d ? nombre.d : null;
  const regular = nombre.r ?? nombre.d?.t ?? [];
  // Sin `acento`, el del tema (v2.css): laguna-100 en el día, noche-capa en la noche.
  const style = capas ? ({ "--icono-acento": acento ? `var(--color-${acento})` : "var(--icono-acento-tema)" } as CSSProperties) : undefined;
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "shrink-0"}
      style={style}
      data-icono={nombre.n}
      data-peso={capas ? "duotone" : "regular"}
    >
      {capas ? (
        <>
          {capas.a.map((d) => (
            <path key={`a${d.length}${d.slice(0, 12)}`} d={d} fill="var(--icono-acento, currentColor)" data-capa="acento" />
          ))}
          {capas.t.map((d) => (
            <path key={`t${d.length}${d.slice(0, 12)}`} d={d} />
          ))}
        </>
      ) : (
        regular.map((d) => <path key={`${d.length}${d.slice(0, 12)}`} d={d} />)
      )}
    </svg>
  );
}
