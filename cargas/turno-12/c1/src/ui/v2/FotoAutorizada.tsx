/**
 * FOTO AUTORIZADA (D-063). Pinta una foto de src/data/historias.ts con srcset/sizes,
 * perezosa por omisión, y SOLO si la familia la autorizó (`autorizada: true`).
 * Con `autorizada: false` devuelve null para que la pantalla muestre su ilustración propia.
 * Siempre cubre su contenedor (object-fit: cover) con el encuadre de LEEME.md.
 */
import type { FotoHogar } from "@/data/historias";
import { cn } from "./cn";

export default function FotoAutorizada({
  foto,
  encuadre,
  sizes,
  inmediata = false,
  className,
}: {
  foto: FotoHogar;
  /** Sustituye el encuadre de la foto (p. ej. el del celular en el Ingreso). */
  encuadre?: string;
  /** Ancho que ocupa la imagen en la página, para que el navegador elija del srcset. */
  sizes: string;
  /** `true` solo para la imagen que se ve al abrir la pantalla; el resto, perezosas. */
  inmediata?: boolean;
  className?: string;
}) {
  if (!foto.autorizada) return null;
  return (
    <img
      src={foto.foto}
      srcSet={foto.srcset}
      sizes={sizes}
      alt={foto.alt}
      loading={inmediata ? "eager" : "lazy"}
      decoding="async"
      className={cn("block h-full w-full object-cover", className)}
      style={{ objectPosition: encuadre ?? foto.encuadre }}
    />
  );
}
