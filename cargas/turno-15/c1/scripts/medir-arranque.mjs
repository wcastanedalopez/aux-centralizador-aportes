// =============================================================================
//  PRESUPUESTO DE ARRANQUE (A3 · seguimiento de PERF-03)
//  Mide el JS que el navegador descarga para la PRIMERA vista: el <script
//  type="module"> de index.html más sus <link rel="modulepreload">, en gzip
//  (nivel por defecto, como el reporte de Vite; 1 KB = 1000 bytes). Los chunks
//  lazy (Publicar, Acta, …) no cuentan. El CSS se informa aparte.
//
//  Regla (decisión de Adriana, A3):
//   - FALLA si el JS de arranque supera la línea base medida en A3 (+ tolerancia).
//   - Si supera el presupuesto de CLAUDE.md (120 KB) solo AVISA: PERF-03 sigue
//     abierto y se corrige en R1. Cuando baje, actualiza lineaBaseKB.
//
//  Uso: node scripts/medir-arranque.mjs [carpeta=dist] [--demo]
//  Configuración: scripts/presupuesto-arranque.json
// =============================================================================
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const kb = (bytes) => Math.round(bytes / 10) / 100;

/** @returns {{ jsBytes: number, cssBytes: number, jsKB: number, cssKB: number, archivosJs: string[], archivosCss: string[] }} */
export function medirArranque(dir) {
  const html = readFileSync(join(dir, "index.html"), "utf8");
  const attr = (tag, name) => new RegExp(`\\b${name}="([^"]+)"`).exec(tag)?.[1] ?? null;
  const tags = html.match(/<(script|link)\b[^>]*>/g) ?? [];
  const archivosJs = [];
  const archivosCss = [];
  for (const tag of tags) {
    if (tag.startsWith("<script") && /type="module"/.test(tag) && attr(tag, "src")) archivosJs.push(attr(tag, "src"));
    else if (tag.startsWith("<link") && /rel="modulepreload"/.test(tag) && attr(tag, "href")) archivosJs.push(attr(tag, "href"));
    else if (tag.startsWith("<link") && /rel="stylesheet"/.test(tag) && attr(tag, "href")) archivosCss.push(attr(tag, "href"));
  }
  const gz = (files) => files.reduce((sum, f) => sum + gzipSync(readFileSync(join(dir, f.replace(/^\//, "")))).length, 0);
  const jsBytes = gz(archivosJs);
  const cssBytes = gz(archivosCss);
  return { jsBytes, cssBytes, jsKB: kb(jsBytes), cssKB: kb(cssBytes), archivosJs, archivosCss };
}

/** @returns {{ ok: boolean, errores: string[], avisos: string[] }} */
export function evaluarPresupuesto({ jsKB }, { presupuestoKB, lineaBaseKB, toleranciaKB }) {
  const errores = [];
  const avisos = [];
  if (jsKB > lineaBaseKB + toleranciaKB) {
    errores.push(
      `El JS de arranque EMPEORÓ: ${jsKB} KB gzip > línea base ${lineaBaseKB} KB (+${toleranciaKB} de tolerancia). ` +
        "Revisa qué entró al chunk principal (¿un import que debería ser lazy?).",
    );
  } else if (jsKB < lineaBaseKB - toleranciaKB) {
    avisos.push(`Mejoró: ${jsKB} KB < línea base ${lineaBaseKB} KB. Puedes bajar la línea base en scripts/presupuesto-arranque.json.`);
  }
  if (jsKB > presupuestoKB) {
    avisos.push(`El JS de arranque (${jsKB} KB) supera el presupuesto de ${presupuestoKB} KB de CLAUDE.md (PERF-03 abierto, fase R1).`);
  }
  return { ok: errores.length === 0, errores, avisos };
}

// ---- CLI ----
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // --demo: compara contra lineaBaseDemoKB (build:demo, sin SDK de Supabase · S4 · D-038).
  const demo = process.argv.includes("--demo");
  const dir = resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "dist");
  const leido = JSON.parse(readFileSync(fileURLToPath(new URL("./presupuesto-arranque.json", import.meta.url)), "utf8"));
  const cfg = demo ? { ...leido, lineaBaseKB: leido.lineaBaseDemoKB } : leido;
  const m = medirArranque(dir);
  console.log(`[arranque] ${dir}`);
  console.log(`[arranque] JS de arranque: ${m.jsKB} KB gzip (${m.archivosJs.join(", ")})`);
  console.log(`[arranque] CSS: ${m.cssKB} KB gzip · total: ${kb(m.jsBytes + m.cssBytes)} KB`);
  const r = evaluarPresupuesto(m, cfg);
  for (const a of r.avisos) console.log(`::warning::${a}`);
  for (const e of r.errores) console.log(`::error::${e}`);
  process.exit(r.ok ? 0 : 1);
}
