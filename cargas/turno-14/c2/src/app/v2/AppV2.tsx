/**
 * ENTRADA DE LA V2 (D-032 · D-035). Solo existe con VITE_UI_V2 encendida.
 * S5 · D2: la zona pública. Las rutas son las MISMAS de la V1 (D-019); no hay rutas nuevas.
 *  - "/", "/seguimiento", "/privacidad" y la 404 van dentro de ZonaPublica (PublicShell).
 *  - "/ingresar" es una pantalla completa (IngresoV2).
 *  - S6 · D3: "/test", "/catalogo" y "/mascota/:id" (con la postulación, la confirmación y la pausa dentro)
 *    van dentro de ZonaPublica; el catálogo y la ficha, envueltos en RequiereTest (sin cambios).
 *  - Las rutas que aún no cubre la V2 (publicar, panel, contrato, escudo: D4) siguen mostrando
 *    la V1 exacta, con su AppShell.
 * Cada pantalla V2 es perezosa.
 */
import "@/ui/v2/estilos/v2.css";
import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router";
import AppShell from "@/app/AppShell";
import { zonaV2 } from "./zonas";

const ZonaPublica = lazy(() => import("./publica/ZonaPublica"));
const InicioV2 = lazy(() => import("./publica/InicioV2"));
const SeguimientoV2 = lazy(() => import("./publica/SeguimientoV2"));
const PrivacidadV2 = lazy(() => import("./publica/PrivacidadV2"));
const NoEncontradaV2 = lazy(() => import("./publica/NoEncontradaV2"));
const IngresoV2 = lazy(() => import("./ingreso/IngresoV2"));
// S6 · D3: el flujo de adopción (cada pantalla es perezosa para no pesar en el arranque, D-052).
const TestV2 = lazy(() => import("./adopcion/TestV2"));
const CatalogoV2 = lazy(() => import("./adopcion/CatalogoV2"));
const MascotaV2 = lazy(() => import("./adopcion/MascotaV2"));

export default function AppV2({ children, cargando }: { children: ReactNode; cargando: ReactNode }) {
  const { pathname } = useLocation();
  if (zonaV2(pathname) === "v1") {
    return (
      <AppShell>
        <Suspense fallback={cargando}>{children}</Suspense>
      </AppShell>
    );
  }
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/ingresar" element={<IngresoV2 />} />
        <Route element={<ZonaPublica />}>
          <Route path="/" element={<InicioV2 />} />
          <Route path="/seguimiento" element={<SeguimientoV2 />} />
          <Route path="/privacidad" element={<PrivacidadV2 />} />
          <Route path="/test" element={<TestV2 />} />
          <Route path="/catalogo" element={<CatalogoV2 />} />
          <Route path="/mascota/:id" element={<MascotaV2 />} />
          <Route path="*" element={<NoEncontradaV2 />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
