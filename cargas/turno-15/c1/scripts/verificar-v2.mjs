// =============================================================================
//  VERIFICADOR DEL BUILD · Interfaz V2 (S4 · D1 · D-035, D-036)
//  Uso: node scripts/verificar-v2.mjs [carpeta=dist]
//
//  Siempre (bandera encendida o apagada):
//   - La galería /__v2 NO existe en un build (es solo de `npm run dev`).
//   - Ningún paquete de Phosphor (@phosphor-icons/core ni /react) entra al paquete:
//     los íconos son rutas locales generadas (alternativa a del ADR).
//  Con la bandera APAGADA (index.html sin precarga de fuentes V2):
//   - Nada de la V2 en dist/: ni fuentes woff2, ni data-tema, ni el chunk AppV2.
//  Con la bandera ENCENDIDA:
//   - Solo se precargan Figtree 400 y Bricolage 700, con su ruta con hash.
// =============================================================================
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PRECARGAS_ESPERADAS = [/\/assets\/figtree-latin-400-normal-[\w-]+\.woff2$/, /\/assets\/bricolage-grotesque-latin-700-normal-[\w-]+\.woff2$/];

/** @returns {{ uiV2: boolean, errores: string[], resumen: string }} */
export function verificarV2(dir) {
  const errores = [];
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const assets = readdirSync(join(dir, "assets"));
  const textos = assets.filter((f) => /\.(js|css)$/.test(f)).map((f) => ({ f, t: readFileSync(join(dir, "assets", f), "utf8") }));
  const sw = existsSync(join(dir, "sw.js")) ? readFileSync(join(dir, "sw.js"), "utf8") : "";
  const precargas = [...html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="font"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])?.[1] ?? "");
  const uiV2 = precargas.length > 0;

  for (const { f, t } of textos) {
    if (/Galer[ií]a V2|galeria-v2|\/__v2/.test(t)) errores.push(`La galería /__v2 entró al build (${f}).`);
    if (/@phosphor-icons\//.test(t)) errores.push(`Un paquete de @phosphor-icons entró al build (${f}).`);
  }
  if (assets.some((f) => /^Galeria-/.test(f))) errores.push("Hay un chunk Galeria-*.js en el build.");

  const woff2 = assets.filter((f) => f.endsWith(".woff2"));
  if (!uiV2) {
    if (woff2.length) errores.push(`Bandera apagada pero hay fuentes V2 en dist/assets: ${woff2.join(", ")}.`);
    if (/\.woff2/.test(sw)) errores.push("Bandera apagada pero el Service Worker precachea fuentes woff2.");
    if (assets.some((f) => /^AppV2-/.test(f))) errores.push("Bandera apagada pero hay un chunk AppV2-*.js.");
    if (textos.some(({ t }) => /data-tema/.test(t))) errores.push("Bandera apagada pero el paquete contiene data-tema (V2).");
  } else {
    if (precargas.length !== 2) errores.push(`Se esperaban 2 precargas de fuentes y hay ${precargas.length}.`);
    for (const re of PRECARGAS_ESPERADAS) {
      if (!precargas.some((h) => re.test(h))) errores.push(`Falta la precarga con hash que cumple ${re}.`);
    }
    for (const h of precargas) {
      if (h.includes("node_modules")) errores.push(`La precarga apunta a node_modules (sin hash): ${h}.`);
      else if (!existsSync(join(dir, h.replace(/^\//, "")))) errores.push(`La precarga apunta a un archivo que no existe: ${h}.`);
    }
    if (!/crossorigin/.test(html)) errores.push("Las precargas de fuentes necesitan crossorigin.");
  }

  const resumen = uiV2
    ? `bandera ENCENDIDA · ${woff2.length} fuentes woff2 · precargas: ${precargas.map((h) => h.split("/").pop()).join(", ")}`
    : "bandera APAGADA · sin rastro de la V2";
  return { uiV2, errores, resumen };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? "dist");
  const { errores, resumen } = verificarV2(dir);
  if (errores.length) {
    console.error(`✘ Verificación V2 (${dir}):\n  - ${errores.join("\n  - ")}`);
    process.exit(1);
  }
  console.log(`✔ Verificación V2: ${resumen}; sin galería /__v2 ni paquetes de Phosphor.`);
}
