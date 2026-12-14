/**
 * PAUSA V2 (S6 · D3, D-025) dentro de /test, cuando el perfil trae una bandera BLOQUEO
 * (recommendedPath === "APADRINAR"). Maquetas PausaV4 y PausaMovilV4.
 * - Motivos: SOLO el adopterMessage de cada bandera del perfil (nunca un foundationMessage ni "rechazado").
 * - Sin backend no hay fecha ni pausa de 30 días, ni "Ya tengo el permiso", ni voluntariado (D-025).
 * - "Habla con la fundación" se convierte en "Repetir el recorrido"; "Mientras tanto" solo ofrece
 *   "Ver casos que buscan padrino" → /catalogo?modo=apadrinar.
 * El título y la entrada de la maqueta son PENDIENTE VALIDACIÓN PSICÓLOGA.
 */
import type { AdopterProfile } from "@/lib/types";
import Button from "@/ui/v2/Button";
import Card from "@/ui/v2/Card";
import Chip from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import ListenButton from "@/ui/v2/ListenButton";
import { ArrowCounterClockwise, ArrowRight, HandHeart } from "@/ui/v2/iconos/phosphor";
import { Perrito } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";
import { CONTENEDOR } from "../publica/estilo";
import { motivosPausa } from "./test-logica";

export const TITULO_PAUSA = "Hoy tu mejor forma de ayudar es otra.";
export const ENTRADA_PAUSA = "Gracias por tu honestidad. Esto es lo que vimos, sin rodeos.";

export default function PausaV2({ profile, onRepetir, onVerCasos }: { profile: AdopterProfile; onRepetir: () => void; onVerCasos: () => void }) {
  const motivos = motivosPausa(profile);
  const lectura = [TITULO_PAUSA, ENTRADA_PAUSA, ...motivos.map((m) => `${m.titulo}. ${m.mensaje}`)].join(" ");
  return (
    <div className={cn(CONTENEDOR, "pt-7 pb-8 lg:pt-14 lg:pb-12")} data-prueba="pausa-test">
      <div className="flex max-w-[760px] flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <Chip tono="violeta" icono={<Icono nombre={HandHeart} tamano={16} />}>
            Otra forma de ayudar
          </Chip>
          <ListenButton texto={lectura} />
        </div>
        <h1 className="m-0 font-display text-[38px] leading-[1] font-bold tracking-[-1.4px] lg:text-[60px] lg:tracking-[-2.4px]">{TITULO_PAUSA}</h1>
        <p className="m-0 text-[17px] leading-normal text-texto-2 lg:text-xl">{ENTRADA_PAUSA}</p>
      </div>

      <ul className="m-0 mt-7 flex max-w-[760px] list-none flex-col gap-3 p-0">
        {motivos.map((m) => (
          <li key={m.bandera}>
            <Card como="div" radio={24} className="flex flex-col gap-1.5 p-5">
              <b className="font-display text-lg">{m.titulo}</b>
              <span className="text-[15px] leading-normal text-texto-2">{m.mensaje}</span>
            </Card>
          </li>
        ))}
      </ul>

      <p className="m-0 mt-5 flex max-w-[760px] flex-wrap items-center gap-x-3 text-[15px] text-texto-2">
        ¿Tus respuestas no te reflejan?
        <button
          type="button"
          onClick={onRepetir}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-texto text-[15px] font-semibold text-laguna-700 underline"
        >
          <Icono nombre={ArrowCounterClockwise} tamano={16} />
          Repetir el recorrido
        </button>
      </p>

      <section aria-labelledby="mientras-tanto" className="mt-10 max-w-[760px]">
        <h2 id="mientras-tanto" className="m-0 mb-4 font-display text-2xl font-bold tracking-[-0.6px]">
          Mientras tanto
        </h2>
        <Card como="div" radio={28} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <span aria-hidden="true" className="flex flex-none justify-center rounded-[22px] bg-durazno-50 px-4 pt-3 sm:w-40">
            <Perrito tamano={110} />
          </span>
          <div className="flex-1">
            <Button variante="durazno" tamano="grande" anchoCompleto onClick={onVerCasos} iconoFinal={<Icono nombre={ArrowRight} tamano={20} />}>
              Ver casos que buscan padrino
            </Button>
          </div>
        </Card>
      </section>
    </div>
  );
}
