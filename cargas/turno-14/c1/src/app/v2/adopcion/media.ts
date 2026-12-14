/** Consulta de medios reactiva (S6 · D3): p. ej. la Ficha lleva barra fija de acciones solo en celular (< 1024 px). */
import { useSyncExternalStore } from "react";

export function useMediaQuery(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(consulta);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}
