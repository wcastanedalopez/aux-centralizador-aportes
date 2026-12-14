/**
 * BARRAS DE LAS 5 DIMENSIONES de la V2 (S6 · D3): mismos datos que DimensionBars de la V1
 * (vector del perfil + textos de psychometric-test.json), con los tokens de la V2:
 * siempre laguna, sin la paleta de Tailwind y sin rojo (D-021).
 */
import { DIMENSION_LABELS } from "@/lib/psychometrics";
import { DIMENSIONS, type Vector5D } from "@/lib/types";
import { textoNivelDimension } from "./test-logica";

export default function Barras5DV2({ vector }: { vector: Vector5D }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0" aria-label="Tu hogar en 5 dimensiones">
      {DIMENSIONS.map((d) => {
        const valor = vector[d];
        return (
          <li key={d} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-tinta">{DIMENSION_LABELS[d].label}</span>
              <span className="flex-none font-display font-bold text-tinta tabular-nums">{valor}/5</span>
            </div>
            <div role="presentation" className="h-2.5 overflow-hidden rounded-full bg-laguna-100">
              <div className="h-full rounded-full bg-laguna-700" style={{ width: `${(valor / 5) * 100}%` }} />
            </div>
            <span className="text-sm text-texto-2">{textoNivelDimension(d, valor)}</span>
          </li>
        );
      })}
    </ul>
  );
}
