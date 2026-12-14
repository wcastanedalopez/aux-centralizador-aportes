// =============================================================================
//  VERIFICADOR DE LAS FOTOS DE HISTORIAS (D-063)
//  Uso: npm run historias:verificar
//  Comprueba, para cada .webp de public/historias/:
//   1. Es un WebP válido y no tiene chunks EXIF, XMP ni ICCP ni bytes de GPS
//      (lector propio, scripts/historias/webp.mjs).
//   2. sharp (segunda herramienta, independiente) tampoco ve exif/xmp/iptc/icc.
//   3. Su ancho coincide con el del nombre (<nombre>-<ancho>.webp) y es ≤ 1600.
//  Y que cada ruta citada en src/data/historias.ts existe.
// =============================================================================
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { dimensionesWebp, metadatosEnWebp } from "./historias/webp.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(RAIZ, "public", "historias");
const errores = [];

const archivos = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".webp")).sort() : [];
if (!archivos.length) errores.push("public/historias/ no tiene ningún .webp.");

for (const f of archivos) {
  const bytes = new Uint8Array(readFileSync(join(DIR, f)));
  const m = /^(.+)-(\d+)\.webp$/.exec(f);
  if (!m) errores.push(`${f}: el nombre debe ser <nombre>-<ancho>.webp.`);
  try {
    const malos = metadatosEnWebp(bytes);
    if (malos.length) errores.push(`${f}: trae metadatos (${malos.join(", ")}).`);
    const { ancho } = dimensionesWebp(bytes);
    if (m && ancho !== Number(m[2])) errores.push(`${f}: mide ${ancho} px de ancho, no ${m[2]}.`);
    if (ancho > 1600) errores.push(`${f}: más ancho que 1600 px.`);
    const meta = await sharp(bytes).metadata();
    const extra = [meta.exif && "exif", meta.xmp && "xmp", meta.iptc && "iptc", meta.icc && "icc"].filter(Boolean);
    if (extra.length) errores.push(`${f}: sharp ve metadatos (${extra.join(", ")}).`);
  } catch (e) {
    errores.push(`${f}: ${e.message}`);
  }
}

const fuente = readFileSync(join(RAIZ, "src", "data", "historias.ts"), "utf8");
for (const ruta of new Set([...fuente.matchAll(/\/historias\/[\w.-]+\.webp/g)].map((x) => x[0]))) {
  if (!existsSync(join(RAIZ, "public", ruta))) errores.push(`historias.ts cita ${ruta}, que no existe.`);
}

if (errores.length) {
  console.error(`✘ Verificación de fotos de historias:\n  - ${errores.join("\n  - ")}`);
  process.exit(1);
}
console.log(`✔ Fotos de historias: ${archivos.length} archivos .webp, sin EXIF, GPS, XMP ni ICC (lector RIFF propio + sharp), anchos coherentes y rutas de historias.ts existentes.`);
