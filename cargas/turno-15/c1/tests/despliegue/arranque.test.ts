/**
 * A3 · Presupuesto de arranque en CI (PERF-03 sigue abierto).
 * scripts/medir-arranque.mjs suma el JS gzip que el navegador descarga para la
 * primera vista (script de entrada + modulepreload) y falla SOLO si empeora
 * frente a la línea base medida en A3; por encima de 120 KB solo avisa.
 */
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos
import { evaluarPresupuesto, medirArranque } from "../../scripts/medir-arranque.mjs";

function fixture(): { dir: string; esperadoJs: number } {
  const dir = mkdtempSync(join(tmpdir(), "aleya-arranque-"));
  mkdirSync(join(dir, "assets"));
  const entry = "console.log('entrada');".repeat(200);
  const vendor = "export const v = 1;".repeat(300);
  const lazy = "export const perezoso = 2;".repeat(500);
  writeFileSync(join(dir, "assets", "index-AAAA.js"), entry);
  writeFileSync(join(dir, "assets", "vendor-BBBB.js"), vendor);
  writeFileSync(join(dir, "assets", "Publicar-CCCC.js"), lazy); // lazy: NO cuenta
  writeFileSync(join(dir, "assets", "index-DDDD.css"), "body{color:red}".repeat(50));
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html><html><head>
<script type="module" crossorigin src="/assets/index-AAAA.js"></script>
<link rel="modulepreload" crossorigin href="/assets/vendor-BBBB.js">
<link rel="stylesheet" crossorigin href="/assets/index-DDDD.css">
</head><body><div id="root"></div></body></html>`,
  );
  const esperadoJs = gzipSync(Buffer.from(entry)).length + gzipSync(Buffer.from(vendor)).length;
  return { dir, esperadoJs };
}

describe("medirArranque", () => {
  it("suma el gzip del script de entrada y los modulepreload, sin los chunks lazy", () => {
    const { dir, esperadoJs } = fixture();
    const m = medirArranque(dir);
    expect(m.jsBytes).toBe(esperadoJs);
    expect(m.archivosJs.sort()).toEqual(["/assets/index-AAAA.js", "/assets/vendor-BBBB.js"]);
    expect(m.cssBytes).toBeGreaterThan(0);
  });
});

describe("evaluarPresupuesto", () => {
  const cfg = { presupuestoKB: 120, lineaBaseKB: 160, toleranciaKB: 0.5 };
  it("igual a la línea base → pasa, pero avisa que supera 120 KB", () => {
    const r = evaluarPresupuesto({ jsKB: 160 }, cfg);
    expect(r.ok).toBe(true);
    expect(r.avisos.join(" ")).toMatch(/120/);
  });
  it("dentro de la tolerancia (ruido de hashes) → pasa", () => {
    expect(evaluarPresupuesto({ jsKB: 160.4 }, cfg).ok).toBe(true);
  });
  it("empeora más allá de la tolerancia → FALLA", () => {
    const r = evaluarPresupuesto({ jsKB: 161 }, cfg);
    expect(r.ok).toBe(false);
    expect(r.errores.join(" ")).toMatch(/línea base/);
  });
  it("mejora → pasa y sugiere bajar la línea base", () => {
    const r = evaluarPresupuesto({ jsKB: 150 }, cfg);
    expect(r.ok).toBe(true);
    expect(r.avisos.join(" ")).toMatch(/bajar la línea base/);
  });
  it("bajo 120 KB → pasa sin aviso de presupuesto", () => {
    const r = evaluarPresupuesto({ jsKB: 110 }, { ...cfg, lineaBaseKB: 110 });
    expect(r.ok).toBe(true);
    expect(r.avisos.join(" ")).not.toMatch(/supera el presupuesto/);
  });
});

describe("scripts/presupuesto-arranque.json", () => {
  it("existe con presupuesto 120 KB y una línea base medida", () => {
    const p = JSON.parse(readFileSync(fileURLToPath(new URL("../../scripts/presupuesto-arranque.json", import.meta.url)), "utf8"));
    expect(p.presupuestoKB).toBe(120);
    expect(p.lineaBaseKB).toBeGreaterThan(0);
    expect(p.toleranciaKB).toBe(0.5);
  });
  it("S4 · D-038: línea base del build demo (la V1 sin SDK) bajo el presupuesto de 120 KB", () => {
    const p = JSON.parse(readFileSync(fileURLToPath(new URL("../../scripts/presupuesto-arranque.json", import.meta.url)), "utf8"));
    expect(p.lineaBaseDemoKB).toBeGreaterThan(0);
    expect(p.lineaBaseDemoKB).toBeLessThan(p.presupuestoKB);
  });
});
