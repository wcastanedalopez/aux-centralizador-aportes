/**
 * S4 · D1 · Tokens y colores de la V2 (HANDOFF §1 · PLAN §8).
 * 1. Cada token de una sola cifra del HANDOFF existe en v2.css con el MISMO valor y nombre.
 * 2. En la V2 no hay colores fuera de los tokens: ni hex ni rgba en el código de los
 *    componentes, ni clases de la paleta por defecto de Tailwind. Excepciones
 *    documentadas: la ilustración de la mascota (marca/, colores del asset) y las
 *    rutas generadas de Phosphor (iconos/phosphor.ts, sin colores).
 * 3. Hacia el adoptante no hay rojo: los tokens de rojo solo aparecen en piezas del
 *    equipo o en el error de campo (precisión f).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const CSS = readFileSync(join(RAIZ, "src/ui/v2/estilos/v2.css"), "utf8");
const HANDOFF = readFileSync(join(RAIZ, "docs/diseno/aleya-2.0/HANDOFF.md"), "utf8");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [p];
  });
}

/** Código sin comentarios (los comentarios pueden citar el HANDOFF con su hex). */
function sinComentarios(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const CODIGO_V2 = [...archivos(join(RAIZ, "src/ui/v2")), ...archivos(join(RAIZ, "src/app/v2")), ...archivos(join(RAIZ, "src/dev/galeria-v2"))]
  .filter((p) => /\.(tsx?|css)$/.test(p) && !/\.test\.tsx?$/.test(p))
  .map((p) => ({ ruta: relative(RAIZ, p).split(sep).join("/"), texto: sinComentarios(readFileSync(p, "utf8")) }));

const EXCEPCIONES = new Set(["src/ui/v2/estilos/v2.css", "src/ui/v2/iconos/phosphor.ts", "src/ui/v2/marca/Marca.tsx", "src/ui/v2/marca/mascota.css"]);

describe("tokens del HANDOFF §1 en v2.css", () => {
  const filas = [...HANDOFF.matchAll(/^\| `([a-z0-9-]+)` \| `(#[0-9A-Fa-f]{6})` \|/gm)].map((m) => [m[1] ?? "", (m[2] ?? "").toLowerCase()] as const);

  it("se leyeron los tokens del HANDOFF", () => {
    expect(filas.length).toBeGreaterThan(25);
  });

  it.each(filas)("--color-%s = %s", (nombre, valor) => {
    const m = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(CSS);
    expect(m?.[1]?.toLowerCase()).toBe(valor);
  });

  it("la V2 parte de cero: sin la paleta ni las fuentes por defecto de Tailwind", () => {
    expect(CSS).toMatch(/--color-\*:\s*initial/);
    expect(CSS).toMatch(/--font-\*:\s*initial/);
  });

  it("tema noche con data-tema (variante noche:)", () => {
    expect(CSS).toContain('@custom-variant noche (&:where([data-tema="noche"], [data-tema="noche"] *))');
  });
});

describe("sin colores fuera de los tokens en la V2", () => {
  it("se revisan los archivos de la V2", () => {
    expect(CODIGO_V2.length).toBeGreaterThan(20);
  });

  it("ni hex ni rgb()/hsl() en el código (salvo las excepciones documentadas)", () => {
    const hallazgos = CODIGO_V2.filter((a) => !EXCEPCIONES.has(a.ruta)).flatMap((a) =>
      [...a.texto.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g)].map((m) => `${a.ruta}: ${m[0]}`),
    );
    expect(hallazgos).toEqual([]);
  });

  it("ninguna clase de la paleta por defecto de Tailwind (slate, red, rose, white, black…)", () => {
    const paleta = /\b(?:bg|text|border|ring|fill|stroke|from|via|to|shadow|outline|decoration|divide|placeholder|accent|caret)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)\b/g;
    const hallazgos = CODIGO_V2.flatMap((a) => [...a.texto.matchAll(paleta)].map((m) => `${a.ruta}: ${m[0]}`));
    expect(hallazgos).toEqual([]);
  });

  it("el rojo (semáforo y error) solo vive en piezas del equipo o en el error de campo (S5: también el error del código del ingreso del equipo)", () => {
    // S7 · D4: la zona del equipo (tema noche) usa el rojo del semáforo (DetalleSolicitud), la gravedad del Escudo y el
    // error de una ACCIÓN (sellar, consultar, guardar). Nunca se le muestra a una familia adoptante (D-071).
    const equipo = ["ActaV2", "DetalleSolicitud", "EscudoV2", "FundacionV2", "PublicarV2", "RevisarFoto"].map((n) => `src/app/v2/equipo/${n}.tsx`);
    const permitidos = new Set(["src/ui/v2/Chip.tsx", "src/ui/v2/Field.tsx", "src/app/v2/ingreso/CodigoOtp.tsx", "src/ui/v2/estilos/v2.css", "src/dev/galeria-v2/Galeria.tsx", ...equipo]);
    const conRojo = CODIGO_V2.filter((a) => /semaforo-rojo|\b(?:bg|text|border|ring|stroke|fill)-error\b|--color-error\)/.test(a.texto)).map((a) => a.ruta);
    expect(conRojo.filter((r) => !permitidos.has(r))).toEqual([]);
  });
});
