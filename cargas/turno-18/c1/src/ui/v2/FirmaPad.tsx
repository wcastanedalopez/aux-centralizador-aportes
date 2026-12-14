/**
 * FIRMA TÁCTIL de la V2 (HANDOFF §7: "FirmaPad reutiliza la captura de firma de la V1").
 * Es la MISMA captura de SignaturePad (V1): Pointer Events (dedo, lápiz o mouse con el mismo código), escala por
 * devicePixelRatio y PNG con tinta oscura sobre fondo blanco (así se ve en el PDF del acta), pero con los tokens de
 * la V2: "Borrar firma" de 44 px y mensaje con el color correcto. La firma de la fundación no tiene captura todavía
 * (CUM-06): no se inventa.
 */
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import Icono from "./Icono";
import { ArrowCounterClockwise } from "./iconos/phosphor";
import { cn } from "./cn";

export interface FirmaPadProps {
  /** Nombre accesible del lienzo. */
  etiqueta?: string;
  deshabilitado?: boolean;
  onChange: (dataUrl: string | null) => void;
  className?: string;
}

export default function FirmaPad({ etiqueta = "Área de firma: dibuja tu firma con el dedo o el mouse", deshabilitado = false, onChange, className }: FirmaPadProps) {
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const dibujando = useRef(false);
  const [hayTinta, setHayTinta] = useState(false);

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Tinta oscura: sale del token `tinta` (clase text-tinta del lienzo), no de un color escrito a mano.
    ctx.strokeStyle = getComputedStyle(canvas).color;
  }, []);

  const punto = (e: EventoPuntero<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const empezar = (e: EventoPuntero<HTMLCanvasElement>) => {
    if (deshabilitado) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = punto(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    dibujando.current = true;
  };

  const mover = (e: EventoPuntero<HTMLCanvasElement>) => {
    if (!dibujando.current || deshabilitado) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = punto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hayTinta) setHayTinta(true);
  };

  const terminar = () => {
    if (!dibujando.current) return;
    dibujando.current = false;
    const canvas = lienzo.current;
    if (canvas && hayTinta) onChange(canvas.toDataURL("image/png"));
  };

  const borrar = () => {
    const canvas = lienzo.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHayTinta(false);
    onChange(null);
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="relative overflow-hidden rounded-[18px] border-2 border-dashed border-noche-control bg-blanco">
        <canvas
          ref={lienzo}
          className="block h-40 w-full touch-none text-tinta"
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={terminar}
          onPointerCancel={terminar}
          onPointerLeave={terminar}
          aria-label={etiqueta}
          data-firma={hayTinta ? "con-tinta" : "vacia"}
        />
        {!hayTinta && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-texto-2">Firma aquí con el dedo o el mouse</span>}
      </div>
      {!deshabilitado && (
        <button
          type="button"
          onClick={borrar}
          className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-1.5 rounded-[14px] border-0 bg-noche-2 px-4 font-texto text-[15px] font-semibold text-noche-texto"
        >
          <Icono nombre={ArrowCounterClockwise} tamano={16} />
          Borrar firma
        </button>
      )}
    </div>
  );
}
