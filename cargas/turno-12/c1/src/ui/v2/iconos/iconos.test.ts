/**
 * S4 · D1 · Íconos locales (ADR alternativa a · D-036 · precisión l).
 * - El módulo generado está al día con iconos-usados.md y @phosphor-icons/core.
 * - Ningún archivo de src/ importa paquetes de Phosphor (no entran al paquete).
 * - Cada ícono trae los pesos que pide la lista; el duotone separa la capa de acento.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import * as ICONOS from "./phosphor";
import type { IconoSvg } from "./tipos";

const RAIZ = process.cwd();

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [p];
  });
}

describe("íconos Phosphor locales", () => {
  it("src/ui/v2/iconos/phosphor.ts coincide con lo que genera el script (npm run iconos:v2)", () => {
    const r = spawnSync(process.execPath, ["scripts/generar-iconos-v2.mjs", "--verificar"], { cwd: RAIZ, encoding: "utf8" });
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("cita la fuente y la licencia MIT", () => {
    const t = readFileSync(join(RAIZ, "src/ui/v2/iconos/phosphor.ts"), "utf8");
    expect(t).toContain("@phosphor-icons/core");
    expect(t).toMatch(/MIT License/);
  });

  it("ningún archivo de src/ importa @phosphor-icons (ni core ni react)", () => {
    const usos = archivos(join(RAIZ, "src"))
      .filter((p) => /\.(tsx?|css)$/.test(p) && !p.endsWith(".test.ts"))
      .filter((p) => /from\s+["']@phosphor-icons|import\(\s*["']@phosphor-icons|@import\s+["']@phosphor-icons/.test(readFileSync(p, "utf8")))
      .map((p) => relative(RAIZ, p));
    expect(usos).toEqual([]);
  });

  it("los pesos tienen rutas y el duotone trae capa de acento", () => {
    const lista = Object.values(ICONOS as Record<string, IconoSvg>);
    expect(lista.length).toBeGreaterThanOrEqual(60);
    for (const ic of lista) {
      expect(ic.r || ic.d).toBeTruthy();
      if (ic.r) expect(ic.r.length).toBeGreaterThan(0);
      if (ic.d) {
        expect(ic.d.a.length).toBeGreaterThan(0);
        expect(ic.d.t.length).toBeGreaterThan(0);
      }
    }
  });
});
