import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "@/app/App";
import Mantenimiento from "@/components/Mantenimiento";
import { modoActual, UI_V2 } from "@/lib/entorno";
import { initPwa } from "@/lib/pwa";
import { requestPersistentStorage } from "@/lib/offline-vault";
import "@/styles/index.css";

// S5 · D2: con VITE_UI_V2 encendida, el mantenimiento usa el estilo nuevo (perezoso).
// Apagada, la rama muerta se descarta y vite.config.ts cambia el módulo por uno vacío.
const MantenimientoV2 = UI_V2 ? lazy(() => import("@/app/v2/MantenimientoV2")) : null;

const root = document.getElementById("root");
if (!root) throw new Error("No se encontró el elemento #root en index.html");

// SEG-04: producción sin variables de Supabase (y sin VITE_MODO_DEMO=1) no
// arranca en Modo Demo con curaduría: muestra "Servicio en mantenimiento" y no
// registra el Service Worker (para no guardar esta versión en los celulares).
if (modoActual() === "MANTENIMIENTO") {
  createRoot(root).render(
    <StrictMode>
      {MantenimientoV2 ? (
        <Suspense fallback={null}>
          <MantenimientoV2 />
        </Suspense>
      ) : (
        <Mantenimiento />
      )}
    </StrictMode>,
  );
} else {
  initPwa();
  // Pide al navegador no borrar la bóveda offline cuando falte espacio.
  void requestPersistentStorage();
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
