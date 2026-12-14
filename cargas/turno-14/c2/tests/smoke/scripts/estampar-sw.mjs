// Replica el estampado de vite.config.ts (BUILD_ID + precache + marca en el
// manifest) pero SOLO dentro de tests/smoke/.dist-audit. No toca dist/.
// Uso: node tests/smoke/scripts/estampar-sw.mjs   (S5: AUDIT_OUTDIR elige otra carpeta, p. ej. .dist-audit-v2)
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const carpeta = process.env.AUDIT_OUTDIR ?? ".dist-audit";
if (!/^\.dist-audit[\w-]*$/.test(carpeta)) throw new Error(`AUDIT_OUTDIR inválido: ${carpeta}`);
const distDir = fileURLToPath(new URL(`../${carpeta}`, import.meta.url));
const brandSrc = readFileSync(fileURLToPath(new URL("../../../src/config/brand.ts", import.meta.url)), "utf8");
const brandName = (brandSrc.match(/ACTIVE_BRAND: BrandKey = "([^"]+)"/) ?? [])[1] ?? "Aleya";

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full);
      continue;
    }
    const rel = "/" + relative(distDir, full).split(sep).join("/");
    if (rel === "/sw.js" || rel.endsWith(".map") || rel === "/_headers" || rel === "/robots.txt") continue;
    files.push(rel);
  }
};
walk(distDir);
files.sort();

// Marca en el manifest ANTES del hash, igual que el orden efectivo en el build real
// (en el build real, aleya-brand.closeBundle corre antes que aleya-sw-precache).
const manifestPath = join(distDir, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.name = `${brandName} · Adopción ética en Riohacha y Armenia`;
manifest.short_name = brandName;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(join(distDir, f)));
const buildId = hash.digest("hex").slice(0, 16);

const swPath = join(distDir, "sw.js");
const sw = readFileSync(swPath, "utf8")
  .replace('"__ALEYA_BUILD_ID__"', JSON.stringify(buildId))
  .replace('"__ALEYA_PRECACHE_MANIFEST__"', JSON.stringify(files));
writeFileSync(swPath, sw);
console.log(`[auditoría] SW estampado en ${carpeta}: build ${buildId} · ${files.length} archivos precacheados`);
