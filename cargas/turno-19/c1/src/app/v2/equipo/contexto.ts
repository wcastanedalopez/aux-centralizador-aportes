/** Contexto que ZonaEquipo entrega a sus pantallas (por el <Outlet>): la membresía ya validada y el contador del menú. */
import { useOutletContext } from "react-router";
import type { Membership } from "@/lib/types";

export interface ContextoEquipo {
  membership: Membership;
  /** La pantalla de Solicitudes informa cuántas hay nuevas (contador del menú). */
  definirNuevas: (n: number) => void;
  /** Expedientes guardados en este celular que esperan señal (la bandeja de salida de la V1). */
  porSubir: number;
  enLinea: boolean;
  /** Sube la bandeja de salida (la misma sincronización de la V1). `true` = ignora la espera entre reintentos. */
  sincronizar: (forzar?: boolean) => void;
  sincronizando: boolean;
  /** Expedientes subidos en la última sincronización. */
  subidos: number;
}

export function useContextoEquipo(): ContextoEquipo {
  return useOutletContext<ContextoEquipo>();
}
