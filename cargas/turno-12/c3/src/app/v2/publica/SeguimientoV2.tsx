/**
 * GUÍA 3-3-3 V2 (S5 · D2) en /seguimiento: misma función que la V1, nuevo estilo.
 * - Contenido de la Psicóloga sin cambios (src/data/followup-333.ts).
 * - Reporte por WhatsApp idéntico al de la V1 (seguimiento-logica.ts).
 * - "Ve al veterinario si notas" en ámbar, no en rojo: nada rojo hacia el adoptante (D-021).
 * - Sin ciudad elegida, el selector de ciudad (solo Riohacha y Armenia) va arriba, como en la V1.
 */
import { useState } from "react";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import { CITY_INFO } from "@/config/brand";
import { MILESTONES_333 } from "@/data/followup-333";
import type { FollowupMilestone } from "@/lib/types";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { ChipFiltro } from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import { clasesBoton } from "@/ui/v2/clases-boton";
import { CalendarHeart, CheckCircle, MapPin, Warning, WhatsappLogo } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { CLASES_CIUDAD } from "./clases-ciudad";
import { ANTETITULO, CONTENEDOR, TITULO_PAGINA } from "./estilo";
import { ANIMOS, lineasReporte, type Animo } from "./seguimiento-logica";

export default function SeguimientoV2() {
  const { city, setCity } = useApp();
  const [activo, setActivo] = useState<FollowupMilestone>("DIA_3");
  const [animo, setAnimo] = useState<Animo>("bien");
  const [nota, setNota] = useState("");
  const m = MILESTONES_333.find((x) => x.id === activo) ?? MILESTONES_333[0]!;
  const enlace = buildWhatsAppLink(null, lineasReporte(m, animo, nota));

  return (
    <div className={cn(CONTENEDOR, "pt-7 pb-16 lg:pt-14 lg:pb-24")}>
      <header className="flex max-w-[760px] flex-col gap-3">
        <span className={cn(ANTETITULO, "flex items-center gap-2")}>
          <Icono nombre={CalendarHeart} duo acento="durazno-100" tamano={20} />
          Acompañamiento después de adoptar
        </span>
        <h1 className={TITULO_PAGINA}>La regla 3-3-3</h1>
        <p className="m-0 text-[17px] leading-normal text-texto-2 lg:text-xl">3 días para descomprimir, 3 semanas para aprender la rutina, 3 meses para sentirse en casa.</p>
      </header>

      {!city && (
        <div className="mt-7 max-w-[560px]">
          <CitySelector value={city} onChange={setCity} v2={CLASES_CIUDAD} />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:mt-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start lg:gap-10">
        <div className="flex flex-col gap-4">
          <div role="group" aria-label="Momento de la adaptación" className="grid grid-cols-4 gap-2">
            {MILESTONES_333.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={activo === x.id}
                onClick={() => setActivo(x.id)}
                className={cn(
                  "flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-[18px] border-0 font-texto text-[15px] font-semibold transition-colors duration-180 ease-toque",
                  activo === x.id ? "bg-laguna-700 text-blanco" : "bg-blanco text-tinta shadow-[inset_0_0_0_1px_var(--color-linea)] hover:bg-superficie",
                )}
              >
                Día {x.day}
              </button>
            ))}
          </div>

          <article key={m.id} className="flex animate-paso flex-col gap-5 rounded-[28px] bg-blanco p-6 shadow-sombra-1 lg:p-8">
            <div className="flex flex-col gap-1">
              <h2 className="m-0 text-[26px] leading-[1.1] font-bold tracking-[-0.8px] lg:text-[32px]">{m.title}</h2>
              <p className="m-0 text-[15px] text-texto-3">{m.phase}</p>
            </div>
            <div className="flex flex-col gap-2.5">
              <h3 className="m-0 text-[15px] font-semibold text-texto-2">Es normal que…</h3>
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[16px] leading-normal">
                {m.normal.map((n) => (
                  <li key={n} className="flex gap-2.5">
                    <span className="mt-0.5 flex-none text-salvia-700">
                      <Icono nombre={CheckCircle} tamano={20} />
                    </span>
                    {n}
                  </li>
                ))}
              </ul>
            </div>
            <p className="m-0 rounded-[20px] bg-laguna-50 p-5 text-[16px] leading-relaxed text-laguna-900">{m.advice}</p>
            {city && (
              <p className="m-0 flex gap-2.5 rounded-[20px] bg-superficie p-4 text-[15px] leading-normal">
                <span className="mt-0.5 flex-none text-laguna-700">
                  <Icono nombre={MapPin} tamano={18} />
                </span>
                <span>
                  <b>
                    {CITY_INFO[city].label} ({CITY_INFO[city].department}):
                  </b>{" "}
                  {m.cityTip[city]}
                </span>
              </p>
            )}
            <div className="flex flex-col gap-1.5 rounded-[20px] bg-ambar-50 p-4 text-[15px] leading-normal text-ambar-700">
              <p className="m-0 flex items-center gap-2 font-semibold">
                <Icono nombre={Warning} tamano={18} />
                Ve al veterinario si notas:
              </p>
              <p className="m-0">{m.redFlags.join(" · ")}</p>
            </div>
          </article>
        </div>

        <section aria-labelledby="reporte-titulo" className="flex flex-col gap-4 rounded-[28px] bg-durazno-50 p-6 lg:sticky lg:top-28 lg:p-8">
          <h2 id="reporte-titulo" className="m-0 text-[24px] leading-[1.1] font-bold tracking-[-0.6px] lg:text-[28px]">
            Enviar mi reporte a la fundación
          </h2>
          <div role="group" aria-label="¿Cómo se siente la familia?" className="flex flex-wrap gap-2">
            {ANIMOS.map((x) => (
              <ChipFiltro key={x.id} activo={animo === x.id} onClick={() => setAnimo(x.id)}>
                {x.etiqueta}
              </ChipFiltro>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="seguimiento-nota" className="text-[15px] font-semibold">
              Notas <span className="font-normal text-texto-2">(opcional)</span>
            </label>
            <textarea
              id="seguimiento-nota"
              maxLength={500}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="¿Cómo come, duerme y se comporta?"
              className="min-h-28 w-full resize-y rounded-2xl border-0 bg-blanco p-4 font-texto text-[17px] text-tinta shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] outline-none placeholder:text-texto-3 focus-visible:outline-2 focus-visible:outline-offset-3"
            />
          </div>
          <a href={enlace} target="_blank" rel="noopener noreferrer" className={clasesBoton("principal", "grande", true)}>
            <Icono nombre={WhatsappLogo} tamano={22} />
            {animo === "ayuda" ? "Pedir orientación por WhatsApp" : "Enviar reporte por WhatsApp"}
          </a>
          <p className="m-0 text-sm text-texto-2">Elige el chat de tu fundación y adjunta la foto: {m.evidence.toLowerCase()}</p>
        </section>
      </div>
    </div>
  );
}
