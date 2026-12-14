/**
 * Fotos de las historias de hogar (D-063): lo que dice historias.ts coincide con lo que hay en
 * public/historias/ — los archivos existen, cada ancho del srcset es real y ningún WebP lleva
 * EXIF, GPS, XMP ni ICC (privacidad de las familias, Ley 1581).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dimensionesWebp, metadatosEnWebp } from "../../scripts/historias/webp.mjs";
import { FOTOS_HOGAR, HISTORIAS, type FotoHogar } from "./historias";

const PUBLIC = fileURLToPath(new URL("../../public", import.meta.url));
const bytes = (ruta: string) => new Uint8Array(readFileSync(join(PUBLIC, ruta)));

const TODAS: Array<[string, Pick<FotoHogar, "foto" | "srcset" | "alt" | "autorizada">]> = [
  ...HISTORIAS.map((h, i): [string, Pick<FotoHogar, "foto" | "srcset" | "alt" | "autorizada">] => [`historia ${i + 1}`, { foto: h.foto, srcset: h.srcset ?? "", alt: h.alt, autorizada: h.autorizada }]),
  ...Object.entries(FOTOS_HOGAR),
];

describe("historias.ts y public/historias/", () => {
  it.each(TODAS)("%s: la foto y cada ancho del srcset existen, miden lo que dicen y están autorizadas", (_nombre, f) => {
    expect(f.autorizada).toBe(true);
    expect(f.alt.length).toBeGreaterThan(30);
    expect(existsSync(join(PUBLIC, f.foto))).toBe(true);
    const items = f.srcset.split(", ");
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) {
      const [ruta, w] = it.split(" ") as [string, string];
      expect(w).toMatch(/^\d+w$/);
      expect(dimensionesWebp(bytes(ruta)).ancho).toBe(parseInt(w, 10));
    }
    expect(items.some((x) => x.startsWith(f.foto + " "))).toBe(true);
  });

  it("ningún WebP de public/historias/ trae EXIF, GPS, XMP ni ICC", () => {
    const archivos = readdirSync(join(PUBLIC, "historias")).filter((f) => f.endsWith(".webp"));
    expect(archivos.length).toBe(7);
    for (const a of archivos) expect(metadatosEnWebp(bytes(`historias/${a}`)), a).toEqual([]);
  });

  it("el lector detecta un chunk EXIF si lo hubiera (la prueba no es vacía)", () => {
    const base = bytes(HISTORIAS[0]!.foto);
    const exif = new Uint8Array([...new TextEncoder().encode("EXIF"), 4, 0, 0, 0, 1, 2, 3, 4]);
    const con = new Uint8Array(base.length + exif.length);
    con.set(base);
    con.set(exif, base.length);
    expect(metadatosEnWebp(con)).toContain("chunk EXIF");
  });

  it("encuadres de LEEME.md", () => {
    expect(FOTOS_HOGAR.guia333.encuadre).toBe("45% 62%");
    expect(FOTOS_HOGAR.adoptar.encuadre).toBe("62% 30%");
    expect(FOTOS_HOGAR.ingreso.encuadre).toBe("50% 68%");
    expect(FOTOS_HOGAR.ingreso.encuadreMovil).toBe("50% 88%");
  });
});
