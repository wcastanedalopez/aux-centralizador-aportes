/**
 * LISTA DE OPCIONES de la V2 (HANDOFF §4; maquetas TestMovilV4/TestV4 y PostulacionMovilV4).
 * - Radios nativos (flechas del teclado, lector de pantalla) dentro de un fieldset con legend.
 * - Cada opción: tarjeta de 64 px de alto mínimo, radio 18 px.
 * - Seleccionada: fondo laguna-700, texto blanco y marcador durazno.
 * - Marcador "numero" (test: 1–4) o "punto" (postulación, motivos).
 * - Tema noche (Publicar): fondo noche-2 y, al seleccionar, noche-texto.
 * Los atajos 1–4 y Enter del test son de D3 (solo dentro del test, desde 1024 px).
 */
import { useId, type ReactNode } from "react";
import { cn } from "./cn";

export interface OpcionChoice {
  valor: string;
  etiqueta: ReactNode;
  detalle?: ReactNode;
}

export interface ChoiceListProps {
  legenda: string;
  /** La legend existe para el lector de pantalla pero no se ve (como en TestMovilV4). */
  legendaOculta?: boolean;
  opciones: readonly OpcionChoice[];
  valor: string | null;
  onCambiar: (valor: string) => void;
  marcador?: "numero" | "punto";
  nombre?: string;
  className?: string;
}

export default function ChoiceList({ legenda, legendaOculta = false, opciones, valor, onCambiar, marcador = "numero", nombre, className }: ChoiceListProps) {
  const auto = useId();
  const name = nombre ?? `opciones-${auto}`;
  return (
    <fieldset className={cn("m-0 flex flex-col gap-2.5 border-0 p-0", className)}>
      <legend className={legendaOculta ? "sr-only" : "mb-2.5 p-0 text-[15px] font-semibold"}>{legenda}</legend>
      {opciones.map((o, i) => {
        const activa = valor === o.valor;
        return (
          <label
            key={o.valor}
            data-activa={activa ? "si" : "no"}
            className={cn(
              "flex min-h-16 cursor-pointer items-center gap-3.5 rounded-[18px] px-4 py-3.5 text-left text-[15px] font-medium leading-[1.45] transition-[background-color,box-shadow] duration-180 ease-toque",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-laguna-700 noche:has-[:focus-visible]:outline-laguna-clara",
              activa
                ? "bg-laguna-700 text-blanco shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--color-laguna-700)_70%,transparent)] noche:bg-noche-texto noche:text-noche noche:shadow-none"
                : "bg-blanco text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] noche:bg-noche-2 noche:text-noche-texto noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
            )}
          >
            <input type="radio" name={name} value={o.valor} checked={activa} onChange={() => onCambiar(o.valor)} className="sr-only" />
            {marcador === "numero" ? (
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-[30px] flex-none items-center justify-center rounded-[10px] font-display text-[13px] font-bold",
                  activa ? "bg-durazno-500 text-tinta" : "bg-superficie text-texto-2 noche:bg-noche-1 noche:text-noche-texto-2",
                )}
              >
                {i + 1}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  "size-6 flex-none rounded-full",
                  activa ? "border-[7px] border-durazno-500 bg-blanco" : "border-2 border-texto-3 noche:border-noche-control",
                )}
              />
            )}
            <span className="flex flex-1 flex-col gap-0.5">
              <span>{o.etiqueta}</span>
              {o.detalle && <span className="text-sm opacity-80">{o.detalle}</span>}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
