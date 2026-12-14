/**
 * GUARDA DEL TEST (S2) · "catálogo solo tras el test".
 * Envuelve las rutas que muestran animales (/catalogo y /mascota/:id). Sin un test
 * completo en este dispositivo, lleva al test (sin pintar ningún animal) y recuerda
 * a dónde iba la persona para volver al terminar.
 * Es solo de interfaz (ver docs/auditoria/DECISIONES.md, D-016). La V2 debe reutilizarla.
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useApp } from "@/app/AppContext";
import { puedeVerCatalogo } from "@/lib/guarda-test";

/** Estado de navegación que recibe /test cuando la guarda redirige. */
export interface EstadoGuardaTest {
  desde: string;
  motivo: "guarda-test";
}

export default function RequiereTest({ children }: { children: ReactNode }) {
  const { profile } = useApp();
  const location = useLocation();
  if (puedeVerCatalogo(profile)) return <>{children}</>;
  const state: EstadoGuardaTest = { desde: `${location.pathname}${location.search}`, motivo: "guarda-test" };
  return <Navigate to="/test" replace state={state} />;
}
