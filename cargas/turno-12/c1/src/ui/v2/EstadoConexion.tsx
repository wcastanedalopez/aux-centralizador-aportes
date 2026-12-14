/**
 * ESTADO DE CONEXIÓN (HANDOFF §7; maquetas FundacionV4 y PublicarMovilV4).
 * "En línea · todo guardado" (verde del semáforo) o "Sin conexión" (ámbar), con punto o ícono.
 * Con `pendientes` > 0 y en línea: "En línea · N por subir" (la cola de la V1).
 * role="status": el cambio se anuncia sin mover el foco.
 * Sin `enLinea`, escucha navigator.onLine (eventos online/offline).
 */
import Icono from "./Icono";
import { WifiSlash } from "./iconos/phosphor";
import { cn } from "./cn";
import { textoConexion, useEnLinea } from "./logica";




function EstadoConexionVista({ enLinea, pendientes = 0, className }: { enLinea: boolean; pendientes?: number; className?: string }) {
  return (
    <span
      role="status"
      data-en-linea={enLinea ? "si" : "no"}
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-semibold",
        enLinea
          ? "bg-salvia-100 text-salvia-700 noche:bg-semaforo-verde-fondo noche:text-semaforo-verde"
          : "bg-ambar-50 text-ambar-700 noche:bg-semaforo-amarillo-fondo noche:text-semaforo-amarillo",
        className,
      )}
    >
      {enLinea ? <span aria-hidden="true" className="size-[7px] rounded-full bg-current" /> : <Icono nombre={WifiSlash} tamano={14} />}
      {textoConexion(enLinea, pendientes)}
    </span>
  );
}

function EstadoConexionVivo(props: { pendientes?: number; className?: string }) {
  const enLinea = useEnLinea();
  return <EstadoConexionVista enLinea={enLinea} {...props} />;
}

export default function EstadoConexion({ enLinea, pendientes, className }: { enLinea?: boolean; pendientes?: number; className?: string }) {
  if (enLinea === undefined) return <EstadoConexionVivo pendientes={pendientes} className={className} />;
  return <EstadoConexionVista enLinea={enLinea} pendientes={pendientes} className={className} />;
}
