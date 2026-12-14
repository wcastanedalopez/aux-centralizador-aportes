/**
 * "REVISAR FOTO" (S7 · D4 · precisión n, rellenado por la sesión AWS-IA).
 * Botón junto a la portada de Publicar. SOLO existe si hay VITE_IA_FOTO_URL (urlIaFoto). Al tocarlo, la foto de portada
 * (ya comprimida) se envía a la API de infra/ para revisarla con IA; la foto no se guarda. Con el resultado:
 *  - "Se ve un perro (99 %)" y una "Descripción sugerida" editable con botón "Copiar";
 *  - si es inapropiada: un aviso (ámbar, nunca rojo, sin juicio) y esa foto no puede quedar como portada (lo aplica Publicar);
 *  - si falla la red: un mensaje amable (el único rojo) y publicar sigue funcionando.
 * La llamada de red vive en revisar-foto-cliente.ts; aquí no hay fetch.
 */
import { useEffect, useId, useRef, useState } from "react";
import Button from "@/ui/v2/Button";
import Field from "@/ui/v2/Field";
import Icono from "@/ui/v2/Icono";
import { Check, Copy, Sparkle, Warning, WarningCircle } from "@/ui/v2/iconos/phosphor";
import { copiarTexto, MAX_ALT, pedirRevision, textoResultado, urlIaFoto, type ResultadoIA } from "./revisar-foto-cliente";

export type EstadoRevision = { tipo: "reposo" } | { tipo: "cargando" } | { tipo: "listo"; resultado: ResultadoIA } | { tipo: "error"; mensaje: string };

export interface VistaRevisarFotoProps {
  estado: EstadoRevision;
  alt: string;
  copiado: "si" | "no" | null;
  alCambiarAlt: (texto: string) => void;
  alRevisar: () => void;
  alCopiar: () => void;
}

/** Parte visual, sin estado: se prueba con renderToStaticMarkup. */
export function VistaRevisarFoto({ estado, alt, copiado, alCambiarAlt, alRevisar, alCopiar }: VistaRevisarFotoProps) {
  const ayudaId = useId();
  const cargando = estado.tipo === "cargando";
  const resultado = estado.tipo === "listo" ? estado.resultado : null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-noche-2 p-4 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
      <div className="flex flex-wrap items-center gap-3">
        <Button variante="secundario" tamano="compacto" disabled={cargando} icono={<Icono nombre={Sparkle} tamano={18} />} aria-describedby={ayudaId} onClick={alRevisar}>
          {cargando ? "Revisando…" : "Revisar foto"}
        </Button>
        <span id={ayudaId} className="text-[13px] text-noche-texto-3">
          Revisa la portada con IA de AWS. La foto se envía solo para esto y no se guarda.
        </span>
      </div>

      <div aria-live="polite" className="flex flex-col gap-3">
        {resultado && !resultado.inapropiada && (
          <>
            <p className="m-0 flex items-start gap-2 text-[15px] font-semibold text-noche-texto">
              <Icono nombre={Check} tamano={18} className="mt-0.5 text-semaforo-verde" /> {textoResultado(resultado)}
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <Field className="min-w-56 flex-1" etiqueta="Descripción sugerida" ayuda="Puedes editarla antes de copiarla." maxLength={MAX_ALT} value={alt} onChange={(e) => alCambiarAlt(e.target.value)} autoComplete="off" />
              <Button variante="secundario" tamano="compacto" icono={<Icono nombre={Copy} tamano={18} />} onClick={alCopiar}>
                Copiar
              </Button>
            </div>
            {copiado === "si" && (
              <p role="status" className="m-0 text-[13px] text-semaforo-verde">
                Copiado.
              </p>
            )}
            {copiado === "no" && (
              <p role="status" className="m-0 text-[13px] text-semaforo-amarillo">
                Tu navegador no dejó copiar. Selecciona el texto y cópialo a mano.
              </p>
            )}
          </>
        )}
        {resultado?.inapropiada && (
          <p role="status" className="m-0 flex items-start gap-2 rounded-2xl bg-semaforo-amarillo-fondo p-3 text-[15px] text-noche-texto">
            <Icono nombre={Warning} tamano={20} className="mt-0.5 shrink-0 text-semaforo-amarillo" />
            <span>
              <strong>Esta foto no se puede usar como portada.</strong> Quítala (la X de la foto) y elige otra. Las demás fotos y el resto del expediente no cambian.
            </span>
          </p>
        )}
        {estado.tipo === "error" && (
          <p role="alert" className="m-0 flex items-start gap-2 text-[15px] font-semibold text-semaforo-rojo">
            <Icono nombre={WarningCircle} tamano={18} className="mt-0.5 shrink-0" /> {estado.mensaje}
          </p>
        )}
      </div>
    </div>
  );
}

export interface RevisarFotoProps {
  /** Foto de portada ya comprimida, o null si todavía no hay. */
  foto: { blob: Blob; nombre: string; kb: number } | null;
  /** Dirección de la API. Por omisión, VITE_IA_FOTO_URL. Sin ella no se pinta nada. */
  url?: string | null;
  /** Avisa a Publicar del resultado (para impedir que una foto inapropiada quede de portada). */
  alResultado?: (resultado: ResultadoIA | null) => void;
}

/** Publicar la monta con `key` = la foto de portada: cambiar de portada reinicia el estado. */
export default function RevisarFoto({ foto, url = urlIaFoto(), alResultado }: RevisarFotoProps) {
  const [estado, setEstado] = useState<EstadoRevision>({ tipo: "reposo" });
  const [alt, setAlt] = useState("");
  const [copiado, setCopiado] = useState<"si" | "no" | null>(null);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  if (!url || !foto) return null;

  const revisar = async () => {
    setEstado({ tipo: "cargando" });
    setCopiado(null);
    alResultado?.(null);
    const r = await pedirRevision({ url, foto: foto.blob });
    if (!montado.current) return;
    if (r.ok) {
      setAlt(r.resultado.sugerenciaAlt);
      setEstado({ tipo: "listo", resultado: r.resultado });
      alResultado?.(r.resultado);
    } else {
      setEstado({ tipo: "error", mensaje: r.mensaje });
    }
  };

  const copiar = async () => setCopiado((await copiarTexto(alt)) ? "si" : "no");

  const cambiarAlt = (texto: string) => {
    setAlt(texto);
    setCopiado(null);
  };

  return <VistaRevisarFoto estado={estado} alt={alt} copiado={copiado} alCambiarAlt={cambiarAlt} alRevisar={() => void revisar()} alCopiar={() => void copiar()} />;
}
