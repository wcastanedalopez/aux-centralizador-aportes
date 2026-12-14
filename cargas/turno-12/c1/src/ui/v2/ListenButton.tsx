/**
 * "ESCUCHAR" de la V2 (HANDOFF §0 y §7; maquetas TestMovilV4 y TestV4).
 * Lee en voz alta con speechSynthesis del navegador (sin servicios de pago).
 * - Sin speechSynthesis, NO se muestra (no ofrece algo que no funciona).
 * - "Escuchar" (fondo durazno-100) ↔ "Detener" (fondo laguna-700, texto blanco), con aria-pressed.
 * - Área táctil de 44 px. Voz en español (es-CO si existe), velocidad 0,95.
 * - Al desmontarse o al cambiar el texto, se detiene.
 */
import { useEffect, useState } from "react";
import Icono from "./Icono";
import { SpeakerHigh } from "./iconos/phosphor";
import { cn } from "./cn";
import { vozDisponible } from "./logica";


export interface ListenButtonProps {
  /** Texto completo que se lee (situación y opciones). */
  texto: string;
  etiqueta?: string;
  etiquetaDetener?: string;
  className?: string;
}

export default function ListenButton({ texto, etiqueta = "Escuchar", etiquetaDetener = "Detener", className }: ListenButtonProps) {
  const [soportado] = useState(vozDisponible);
  const [hablando, setHablando] = useState(false);

  useEffect(() => {
    return () => {
      if (vozDisponible()) window.speechSynthesis.cancel();
    };
  }, [texto]);

  if (!soportado) return null;

  const alternar = () => {
    const synth = window.speechSynthesis;
    if (hablando) {
      synth.cancel();
      setHablando(false);
      return;
    }
    try {
      synth.cancel();
      const u = new window.SpeechSynthesisUtterance(texto);
      u.lang = "es-CO";
      u.rate = 0.95;
      const voz = synth.getVoices().find((v) => /^es/i.test(v.lang));
      if (voz) u.voice = voz;
      u.onend = () => setHablando(false);
      u.onerror = () => setHablando(false);
      synth.speak(u);
      setHablando(true);
    } catch {
      setHablando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={hablando}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] border-0 py-0 pr-3.5 pl-1.5 font-texto text-sm font-semibold transition-colors duration-180 ease-toque",
        hablando ? "bg-laguna-700 text-blanco" : "bg-durazno-100 text-tinta",
        className,
      )}
    >
      <span className="flex size-[30px] items-center justify-center rounded-[10px] bg-blanco/55 text-tinta">
        <Icono nombre={SpeakerHigh} tamano={16} />
      </span>
      {hablando ? etiquetaDetener : etiqueta}
    </button>
  );
}
