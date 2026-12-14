/**
 * A4 · El guardián territorial (npm run verificar:ciudades) excluye SOLO los dos
 * archivos con los datos del responsable del tratamiento: su ciudad o dirección
 * es un domicilio de notificaciones, no una ciudad de operación. Todo el resto
 * del código sigue vigilado.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos
import { buscarMunicipios, EXCLUIDOS } from "../../scripts/verificar-ciudades.mjs";

function raiz(archivos: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "aleya-ciudades-"));
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(dir, ruta)), { recursive: true });
    writeFileSync(join(dir, ruta), texto);
  }
  return dir;
}

describe("verificar-ciudades", () => {
  it("excluye exactamente responsable.ts y politica-privacidad.ts", () => {
    expect([...EXCLUIDOS].sort()).toEqual(["src/config/responsable.ts", "src/data/politica-privacidad.ts"]);
  });
  it("un municipio descartado en esos dos archivos no falla; en cualquier otro sí", () => {
    const dir = raiz({
      "src/config/responsable.ts": 'export const CIUDAD = "Calarcá";',
      "src/data/politica-privacidad.ts": 'const domicilio = "Circasia";',
      "src/config/brand.ts": 'const otra = "Montenegro";',
      "src/data/otro-texto.ts": 'const x = "Maicao";',
    });
    const { hits } = buscarMunicipios(dir) as { hits: string[] };
    expect(hits).toHaveLength(2);
    expect(hits.join("\n")).toMatch(/brand\.ts:1 → "Montenegro"/);
    expect(hits.join("\n")).toMatch(/otro-texto\.ts:1 → "Maicao"/);
    expect(hits.join("\n")).not.toMatch(/Calarcá|Circasia/);
  });
});
