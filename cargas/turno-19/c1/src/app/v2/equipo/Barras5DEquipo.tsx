/**
 * BARRAS 5D del detalle de una solicitud (zona del equipo, tema noche).
 * Mismos datos que DimensionBars de la V1: el vector del hogar (recalculado desde las respuestas) frente al
 * del animal, con las etiquetas de psychometric-test.json. Sin la paleta de Tailwind ni rojo (tokens V2).
 */
import { DIMENSION_LABELS } from "@/lib/psychometrics";
import { DIMENSIONS, type Vector5D } from "@/lib/types";

export default function Barras5DEquipo({ hogar, animal, nombreAnimal }: { hogar: Vector5D; animal: Vector5D; nombreAnimal: string }) {
  return (
    <ul aria-label={`Hogar frente a ${nombreAnimal} en 5 dimensiones`} className="m-0 flex list-none flex-col gap-3.5 rounded-[18px] bg-noche-2 p-4">
      {DIMENSIONS.map((d) => (
        <li key={d} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-semibold text-noche-texto">
              {d} · {DIMENSION_LABELS[d].label}
            </span>
            <span className="flex-none font-semibold text-noche-texto-2 tabular-nums">
              {nombreAnimal} {animal[d]} · Hogar {hogar[d]}
            </span>
          </div>
          <div role="presentation" className="h-2 overflow-hidden rounded-full bg-noche-control-apagado">
            <div className="h-full rounded-full bg-noche-texto-3" style={{ width: `${(animal[d] / 5) * 100}%` }} />
          </div>
          <div role="presentation" className="h-2.5 overflow-hidden rounded-full bg-noche-control-apagado">
            <div className="h-full rounded-full bg-laguna-clara" style={{ width: `${(hogar[d] / 5) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
