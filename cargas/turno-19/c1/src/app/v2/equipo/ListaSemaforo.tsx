/**
 * LISTA DEL SEMÁFORO (FundacionV4, "Por revisar"): una fila por solicitud, con las cifras reales de evaluate().
 * Cada fila es un botón (aria-pressed): elige la solicitud que se ve en el detalle.
 */
import type { Evaluated } from "@/lib/triaje";
import Chip, { ChipSemaforo } from "@/ui/v2/Chip";
import { cn } from "@/ui/v2/cn";
import { haceTiempo } from "./equipo-logica";
import { afinidadFila, ESTADO_SEMAFORO, iniciales, resumenFila, TEXTO_GESTION, TEXTO_SEMAFORO } from "./semaforo-textos";

export default function ListaSemaforo({ items, seleccionId, alElegir, ahora }: { items: Evaluated[]; seleccionId: string | null; alElegir: (id: string) => void; ahora?: Date }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {items.map((e) => {
        const { app } = e;
        const activa = app.id === seleccionId;
        const gestion = TEXTO_GESTION[app.status];
        return (
          <li key={app.id}>
            <button
              type="button"
              aria-pressed={activa}
              onClick={() => alElegir(app.id)}
              data-solicitud={app.id}
              className={cn(
                "grid min-h-[72px] w-full cursor-pointer grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[18px] border-0 px-3 py-2.5 text-left font-texto text-noche-texto transition-colors duration-150",
                activa ? "bg-noche-seleccion shadow-[inset_0_0_0_1px_var(--color-noche-seleccion-borde)]" : "bg-transparent hover:bg-noche-2",
              )}
            >
              <span aria-hidden="true" className="row-span-2 flex size-10 items-center justify-center rounded-full bg-durazno-100 font-display text-sm font-bold text-tinta">
                {iniciales(app.applicantName)}
              </span>
              <span className="min-w-0">
                <b className="block truncate text-[15px] font-semibold">
                  {app.applicantName} <span aria-hidden="true">→</span>
                  <span className="sr-only"> para </span> {app.petName}
                </b>
                <span className="block truncate text-[13px] text-noche-texto-2">{resumenFila(e)}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="font-display text-[15px] font-bold tabular-nums">{afinidadFila(e)}</span>
                {gestion ? <Chip>{gestion}</Chip> : <ChipSemaforo estado={ESTADO_SEMAFORO[e.triage]}>{TEXTO_SEMAFORO[ESTADO_SEMAFORO[e.triage]]}</ChipSemaforo>}
              </span>
              <span className="col-start-2 col-end-4 text-xs text-noche-texto-2">{haceTiempo(app.createdAt, ahora)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
