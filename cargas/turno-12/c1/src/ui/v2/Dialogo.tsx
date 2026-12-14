/**
 * BOTTOMSHEET / DIALOG de la V2 (HANDOFF §5 y §7; maquetas AvisoMovilV4 y AvisoV4).
 * Un solo componente con <dialog> nativo y showModal():
 *  - el resto de la página queda inerte (foco atrapado) y el foco vuelve al
 *    elemento que lo abrió al cerrar;
 *  - Esc cierra (evento "cancel"), igual que el botón "Cerrar" (44 px) y el clic en el fondo;
 *  - aria-modal y aria-labelledby con el título.
 * Variante "auto": hoja inferior en celular (< 768 px, sube en 500 ms) y diálogo
 * centrado desde 768 px (máx. 600 px, radio 36). "hoja" y "dialogo" la fijan.
 * Con `calida`, la cabecera lleva el degradado durazno-50 → durazno-100 del Aviso.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import Icono from "./Icono";
import { X } from "./iconos/phosphor";
import { cn } from "./cn";

export interface DialogoProps {
  abierto: boolean;
  onCerrar: () => void;
  titulo: ReactNode;
  /** Texto pequeño sobre el título (p. ej. "Antes de empezar"). */
  antetitulo?: ReactNode;
  /** Mosaico con ícono a la izquierda del antetítulo. */
  icono?: ReactNode;
  variante?: "auto" | "hoja" | "dialogo";
  calida?: boolean;
  children?: ReactNode;
  pie?: ReactNode;
  etiquetaCerrar?: string;
}

const POSICION = {
  hoja: "mt-auto mb-0 w-full max-w-none rounded-t-[30px] rounded-b-none animate-hoja",
  dialogo: "m-auto w-[calc(100%-64px)] max-w-[600px] rounded-[36px] animate-aparecer",
  auto: "mt-auto mb-0 w-full max-w-none rounded-t-[30px] rounded-b-none animate-hoja md:m-auto md:w-[calc(100%-64px)] md:max-w-[600px] md:rounded-[36px] md:animate-aparecer",
} as const;

export default function Dialogo({ abierto, onCerrar, titulo, antetitulo, icono, variante = "auto", calida = false, children, pie, etiquetaCerrar = "Cerrar" }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
      // S5 · D2: el autoFocus de React corre ANTES de showModal() y el diálogo nativo
      // enfoca entonces el primer control (Cerrar). Quien deba recibir el foco lleva data-autofoco.
      d.querySelector<HTMLElement>("[data-autofoco]")?.focus();
    } else if (!abierto && d.open) d.close();
  }, [abierto]);

  const hoja = variante !== "dialogo";
  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={tituloId}
      data-variante={variante}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={cn(
        "max-h-[92dvh] overflow-hidden overflow-y-auto border-0 bg-blanco p-0 text-tinta shadow-sombra-2 backdrop:bg-tinta/50 backdrop:backdrop-blur-[6px]",
        "noche:bg-noche-1 noche:text-noche-texto",
        POSICION[variante],
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-3 px-5 pt-3 pb-5 md:px-9 md:pt-8 md:pb-6",
          calida && "bg-linear-160 from-durazno-50 to-durazno-100 text-tinta",
          variante === "dialogo" && "px-9 pt-8 pb-6",
        )}
      >
        {hoja && <span aria-hidden="true" className={cn("h-[5px] w-10 self-center rounded-[3px] bg-tinta/20", variante === "auto" && "md:hidden")} />}
        <div className="flex items-start justify-between gap-3">
          <span className="flex flex-col gap-2.5">
            {icono && <span className="flex size-12 flex-none items-center justify-center rounded-2xl bg-blanco md:size-14 md:rounded-[18px]">{icono}</span>}
            {antetitulo && <span className="text-[13px] font-semibold text-durazno-100-texto md:text-sm">{antetitulo}</span>}
            <h2 id={tituloId} className="m-0 text-[32px] leading-none font-bold tracking-[-1.2px] md:text-[42px] md:tracking-[-1.6px]">
              {titulo}
            </h2>
          </span>
          <button
            type="button"
            onClick={onCerrar}
            aria-label={etiquetaCerrar}
            className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-blanco/70 text-tinta noche:bg-noche-2 noche:text-noche-texto"
          >
            <Icono nombre={X} tamano={20} />
          </button>
        </div>
      </div>
      {children && <div className="px-5 md:px-9">{children}</div>}
      {pie && <div className="flex flex-col gap-2.5 px-5 pt-4 pb-6 md:px-9 md:pb-8">{pie}</div>}
    </dialog>
  );
}
