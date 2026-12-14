/**
 * S1 · Reubicación a C:\ALEYA\proyecto_aleya. Vitest 4 en Windows falla con
 * "Cannot read properties of undefined (reading 'config')" en TODAS las suites
 * si la carpeta se abre con la unidad en minúscula (c:\…), como hace la terminal
 * de VS Code: carga dos instancias de vitest. `npm test` pasa por un lanzador que
 * normaliza la unidad antes de arrancar el CLI.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos
import { unidadEnMayuscula } from "../../scripts/ejecutar-vitest.mjs";

describe("unidadEnMayuscula", () => {
  it("pone en mayúscula la letra de unidad de Windows", () => {
    expect(unidadEnMayuscula("c:\\ALEYA\\proyecto_aleya")).toBe("C:\\ALEYA\\proyecto_aleya");
    expect(unidadEnMayuscula("a:/PROYECTO ALEYA")).toBe("A:/PROYECTO ALEYA");
  });
  it("no toca rutas ya normalizadas ni rutas POSIX (CI en Linux)", () => {
    expect(unidadEnMayuscula("C:\\ALEYA\\proyecto_aleya")).toBe("C:\\ALEYA\\proyecto_aleya");
    expect(unidadEnMayuscula("/home/runner/work/aleya")).toBe("/home/runner/work/aleya");
  });
  it("solo cambia la letra de unidad, no el resto de la ruta", () => {
    expect(unidadEnMayuscula("c:\\aleya\\c:\\x")).toBe("C:\\aleya\\c:\\x");
  });
});
