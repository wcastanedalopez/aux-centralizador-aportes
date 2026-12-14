/**
 * HISTORIAS DE HOGAR (HANDOFF §7 y §8; maquetas InicioV4 e InicioMovilV4 · D-030).
 * Carrusel tipo "stories": un segmento por historia que se llena en 6 s y avanza con
 * `animationend`; pausa al pasar el mouse y con el botón Pausar/Reproducir; zonas de
 * toque del 30 % (35 % en celular) a cada lado para ir atrás o adelante.
 *
 * EL CONTENIDO SALE DE src/data/historias.ts, nunca del componente. Solo se muestran
 * historias con autorización escrita (`autorizada` y `autorizadaEl`). Imágenes con srcset/sizes,
 * perezosas salvo la primera; no entran al precache del Service Worker (D-063). Sin historias autorizadas, la
 * sección NO se muestra (devuelve null) y nada dice "Historia real" (precisión n).
 *
 * Modo `ejemplos` (solo galería /__v2): ilustración propia y etiqueta "Ejemplo";
 * jamás "Historia real" ni "compartida por su familia".
 *
 * Movimiento reducido: arranca en pausa y sin Ken Burns (v2.css apaga las animaciones).
 */
import { useState, type ReactNode } from "react";
import { HISTORIAS, type Historia } from "@/data/historias";
import { anteriorIndice, ETIQUETA_EJEMPLO, ETIQUETA_REAL, historiasAutorizadas, siguienteIndice } from "./logica";
import Icono from "./Icono";
import { Image as IconoImagen, Pause, Play, SealCheck } from "./iconos/phosphor";
import { Logo } from "./marca/Marca";
import { cn } from "./cn";

/** Historia de muestra para la galería: ilustración propia, nunca una foto real. */
export interface HistoriaEjemplo {
  ilustracion: ReactNode;
  /** Descripción para lectores de pantalla de la ilustración. */
  alt: string;
  titulo: string;
  subtitulo: string;
}

interface Diapositiva {
  clave: string;
  titulo: string;
  subtitulo: string;
  medio: ReactNode;
}

/** Ancho que ocupa el carrusel: ≈ la mitad del contenedor en escritorio y todo el ancho en celular. */
const SIZES_HISTORIA = "(min-width: 1024px) 560px, 100vw";

function prefiereMenosMovimiento(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function HistoriasDeHogar({
  historias = HISTORIAS,
  ejemplos,
  etiqueta = "Historias de hogar",
  className,
}: {
  historias?: readonly Historia[];
  /** Solo para la galería de desarrollo: muestra la etiqueta "Ejemplo". */
  ejemplos?: readonly HistoriaEjemplo[];
  etiqueta?: string;
  className?: string;
}) {
  const esEjemplo = ejemplos !== undefined;
  const diapositivas: Diapositiva[] = esEjemplo
    ? ejemplos.map((e, i) => ({
        clave: `ejemplo-${i}`,
        titulo: e.titulo,
        subtitulo: e.subtitulo,
        medio: (
          <div role="img" aria-label={e.alt} className="flex h-full w-full items-center justify-center bg-linear-160 from-durazno-50 to-laguna-100">
            {e.ilustracion}
          </div>
        ),
      }))
    : historiasAutorizadas(historias).map((h, i) => ({
        clave: h.foto,
        titulo: h.titulo,
        subtitulo: h.subtitulo,
        // La primera historia carga de inmediato (es lo primero que se ve); las demás, perezosas.
        medio: (
          <img
            src={h.foto}
            srcSet={h.srcset}
            sizes={h.srcset ? SIZES_HISTORIA : undefined}
            alt={h.alt}
            loading={i === 0 ? "eager" : "lazy"}
            decoding="async"
            className="block h-full w-full object-cover"
            style={{ objectPosition: h.encuadre }}
          />
        ),
      }));

  const total = diapositivas.length;
  const [elegida, setActual] = useState(0);
  const [pausado, setPausado] = useState(prefiereMenosMovimiento);
  const [encima, setEncima] = useState(false);
  // Reinicia la animación del segmento al volver a la misma historia.
  const [vuelta, setVuelta] = useState(0);

  if (total === 0) return null;
  // Si la lista se acorta, vuelve a la primera sin efectos.
  const actual = elegida < total ? elegida : 0;

  const ir = (i: number) => {
    setActual(i);
    setVuelta((v) => v + 1);
  };
  const detenido = pausado || encima;
  const textoEtiqueta = esEjemplo ? ETIQUETA_EJEMPLO : ETIQUETA_REAL;

  return (
    <div
      role="region"
      aria-roledescription="carrusel"
      aria-label={etiqueta}
      data-pausado={detenido ? "si" : "no"}
      data-ejemplo={esEjemplo ? "si" : undefined}
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      className={cn("relative h-[460px] overflow-hidden rounded-[30px] bg-sendero shadow-sombra-2 md:h-[600px] md:rounded-[36px]", className)}
    >
      {diapositivas.map((d, i) => (
        <div
          key={d.clave}
          aria-hidden={i === actual ? undefined : true}
          data-historia={i === actual ? "actual" : "oculta"}
          className={cn("absolute inset-0 transition-opacity duration-700", i === actual ? "opacity-100" : "opacity-0")}
        >
          <div key={i === actual ? `kb-${vuelta}` : "quieta"} className={cn("h-full w-full", i === actual && !detenido && "animate-acercar")}>
            {d.medio}
          </div>
        </div>
      ))}

      {/* Velo para que el texto blanco se lea sobre cualquier foto. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[26%] bg-linear-to-b from-noche/45 to-noche/0" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-linear-to-t from-noche/80 to-noche/0" />

      {/* Zonas de toque (antes de los controles para que estos queden encima). */}
      <button
        type="button"
        aria-label="Historia anterior"
        onClick={() => ir(anteriorIndice(actual, total))}
        className="absolute bottom-[110px] left-0 top-20 w-[35%] cursor-w-resize md:bottom-[140px] md:top-[90px] md:w-[30%]"
      />
      <button
        type="button"
        aria-label="Historia siguiente"
        onClick={() => ir(siguienteIndice(actual, total))}
        className="absolute bottom-[110px] right-0 top-20 w-[35%] cursor-e-resize md:bottom-[140px] md:top-[90px] md:w-[30%]"
      />

      <div className="absolute inset-x-5 top-5 flex gap-1.5 md:inset-x-6">
        {diapositivas.map((d, i) => (
          <button
            key={d.clave}
            type="button"
            aria-label={`Historia ${i + 1} de ${total}`}
            aria-current={i === actual ? "true" : undefined}
            onClick={() => ir(i)}
            className="relative h-[3px] flex-1 cursor-pointer overflow-hidden rounded-xs bg-blanco/35 before:absolute before:-inset-y-5 before:inset-x-0"
          >
            <i
              key={i === actual ? `seg-${vuelta}` : `seg-${i}`}
              data-segmento={i < actual ? "lleno" : i === actual ? "avanza" : "vacio"}
              onAnimationEnd={i === actual ? () => ir(siguienteIndice(actual, total)) : undefined}
              className={cn("absolute inset-y-0 left-0 rounded-xs bg-blanco", i < actual ? "w-full" : i === actual ? "w-0 animate-segmento" : "w-0")}
              style={i === actual ? { animationPlayState: detenido ? "paused" : "running" } : undefined}
            />
          </button>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-5 top-9 flex items-center justify-between md:inset-x-6">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-blanco">
          <Logo tamano={22} />
          {etiqueta}
        </span>
        <button
          type="button"
          aria-label={pausado ? "Reproducir historias" : "Pausar historias"}
          onClick={() => setPausado((p) => !p)}
          className="pointer-events-auto flex size-10 items-center justify-center rounded-[20px] bg-blanco/22 text-blanco backdrop-blur-[10px]"
        >
          <Icono nombre={pausado ? Play : Pause} tamano={16} />
        </button>
      </div>

      {diapositivas.map((d, i) => (
        <div
          key={d.clave}
          aria-hidden={i === actual ? undefined : true}
          aria-live={detenido ? "polite" : "off"}
          className={cn(
            "pointer-events-none absolute inset-x-5 bottom-5 transition-opacity duration-700 md:inset-x-7 md:bottom-7",
            i === actual ? "opacity-100" : "opacity-0",
          )}
        >
          <span data-etiqueta-historia className="inline-flex items-center gap-1.5 rounded-full bg-blanco/18 px-2.5 py-[5px] text-xs font-semibold tracking-[0.2px] text-blanco backdrop-blur-[10px]">
            <Icono nombre={esEjemplo ? IconoImagen : SealCheck} tamano={14} />
            {textoEtiqueta}
          </span>
          <b className="mt-2.5 block font-display text-[22px] leading-[1.1] font-bold tracking-[-0.6px] text-blanco md:text-[26px]">{d.titulo}</b>
          <span className="mt-1 block text-sm text-blanco/86 md:text-[15px]">{d.subtitulo}</span>
        </div>
      ))}
    </div>
  );
}
