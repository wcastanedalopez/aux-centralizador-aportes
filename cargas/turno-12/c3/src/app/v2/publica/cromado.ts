/**
 * S6 · D3 (D-054): una pantalla pide a ZonaPublica cuánto cromado público lleva.
 * "Nunca en el test ni en formularios" (HANDOFF §7): el test y la postulación van "enfocados"
 * (sin TopBar, franja, pie ni menú inferior); la Ficha en celular no lleva el menú inferior
 * porque pinta su propia barra fija de acciones. Al salir de la pantalla se restaura el cromado completo.
 */
import { useLayoutEffect } from "react";
import { useOutletContext } from "react-router";
import type { ContextoZonaPublica, CromadoPublico } from "./ZonaPublica";

export function useCromado(modo: CromadoPublico): void {
  const ctx = useOutletContext<ContextoZonaPublica | null>();
  const definir = ctx?.definirCromado;
  useLayoutEffect(() => {
    if (!definir) return;
    definir(modo);
    return () => definir("completo");
  }, [definir, modo]);
}
