/**
 * ENTRADA DE LA V2 (D-032 · D-035). Solo existe con VITE_UI_V2 encendida.
 * S5 · D2: la zona pública. Las rutas son las MISMAS de la V1 (D-019); no hay rutas nuevas.
 *  - "/", "/seguimiento", "/privacidad" y la 404 van dentro de ZonaPublica (PublicShell).
 *  - "/ingresar" es una pantalla completa (IngresoV2).
 *  - S6 · D3: "/test", "/catalogo" y "/mascota/:id" (con la postulación, la confirmación y la pausa dentro)
 *    van dentro de ZonaPublica; el catálogo y la ficha, envueltos en RequiereTest (sin cambios).
 *  - S7 · D4: la zona del equipo en tema noche. "/panel" (Hoy y Solicitudes), "/contrato" (el acta), "/escudo" y
 *    "/publicar" van dentro de ZonaEquipo (TeamShell + la guarda de acceso). Mismas rutas de la V1; no hay rutas nuevas.
 *  - Ya no queda ninguna ruta de la V1 dentro de la V2 (RUTAS_V1 está vacía): el AppShell de la V1 solo se usa con la bandera apagada.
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
// S7 · D4: la zona del equipo (cada pantalla es perezosa; el equipo no carga nada del flujo de adopción).
const ZonaEquipo = lazy(() => import("./equipo/ZonaEquipo"));
const FundacionV2 = lazy(() => import("./equipo/FundacionV2"));
const ActaV2 = lazy(() => import("./equipo/ActaV2"));
const EscudoV2 = lazy(() => import("./equipo/EscudoV2"));
const PublicarV2 = lazy(() => import("./equipo/PublicarV2"));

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
        <Route element={<ZonaEquipo />}>
          <Route path="/panel" element={<FundacionV2 />} />
          <Route path="/contrato" element={<ActaV2 />} />
          <Route path="/escudo" element={<EscudoV2 />} />
          <Route path="/publicar" element={<PublicarV2 />} />
        </Route>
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
