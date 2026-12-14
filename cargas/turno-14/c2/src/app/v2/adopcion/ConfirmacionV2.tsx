/**
 * CONFIRMACIÓN V2 (S6 · D3, D-024) dentro de /mascota/:id, tras un submitApplication exitoso.
 * Maquetas ConfirmacionV4 y ConfirmacionMovilV4.
 * - "{nombre} ya sabe de ti.", el mensaje REAL de submitApplication y "Avisar a la fundación por WhatsApp"
 *   (mismo enlace que la V1) como acción principal; "Volver al inicio".
 * - Solo con VITE_UI_V2_PREVIEW y marcados "Demostración": el código, "Copiar", "Ir a Mi proceso" y "Qué pasa ahora"
 *   (no hay backend de seguimiento por código todavía).
 */
import { useState } from "react";
import { enlaceWhatsAppFundacion } from "@/lib/ficha-solicitud";
import { UI_V2_PREVIEW } from "@/lib/entorno";
import type { MatchResult } from "@/lib/matching-engine";
import type { Pet } from "@/lib/types";
import { BotonEnlace } from "@/ui/v2/Button";
import { clasesBoton } from "@/ui/v2/clases-boton";
import Chip from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import { ArrowRight, CheckCircle, Copy, EnvelopeSimple, WhatsappLogo } from "@/ui/v2/iconos/phosphor";
import { CasaFamilia, CorazonLlegada, Perrito } from "@/ui/v2/marca/Marca";
import { useCromado } from "../publica/cromado";
import { BarraEnfocada, COLUMNA_ENFOCADA } from "./Enfoque";
import { codigoDemostracion } from "./postulacion-logica";
import type { EnvioPostulacion } from "./tipos-envio";
import { cn } from "@/ui/v2/cn";

export default function ConfirmacionV2({ pet, match, envio }: { pet: Pet; match: MatchResult; envio: EnvioPostulacion }) {
  useCromado("enfocado");
  const [copiado, setCopiado] = useState(false);
  const enlace = enlaceWhatsAppFundacion(pet, envio.perfil, match, envio.tipo);
  const codigo = codigoDemostracion(envio.id);
  const copiar = () => {
    void navigator.clipboard?.writeText(codigo).then(() => setCopiado(true)).catch(() => undefined);
  };
  return (
    <div className="flex min-h-dvh flex-col bg-durazno-100" data-prueba="confirmacion">
      <BarraEnfocada salirA="/" etiquetaSalir="Ir al inicio" />
      <div role="status" className={cn(COLUMNA_ENFOCADA, "grid flex-1 gap-8 pt-8 pb-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-14")}>
        <div className="flex flex-col gap-5">
          <Chip tono="salvia" icono={<Icono nombre={CheckCircle} tamano={16} />} className="self-start">
            Postulación enviada
          </Chip>
          <h1 className="m-0 font-display text-[44px] leading-[0.98] font-bold tracking-[-1.6px] lg:text-[72px] lg:tracking-[-3px]">{pet.name} ya sabe de&nbsp;ti.</h1>
          <p className="m-0 max-w-[560px] text-[17px] leading-normal text-durazno-100-texto lg:text-xl" data-prueba="mensaje-envio">
            {envio.message}
          </p>
          <div className="flex flex-col gap-3 lg:max-w-[460px]">
            <a href={enlace} target="_blank" rel="noopener noreferrer" className={clasesBoton("principal", "grande", true)}>
              <Icono nombre={WhatsappLogo} tamano={22} />
              Avisar a la fundación por WhatsApp
            </a>
            <BotonEnlace to="/" variante="secundario" tamano="grande" anchoCompleto>
              Volver al inicio
            </BotonEnlace>
          </div>

          {UI_V2_PREVIEW && (
            <div className="flex flex-col gap-3 rounded-[24px] bg-blanco p-5 lg:max-w-[460px]" data-prueba="demostracion">
              <Chip tono="violeta" className="self-start">
                Demostración
              </Chip>
              <div className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-sm text-texto-2">Tu código</span>
                  <b className="font-codigo text-2xl tracking-[2px]">{codigo}</b>
                </span>
                <button
                  type="button"
                  onClick={copiar}
                  className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[14px] border-0 bg-superficie px-3 font-texto text-sm font-semibold text-tinta"
                >
                  <Icono nombre={Copy} tamano={16} />
                  {copiado ? "Copiado" : "Copiar"}
                </button>
              </div>
              <BotonEnlace to="/ingresar" variante="secundario" tamano="compacto" iconoFinal={<Icono nombre={ArrowRight} tamano={16} />}>
                Ir a Mi proceso
              </BotonEnlace>
              <section aria-labelledby="que-pasa" className="flex flex-col gap-2.5">
                <h2 id="que-pasa" className="m-0 font-display text-lg font-bold">
                  Qué pasa ahora
                </h2>
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-snug">
                  <li className="flex items-start gap-2.5">
                    <Icono nombre={EnvelopeSimple} tamano={18} />
                    <span>
                      <b>Ahora</b> Te llegó un código al correo para entrar a Mi proceso.
                    </span>
                  </li>
                  <li>
                    <b>En 48 horas</b> La fundación revisa y puede pedirte tareas, como fotos del patio.
                  </li>
                  <li>
                    <b>Luego</b> Videollamada y visita, acordadas por WhatsApp.
                  </li>
                </ul>
              </section>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="relative flex items-end justify-center gap-2 rounded-[32px] bg-durazno-50 px-4 pt-10 pb-4">
          <CorazonLlegada className="absolute top-4 right-1/3" />
          <Perrito tamano={190} salta />
          <CasaFamilia tamano={130} brilla />
        </div>
      </div>
    </div>
  );
}
