/**
 * PROGRESO DEL TEST (HANDOFF §7; maquetas TestMovilV4 y TestV4).
 * Pista de huellas que se encienden, el perrito avanzando hasta la casa (550 ms con
 * rebote) y el contador "N/7". Texto accesible: "Situación N de 7".
 * Estados del perrito (HANDOFF §6): curioso antes de elegir, feliz al elegir,
 * en movimiento al cambiar de paso. Desde 1024 px, la versión grande (40 px).
 */
import { FichaPerrito, CasaFamilia, Huella } from "./marca/Marca";
import { cn } from "./cn";
import { estadoPerritoTest } from "./logica";

export interface ProgresoTestProps {
  /** Situación en pantalla (1..total). */
  situacion: number;
  total?: number;
  /** El perrito trota (cambio de paso). */
  moviendo?: boolean;
  /** Ya hay una opción elegida en esta situación. */
  eligio?: boolean;
  className?: string;
}


export default function ProgresoTest({ situacion, total = 7, moviendo = false, eligio = false, className }: ProgresoTestProps) {
  const actual = Math.min(total, Math.max(1, Math.round(situacion)));
  const hechas = actual - 1;
  const fraccion = hechas / total;
  const estado = estadoPerritoTest(moviendo, eligio);
  const texto = `Situación ${actual} de ${total}`;
  return (
    <div className={cn("flex flex-1 items-center gap-2 lg:gap-4", className)}>
      <div
        role="progressbar"
        aria-label="Avance del test"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={hechas}
        aria-valuetext={texto}
        className="relative h-[34px] flex-1 [--ancho-fijo:70px] [--margen-huella:6px] lg:h-10 lg:[--ancho-fijo:92px] lg:[--margen-huella:8px]"
      >
        <span aria-hidden="true" className="absolute top-4 right-9 left-1 border-t-2 border-dashed border-sendero lg:top-[19px] lg:right-[46px]" />
        {Array.from({ length: total }, (_, i) => {
          const t = (i + 0.5) / total;
          return (
            <span
              key={i}
              aria-hidden="true"
              data-huella={i < hechas ? "encendida" : "apagada"}
              className={cn("pw absolute", i < hechas ? "pw-on" : "pw-off", i % 2 ? "top-2 lg:top-[9px]" : "top-[15px] lg:top-[17px]")}
              style={{ left: `calc((100% - var(--ancho-fijo)) * ${t.toFixed(3)} + var(--margen-huella))` }}
            >
              <Huella tamano={10} rotacion={90} className="lg:size-3" />
            </span>
          );
        })}
        <span aria-hidden="true" className="absolute top-0 right-0 lg:-top-px">
          <span className="lg:hidden">
            <CasaFamilia tamano={32} />
          </span>
          <span className="hidden lg:inline-flex">
            <CasaFamilia tamano={42} />
          </span>
        </span>
        <span
          aria-hidden="true"
          className="absolute top-px transition-[left] duration-550 ease-rebote lg:top-0"
          style={{ left: `calc((100% - var(--ancho-fijo)) * ${fraccion.toFixed(4)})` }}
        >
          <span className="lg:hidden">
            <FichaPerrito tamano={32} estado={estado} trota={moviendo} />
          </span>
          <span className="hidden lg:inline-flex">
            <FichaPerrito tamano={40} estado={estado} trota={moviendo} />
          </span>
        </span>
      </div>
      <span aria-hidden="true" className="flex-none font-display text-[15px] font-bold tabular-nums lg:text-base">
        {actual}/{total}
      </span>
    </div>
  );
}
