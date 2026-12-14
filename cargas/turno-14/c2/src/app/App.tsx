/**
 * MAPA DE RUTAS DE LA APP.
 * Las pantallas pesadas se cargan "a demanda" (lazy) para que la primera
 * visita en 3G descargue solo lo necesario. El Service Worker igual las deja
 * guardadas para uso sin señal.
 */
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AppProvider } from "@/app/AppContext";
import AppShell from "@/app/AppShell";
import InicioV1 from "@/app/routes/Inicio";
import CatalogoV1 from "@/app/routes/Catalogo";
import NoEncontradaV1 from "@/app/routes/NoEncontrada";
import RequiereTest from "@/components/RequiereTest";
import { UI_V2 } from "@/lib/entorno";

/*
 * Bifurcación ESTÁTICA de la V2 (D-032 · D-035): UI_V2 es una constante de
 * compilación. Apagada (lo predeterminado), Rollup borra estas dos ramas y la V1
 * queda idéntica. La galería /__v2 solo existe con `npm run dev` (nunca en build).
 */
const AppV2 = UI_V2 ? lazy(() => import("@/app/v2/AppV2")) : null;
const GaleriaV2 = import.meta.env.DEV ? lazy(() => import("@/dev/galeria-v2/Galeria")) : null;

/*
 * S5 · D2 (D-052): con la V2 encendida, el Inicio V2 no debe cargar en su arranque pantallas de la V1
 * que no pinta. vite.config.ts cambia ESTOS TRES imports estáticos por el módulo vacío y aquí se cargan
 * perezosos (la ruta relativa es a propósito: así el plugin distingue el import estático del perezoso).
 * Apagada (lo predeterminado), Rollup pliega el ternario y la V1 queda idéntica.
 */
const Inicio = UI_V2 ? lazy(() => import("./routes/Inicio")) : InicioV1;
const Catalogo = UI_V2 ? lazy(() => import("./routes/Catalogo")) : CatalogoV1;
const NoEncontrada = UI_V2 ? lazy(() => import("./routes/NoEncontrada")) : NoEncontradaV1;

const TestCompatibilidad = lazy(() => import("@/app/routes/TestCompatibilidad"));
const Mascota = lazy(() => import("@/app/routes/Mascota"));
const Publicar = lazy(() => import("@/app/routes/Publicar"));
const Panel = lazy(() => import("@/app/routes/Panel"));
const Contrato = lazy(() => import("@/app/routes/Contrato"));
const Seguimiento = lazy(() => import("@/app/routes/Seguimiento"));
const Escudo = lazy(() => import("@/app/routes/Escudo"));
const Ingresar = lazy(() => import("@/app/routes/Ingresar"));
const Privacidad = lazy(() => import("@/app/routes/Privacidad"));

function Cargando() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm font-semibold text-slate-500" role="status">
      Cargando…
    </div>
  );
}

export default function App() {
  if (GaleriaV2 && window.location.pathname === "/__v2") {
    return (
      <Suspense fallback={<Cargando />}>
        <GaleriaV2 />
      </Suspense>
    );
  }
  const rutas = (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/test" element={<TestCompatibilidad />} />
      {/* S2 · Catálogo solo tras el test: sin test completo, /catalogo y /mascota/:id llevan al test. */}
      <Route path="/catalogo" element={<RequiereTest><Catalogo /></RequiereTest>} />
      <Route path="/mascota/:id" element={<RequiereTest><Mascota /></RequiereTest>} />
      <Route path="/publicar" element={<Publicar />} />
      <Route path="/panel" element={<Panel />} />
      <Route path="/contrato" element={<Contrato />} />
      <Route path="/seguimiento" element={<Seguimiento />} />
      <Route path="/escudo" element={<Escudo />} />
      <Route path="/ingresar" element={<Ingresar />} />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="*" element={<NoEncontrada />} />
    </Routes>
  );
  return (
    <AppProvider>
      <BrowserRouter>
        {AppV2 ? (
          // V2 (S5 · D2): AppV2 decide por ruta. La zona pública va con su propio armazón;
          // las rutas que D2 no cubre van con el AppShell de la V1 y estas mismas rutas.
          <Suspense fallback={<Cargando />}>
            <AppV2 cargando={<Cargando />}>{rutas}</AppV2>
          </Suspense>
        ) : (
          <AppShell>
            <Suspense fallback={<Cargando />}>{rutas}</Suspense>
          </AppShell>
        )}
      </BrowserRouter>
    </AppProvider>
  );
}
