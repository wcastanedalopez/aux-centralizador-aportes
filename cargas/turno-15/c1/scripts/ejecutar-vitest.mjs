// =============================================================================
//  npm test → node scripts/ejecutar-vitest.mjs run   (S1 · reubicación a C:)
//  Vitest 4 en Windows falla en TODAS las suites con "Cannot read properties of
//  undefined (reading 'config')" cuando la carpeta se abre con la unidad en
//  minúscula (c:\…), como hace la terminal integrada de VS Code: el CLI y las
//  pruebas cargan dos instancias distintas de vitest. Este lanzador normaliza la
//  letra de unidad y arranca el CLI de vitest desde ahí, con los mismos argumentos.
//  En Linux/macOS (CI) no cambia nada.
// =============================================================================
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** "c:\x" → "C:\x". Solo la letra de unidad inicial; el resto queda igual. */
export function unidadEnMayuscula(ruta) {
  return ruta.replace(/^([a-z]):/, (_, letra) => `${letra.toUpperCase()}:`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const cwd = unidadEnMayuscula(process.cwd());
  const cli = join(cwd, "node_modules", "vitest", "vitest.mjs");
  const r = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
  process.exit(r.status ?? 1);
}
