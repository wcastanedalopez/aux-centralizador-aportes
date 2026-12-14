import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { BRAND } from "./src/config/brand";
import { camposPendientes } from "./src/config/responsable";
import { banderasUiV2, errorDeBanderasUiV2, errorDeBuild, errorDeCumplimiento } from "./src/lib/entorno";
import { alcanceV2 } from "./scripts/alcance-v2.mjs";
import { excluidoDelPrecache } from "./scripts/despliegue/precache.mjs";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

/**
 * Inyecta en dist/sw.js la lista exacta de archivos generados por el build
 * (JS/CSS con hash, íconos, manifest) y un BUILD_ID único.
 *
 * Por qué: si sw.js nunca cambia byte a byte, el navegador NUNCA instala la
 * versión nueva del Service Worker y los celulares quedan atrapados en una
 * versión vieja de la app. Al estampar el BUILD_ID, cada despliegue cambia
 * sw.js y fuerza la actualización controlada.
 */
function serviceWorkerPrecache(): Plugin {
  return {
    name: "aleya-sw-precache",
    apply: "build",
    closeBundle() {
      const distDir = join(rootDir, "dist");
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          if (statSync(full).isDirectory()) {
            walk(full);
            continue;
          }
          const rel = "/" + relative(distDir, full).split(sep).join("/");
          if (excluidoDelPrecache(rel)) continue;
          files.push(rel);
        }
      };
      walk(distDir);
      files.sort();

      const hash = createHash("sha256");
      for (const f of files) hash.update(f).update(readFileSync(join(distDir, f)));
      const buildId = hash.digest("hex").slice(0, 16);

      const swPath = join(distDir, "sw.js");
      const sw = readFileSync(swPath, "utf8")
        .replace('"__ALEYA_BUILD_ID__"', JSON.stringify(buildId))
        .replace('"__ALEYA_PRECACHE_MANIFEST__"', JSON.stringify(files));
      writeFileSync(swPath, sw);
      console.log(`[aleya-sw] Service Worker estampado: build ${buildId} · ${files.length} archivos precacheados`);
    },
  };
}

/**
 * Propaga el nombre de marca de src/config/brand.ts al <title> y al
 * manifest.json: cambiar ACTIVE_BRAND renombra TODA la app en 1 segundo.
 */
function brandInjection(): Plugin {
  return {
    name: "aleya-brand",
    transformIndexHtml(html) {
      return html.replaceAll("%ALEYA_BRAND%", BRAND.name);
    },
    closeBundle() {
      const manifestPath = join(rootDir, "dist", "manifest.json");
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
        manifest.name = `${BRAND.name} · Adopción ética en Riohacha y Armenia`;
        manifest.short_name = BRAND.name;
        writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      } catch {
        /* en `vite dev` no existe dist/ */
      }
    },
  };
}

/**
 * A3 · SEG-04: `vite build` FALLA si faltan las variables de Supabase, salvo
 * Modo Demo explícito (`--mode demo` o VITE_MODO_DEMO=1). Así un despliegue
 * que perdió sus variables nunca sale a producción en Modo Demo con acceso de
 * curaduría. Lee las variables igual que Vite: .env* y el entorno del proceso
 * (Amplify → Hosting → Environment variables).
 */
function entornoSeguro(): Plugin {
  return {
    name: "aleya-entorno",
    apply: "build",
    configResolved(config) {
      const env = config.env as Record<string, string | undefined>;
      const error = errorDeBuild(env, config.mode);
      if (error) throw new Error(`[aleya-entorno] ${error}`);
      // A4 · CUM-01/CUM-02: sin responsable identificado o con el Escudo compartido, el build estricto falla.
      const cumplimiento = errorDeCumplimiento(env, config.mode, camposPendientes());
      if (cumplimiento) throw new Error(`[aleya-entorno] ${cumplimiento}`);
    },
  };
}

/**
 * S4 · D1 (D-032, D-035): banderas de la interfaz V2.
 *  - Convierte VITE_UI_V2 y VITE_UI_V2_PREVIEW (leídas con banderasUiV2 de
 *    src/lib/entorno.ts) en las constantes __ALEYA_UI_V2__ y
 *    __ALEYA_UI_V2_PREVIEW__. Con la bandera apagada, Rollup descarta la rama
 *    V2 de App.tsx y nada de la V2 entra al paquete.
 *  - Solo con la V2 encendida, precarga Figtree 400 y Bricolage Grotesque 700
 *    (ADR de fuentes). Plex Mono y las demás variantes no se precargan.
 */
const PRECARGA_FUENTES_V2 = [
  "/node_modules/@fontsource/figtree/files/figtree-latin-400-normal.woff2",
  "/node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2",
];
/** Módulos que se cambian por uno vacío: las entradas de la V2 (AppV2 y, desde S5, MantenimientoV2) con la bandera apagada y la galería en todo build. */
const ENTRADA_V2 = /\/src\/app\/v2\/(?:AppV2|MantenimientoV2)(?:\.tsx)?$/;
const GALERIA_V2 = /\/src\/dev\/galeria-v2\/Galeria(?:\.tsx)?$/;
/** S5 (D-052): con la V2 encendida, los imports ESTÁTICOS de estas pantallas V1 desde App.tsx van al módulo vacío (se cargan perezosos). */
const V1_ESTATICAS_EN_APP = /^@\/app\/routes\/(?:Inicio|Catalogo|NoEncontrada)$/;
const APP = /\/src\/app\/App\.tsx$/;
const MODULO_VACIO = "\0aleya-v2-fuera";

function banderasV2(): Plugin {
  let uiV2 = false;
  let build = false;
  return {
    name: "aleya-ui-v2",
    // "pre": decide antes que el resolutor de Vite.
    enforce: "pre",
    config(_config, { mode, command }) {
      build = command === "build";
      // S6 · D-053: en modo "test" (Vitest) se ignora .env*.local para que un archivo local no contamine las pruebas de la V1.
      const env =
        mode === "test"
          ? (Object.fromEntries(Object.entries(process.env).filter(([k, v]) => k.startsWith("VITE_") && typeof v === "string")) as Record<string, string>)
          : loadEnv(mode, rootDir, "VITE_");
      const error = errorDeBanderasUiV2(env);
      if (error) throw new Error(`[aleya-ui-v2] ${error}`);
      const b = banderasUiV2(env);
      uiV2 = b.uiV2;
      return { define: { __ALEYA_UI_V2__: JSON.stringify(b.uiV2), __ALEYA_UI_V2_PREVIEW__: JSON.stringify(b.preview) } };
    },
    /*
     * Rollup descarta la rama muerta de App.tsx, pero igual TRANSFORMA el módulo
     * importado y emite sus recursos (las fuentes woff2 de la V2 terminaban en dist/
     * y en el precache del Service Worker). Por eso, con la bandera apagada, AppV2 se
     * resuelve a un módulo vacío; y la galería /__v2 nunca entra a un build.
     */
    resolveId(id, importer) {
      const ruta = id.replace(/\\/g, "/");
      if ((!uiV2 && ENTRADA_V2.test(ruta)) || (build && GALERIA_V2.test(ruta))) return MODULO_VACIO;
      if (uiV2 && importer && APP.test(importer.replace(/\\/g, "/")) && V1_ESTATICAS_EN_APP.test(ruta)) return MODULO_VACIO;
      return null;
    },
    load(id) {
      if (id === MODULO_VACIO) return "export default function Nada() { return null; }";
      return null;
    },
    transformIndexHtml: {
      // "pre": antes de que Vite procese el HTML, para que resuelva y ponga hash a estas rutas.
      order: "pre",
      handler() {
        if (!uiV2) return [];
        return PRECARGA_FUENTES_V2.map((href) => ({
          tag: "link",
          attrs: { rel: "preload", as: "font", type: "font/woff2", href, crossorigin: "" },
          injectTo: "head" as const,
        }));
      },
    },
  };
}

export default defineConfig({
  plugins: [entornoSeguro(), banderasV2(), react(), tailwindcss(), brandInjection(), serviceWorkerPrecache()],
  resolve: {
    alias: {
      "@": join(rootDir, "src"),
    },
  },
  // S4 · D-039: la hoja V2 solo aplica dentro de [data-tema] (no pisa utilidades de la V1).
  css: {
    postcss: { plugins: [alcanceV2()] },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/despliegue/**/*.test.ts", "infra/**/*.test.mjs"],
  },
});
