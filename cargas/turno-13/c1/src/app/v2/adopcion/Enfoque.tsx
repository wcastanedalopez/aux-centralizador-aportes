/**
 * PIEZAS DE LAS PANTALLAS ENFOCADAS (S6 · D3, D-054): barra superior y pie fijo
 * de acciones del test y la postulación (maquetas TestV4/TestMovilV4 y PostulacionV4/PostulacionMovilV4).
 * ZonaPublica quita el cromado público en estos pasos ("nunca en el test ni en formularios", HANDOFF §7).
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import Icono from "@/ui/v2/Icono";
import { ArrowLeft } from "@/ui/v2/iconos/phosphor";
import { Logo } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";

export const COLUMNA_ENFOCADA = "mx-auto w-full max-w-[1240px] px-5 lg:px-12";

/** Barra superior: logo, (progreso o pasos) y "Salir". */
export function BarraEnfocada({ children, salirA = "/", etiquetaSalir = "Salir" }: { children?: ReactNode; salirA?: string; etiquetaSalir?: string }) {
  return (
    <header className="border-b border-linea bg-papel">
      <div className={cn(COLUMNA_ENFOCADA, "flex min-h-[60px] items-center gap-3 lg:min-h-[76px] lg:gap-6")}>
        <Link to="/" aria-label="Aleya, ir al inicio" className="flex flex-none items-center gap-2 text-tinta no-underline">
          <Logo tamano={28} />
          <b className="hidden font-display text-[21px] font-bold tracking-[-0.5px] lg:inline">aleya</b>
        </Link>
        <div className="flex min-w-0 flex-1 items-center">{children}</div>
        <Link to={salirA} className="flex min-h-11 flex-none items-center gap-1.5 rounded-[14px] px-3 text-[15px] font-semibold text-tinta no-underline hover:bg-superficie">
          {etiquetaSalir}
        </Link>
      </div>
    </header>
  );
}

/** Pie fijo de acciones: "Atrás" a la izquierda, ayuda en el centro (escritorio) y acción principal a la derecha. */
export function PieFijo({ atras, centro, principal }: { atras?: ReactNode; centro?: ReactNode; principal: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-linea bg-vidrio backdrop-blur-[20px] backdrop-saturate-[1.7]">
      <div className={cn(COLUMNA_ENFOCADA, "flex items-center gap-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:gap-6 lg:py-4")}>
        {atras}
        <span className="hidden flex-1 text-sm text-texto-3 lg:block">{centro}</span>
        <span className="flex-1 lg:flex-none">{principal}</span>
      </div>
    </div>
  );
}

/** Botón "Atrás" de los pies fijos. */
export function IconoAtras() {
  return <Icono nombre={ArrowLeft} tamano={18} />;
}
