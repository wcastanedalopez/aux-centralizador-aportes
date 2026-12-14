/**
 * NAVEGACIÓN de la V2 (HANDOFF §4, §7 y §11): BottomNav y TopBar.
 * - BottomNav (< 1024 px): público (4 ítems, vidrio claro; maqueta InicioMovilV4) o
 *   equipo (5 ítems con "Publicar" al centro en durazno; maqueta FundacionMovilV4).
 * - TopBar: desde 1024 px reemplaza al menú inferior (maqueta InicioV4); en celular
 *   es la barra de 60 px con el logo y las acciones compactas (InicioMovilV4).
 * Los ítems los decide quien usa el componente: la zona pública no enlaza
 * herramientas internas (HANDOFF §11). `candado` = se abre al terminar el test.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import Icono from "./Icono";
import type { IconoSvg } from "./iconos/tipos";
import { LockSimple } from "./iconos/phosphor";
import { Logo } from "./marca/Marca";
import { cn } from "./cn";

export interface EnlaceNav {
  a: string;
  etiqueta: string;
  icono: IconoSvg;
  actual?: boolean;
  /** Bloqueado hasta terminar el test (catálogo): candado y nombre accesible que lo explica. */
  candado?: boolean;
  /** Nombre accesible si difiere de la etiqueta (p. ej. "Catálogo: se abre al terminar el test"). */
  ariaLabel?: string;
  /** Contador durazno (solicitudes nuevas en el menú del equipo). */
  contador?: number;
  /** Botón central durazno del menú del equipo ("Publicar"). */
  destacado?: boolean;
}

function nombreAccesible(e: EnlaceNav): string | undefined {
  if (e.ariaLabel) return e.ariaLabel;
  if (e.candado) return `${e.etiqueta}: se abre al terminar el test`;
  return undefined;
}

export function BottomNav({ enlaces, variante = "publico", etiqueta = "Principal", className }: { enlaces: readonly EnlaceNav[]; variante?: "publico" | "equipo"; etiqueta?: string; className?: string }) {
  const equipo = variante === "equipo";
  return (
    <nav
      aria-label={etiqueta}
      data-variante={variante}
      className={cn(
        "sticky bottom-0 z-10 grid backdrop-blur-[20px] lg:hidden",
        equipo ? "border-t border-noche-linea bg-noche/92 px-1.5 pt-2 pb-[18px]" : "border-t border-linea bg-vidrio px-2 pt-1.5 pb-[18px] backdrop-saturate-[1.7]",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${enlaces.length}, minmax(0, 1fr))` }}
    >
      {enlaces.map((e) =>
        e.destacado ? (
          <Link
            key={e.a}
            to={e.a}
            aria-label={nombreAccesible(e)}
            aria-current={e.actual ? "page" : undefined}
            className="flex min-h-14 flex-col items-center gap-[3px] text-[11px] font-semibold text-noche-texto no-underline"
          >
            <span className="flex h-10 w-12 items-center justify-center rounded-[14px] bg-durazno-500 text-tinta">
              <Icono nombre={e.icono} tamano={22} />
            </span>
            {e.etiqueta}
          </Link>
        ) : (
          <Link
            key={e.a}
            to={e.a}
            aria-label={nombreAccesible(e)}
            aria-current={e.actual ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-[3px] no-underline",
              equipo ? "justify-end gap-[5px] text-[11px] font-semibold" : "text-xs",
              e.actual
                ? equipo
                  ? "text-noche-texto"
                  : "font-semibold text-tinta"
                : equipo
                  ? "text-noche-texto-3"
                  : "font-medium text-texto-3",
            )}
          >
            <span className="relative flex">
              <Icono nombre={e.icono} tamano={24} duo={e.actual} />
              {e.candado && (
                <span className="absolute -top-1 -right-1.5 flex size-4 items-center justify-center rounded-full bg-blanco text-texto-3">
                  <Icono nombre={LockSimple} tamano={10} />
                </span>
              )}
              {e.contador ? (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-durazno-500 px-1 text-[10px] font-bold text-tinta">
                  {e.contador}
                </span>
              ) : null}
            </span>
            {e.etiqueta}
          </Link>
        ),
      )}
    </nav>
  );
}

export interface TopBarProps {
  enlaces: readonly EnlaceNav[];
  /** Acciones de escritorio (ciudad, Ingresar, "Hacer el test"). */
  acciones?: ReactNode;
  /** Acciones compactas del celular (ciudad, Ingresar). */
  accionesMovil?: ReactNode;
  inicio?: string;
  className?: string;
}

export function TopBar({ enlaces, acciones, accionesMovil, inicio = "/", className }: TopBarProps) {
  return (
    <header className={cn("sticky top-0 z-20 border-b border-linea/90 bg-vidrio backdrop-blur-[20px] backdrop-saturate-[1.7]", className)}>
      {/* Celular y tableta (< 1024 px): barra de 60 px */}
      <div className="flex h-[60px] items-center gap-2.5 px-5 lg:hidden">
        <Link to={inicio} aria-label="Aleya, inicio" className="flex flex-1 items-center gap-2 text-tinta no-underline">
          <Logo tamano={30} />
          <b className="font-display text-xl font-bold tracking-[-0.5px]">aleya</b>
        </Link>
        {accionesMovil}
      </div>
      {/* Escritorio (≥ 1024 px): máximo 1240 px, 48 px de margen, 72 px de alto */}
      <div className="mx-auto hidden min-h-[72px] max-w-[1240px] items-center gap-6 px-12 lg:flex">
        <Link to={inicio} aria-label="Aleya, inicio" className="flex items-center gap-2.5 text-tinta no-underline">
          <Logo tamano={32} />
          <b className="font-display text-[22px] font-bold tracking-[-0.6px]">aleya</b>
        </Link>
        <nav aria-label="Principal" className="flex flex-1 justify-center gap-0.5">
          {enlaces.map((e) => (
            <Link
              key={e.a}
              to={e.a}
              aria-label={nombreAccesible(e)}
              aria-current={e.actual ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-1.5 px-3.5 text-[15px] no-underline transition-colors duration-150 hover:text-tinta",
                e.actual ? "font-semibold text-tinta" : "font-medium text-texto-2",
              )}
            >
              {e.candado && (
                <span className="text-texto-3">
                  <Icono nombre={LockSimple} tamano={14} />
                </span>
              )}
              {e.etiqueta}
              {e.actual && <span aria-hidden="true" className="absolute bottom-1 left-1/2 -ml-0.5 size-1 rounded-sm bg-laguna-700" />}
            </Link>
          ))}
        </nav>
        {acciones}
      </div>
    </header>
  );
}
