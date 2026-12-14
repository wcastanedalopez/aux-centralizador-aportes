/**
 * ESQUELETO de carga de la V2 (HANDOFF §5): bloques `superficie` con pulso de 1,2 s.
 * Nunca ruedas giratorias. El contenedor anuncia "Cargando…" una vez (role="status");
 * los bloques son decorativos. Con movimiento reducido, sin pulso (v2.css).
 */
import { cn } from "./cn";

export function BloqueEsqueleto({ ancho = "100%", alto = 16, radio = 12, className }: { ancho?: number | string; alto?: number | string; radio?: number; className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulso bg-superficie noche:bg-noche-2", className)} style={{ width: ancho, height: alto, borderRadius: radio }} />;
}

/** Esqueleto de una tarjeta (foto + 2 líneas), o `lineas` de texto. */
export default function Skeleton({ variante = "tarjeta", lineas = 3, etiqueta = "Cargando…", className }: { variante?: "tarjeta" | "texto"; lineas?: number; etiqueta?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col gap-3", className)}>
      <span className="sr-only">{etiqueta}</span>
      {variante === "tarjeta" ? (
        <>
          <BloqueEsqueleto alto="auto" radio={28} className="aspect-[4/5]" />
          <BloqueEsqueleto ancho="60%" alto={22} />
          <BloqueEsqueleto ancho="85%" />
        </>
      ) : (
        Array.from({ length: lineas }, (_, i) => <BloqueEsqueleto key={i} ancho={i === lineas - 1 ? "70%" : "100%"} />)
      )}
    </div>
  );
}
