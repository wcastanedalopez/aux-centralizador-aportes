/**
 * CAMINO A CASA · indicador de lectura (HANDOFF §7; maquetas InicioV4, FichaV4, InicioMovilV4).
 * - Riel (≥ 1280 px): cápsula de vidrio de 60 × 400 px fija a 24 px del borde derecho,
 *   sendero punteado, 13 huellas que aparecen detrás del perrito, puntos de sección
 *   (nav "Secciones de esta página") y chip con mensajes solo mientras hay movimiento.
 * - Franja (< 1280 px): 36 px bajo el encabezado, con huellas, el perrito y la casa en pequeño.
 * - Llegada (≥ 99,5 %): el perrito salta una vez, la puerta brilla y aparece un corazón.
 * - Solo en páginas de más de dos pantallas de alto; nunca en el test ni en formularios.
 * - role="progressbar" con aria-valuenow y aria-valuetext; mascota, huellas y casa aria-hidden.
 * Lógica pura en ./camino-logica.ts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  debeMostrarse,
  fraccionSeccion,
  huellasFranja,
  huellasRiel,
  LLEGADA,
  progresoLectura,
  seccionesPasadas,
  textoAccesible,
  textoChip,
  topPerrito,
  topSeccion,
  separarTops,
} from "./camino-logica";
import { CasaFamilia, CorazonLlegada, FichaPerrito, Huella, type EstadoPerrito } from "./marca/Marca";
import { cn } from "./cn";

export interface SeccionCamino {
  /** id del elemento de la página al que lleva el punto. */
  id: string;
  etiqueta: string;
}

export interface CaminoACasaProps {
  secciones: readonly SeccionCamino[];
  /** Minutos de lectura de toda la página (para "Faltan N min"). */
  minutos?: number;
  /** Solo para la galería: muestra el indicador aunque la página sea corta. */
  siempreVisible?: boolean;
}

const QUIETO_MS = 900;

function movimientoReducido(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export default function CaminoACasa({ secciones, minutos = 3, siempreVisible = false }: CaminoACasaProps) {
  const [p, setP] = useState(0);
  const [fracciones, setFracciones] = useState<Array<number | null>>([]);
  const [visible, setVisible] = useState(siempreVisible);
  const [moviendo, setMoviendo] = useState(false);
  const [animo, setAnimo] = useState(false);
  const [enfocada, setEnfocada] = useState(-1);
  const pasadasAntes = useRef<number | null>(null);
  const tMovimiento = useRef<number | undefined>(undefined);
  const tAnimo = useRef<number | undefined>(undefined);

  const medir = useCallback(
    (hayMovimiento: boolean) => {
      const doc = document.documentElement;
      const alto = doc.scrollHeight;
      const ventana = window.innerHeight;
      setVisible(siempreVisible || debeMostrarse(alto, ventana));
      const max = alto - ventana;
      const nuevoP = progresoLectura(window.scrollY, alto, ventana);
      const fr = secciones.map(({ id }) => {
        const el = document.getElementById(id);
        if (!el || max < 80) return null;
        return Math.min(1, Math.max(0, (el.getBoundingClientRect().top + window.scrollY - 100) / max));
      });
      setP(nuevoP);
      setFracciones(fr);
      const pasadas = seccionesPasadas(
        nuevoP,
        fr.map((f, i) => fraccionSeccion(f, (i + 1) / (secciones.length + 1))),
      );
      if (hayMovimiento && pasadasAntes.current != null && pasadas > pasadasAntes.current) {
        setAnimo(true);
        window.clearTimeout(tAnimo.current);
        tAnimo.current = window.setTimeout(() => setAnimo(false), QUIETO_MS);
      }
      pasadasAntes.current = pasadas;
      if (hayMovimiento) {
        setMoviendo(true);
        window.clearTimeout(tMovimiento.current);
        tMovimiento.current = window.setTimeout(() => setMoviendo(false), QUIETO_MS);
      }
    },
    [secciones, siempreVisible],
  );

  useEffect(() => {
    let cuadro = 0;
    const alMover = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => medir(true));
    };
    cuadro = requestAnimationFrame(() => medir(false));
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("resize", alMover);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alMover);
      window.removeEventListener("resize", alMover);
      window.clearTimeout(tMovimiento.current);
      window.clearTimeout(tAnimo.current);
    };
  }, [medir]);

  if (!visible) return null;

  const llego = p >= LLEGADA;
  const pct = Math.round(p * 100);
  const valorTexto = textoAccesible(p, minutos);
  const puntos = secciones.map((s, i) => {
    const f = fraccionSeccion(fracciones[i], (i + 1) / (secciones.length + 1));
    return { ...s, f, top: topSeccion(f), pasada: p >= f };
  });
  // Cada botón de sección con su propia área táctil de 24 px (axe target-size).
  const separados = separarTops(puntos.map((s) => s.top));
  puntos.forEach((s, i) => {
    s.top = separados[i] ?? s.top;
  });
  const foco = enfocada >= 0 ? puntos[enfocada] : undefined;
  const estado: EstadoPerrito = llego ? "salto" : animo ? "animo" : moviendo ? "movimiento" : foco ? "curioso" : "quieto";
  const mostrarChip = Boolean(foco) || moviendo || animo || llego;
  const chipTop = (foco ? foco.top : topPerrito(p) + 20) - 18;

  const ir = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: movimientoReducido() ? "auto" : "smooth" });
  };

  return (
    <>
      {/* Franja (< 1280 px) */}
      <div
        role="progressbar"
        aria-label="Avance de lectura"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={valorTexto}
        data-camino="franja"
        className="sticky top-[60px] z-[9] h-9 border-b border-linea bg-vidrio backdrop-blur-[20px] backdrop-saturate-[1.7] lg:top-[72px] xl:hidden"
      >
        <span aria-hidden="true" className="absolute top-[17px] right-[68px] left-[22px] border-t-2 border-dotted border-sendero" />
        {huellasFranja(p).map((on, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={cn("pw absolute", on ? "pw-on" : "pw-off")}
            style={{ left: `calc(22px + (100% - 100px) * ${((i + 0.5) / 12).toFixed(3)})`, top: i % 2 ? 9 : 15 }}
          >
            <Huella tamano={10} rotacion={90} />
          </span>
        ))}
        <span aria-hidden="true" className="absolute top-[3px] right-3.5">
          <CasaFamilia tamano={30} brilla={llego} />
        </span>
        <span aria-hidden="true" className="st-dog absolute top-[3px]" style={{ left: `calc(22px + (100% - 100px) * ${p.toFixed(3)})` }}>
          <FichaPerrito tamano={30} estado={estado} trota={moviendo && !llego} />
        </span>
      </div>

      {/* Riel (≥ 1280 px) */}
      <div data-camino="riel" className="fixed top-1/2 right-6 z-[15] -mt-[200px] hidden h-[400px] w-[60px] xl:block">
        <div aria-hidden="true" className="absolute inset-0 rounded-[30px] bg-vidrio shadow-sombra-2 ring-1 ring-tinta/6 backdrop-blur-[20px] backdrop-saturate-[1.6]" />
        <div
          role="progressbar"
          aria-label="Avance de lectura"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={valorTexto}
          className="pointer-events-none absolute inset-0 z-[2]"
        >
          <span aria-hidden="true" className="absolute top-[30px] left-[29px] h-[290px] border-l-2 border-dotted border-sendero" />
          {huellasRiel(p).map((h, i) => (
            <span key={i} aria-hidden="true" className={cn("pw absolute", h.encendida ? "pw-on" : "pw-off")} style={{ left: h.izquierda ? 17 : 31, top: h.top }}>
              <Huella tamano={13} rotacion={h.rotacion} />
            </span>
          ))}
          <span aria-hidden="true" className="absolute top-[334px] left-2 flex size-11 items-center justify-center">
            <CasaFamilia tamano={42} brilla={llego} />
          </span>
          <span aria-hidden="true" className="st-dog absolute left-2.5 size-10" style={{ top: topPerrito(p) }}>
            <FichaPerrito tamano={40} estado={estado} trota={moviendo && !llego} />
          </span>
          {llego && <CorazonLlegada className="absolute" style={{ left: 38, top: 284 }} />}
        </div>
        <nav aria-label="Secciones de esta página" className="pointer-events-none absolute inset-0 z-[1]">
          {puntos.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Ir a: ${s.etiqueta}`}
              onClick={() => ir(s.id)}
              onMouseEnter={() => setEnfocada(i)}
              onMouseLeave={() => setEnfocada(-1)}
              onFocus={() => setEnfocada(i)}
              onBlur={() => setEnfocada(-1)}
              className="pointer-events-auto absolute -left-px flex size-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0"
              style={{ top: s.top - 12 }}
            >
              <span className={cn("size-2 rounded-full", s.pasada ? "bg-laguna-700" : "bg-blanco shadow-[inset_0_0_0_1.5px_var(--color-texto-3)]")} />
            </button>
          ))}
        </nav>
        <span
          aria-hidden="true"
          data-chip={mostrarChip ? "visible" : "oculto"}
          className="st-fade absolute right-[72px] flex h-9 items-center gap-2 rounded-xl bg-tinta px-3.5 text-sm font-semibold whitespace-nowrap text-blanco"
          style={{ top: chipTop, opacity: mostrarChip ? 1 : 0, transform: `translateX(${mostrarChip ? 0 : 6}px)` }}
        >
          {textoChip({ p, minutosTotales: minutos, seccionEnfocada: foco?.etiqueta, pasoSeccion: animo })}
        </span>
      </div>
    </>
  );
}
