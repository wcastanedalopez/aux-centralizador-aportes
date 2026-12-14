// =============================================================================
//  npm run iconos:v2  ·  S4 · D1 · alternativa (a) del ADR de íconos (D-020, D-036)
//  Genera src/ui/v2/iconos/phosphor.ts desde los SVG de @phosphor-icons/core
//  (devDependency, licencia MIT): SOLO los íconos y pesos de
//  docs/diseno/aleya-2.0/assets/iconos-usados.md (regular y duotone).
//  - Ni @phosphor-icons/core ni @phosphor-icons/react entran al paquete de
//    ejecución: el resultado es un módulo propio con las rutas SVG.
//  - En el peso duotone, la ruta con opacity="0.2" pasa a ser la capa de
//    acento (Icono la pinta con var(--icono-acento) y opacidad 1, HANDOFF §3).
//  Uso:  node scripts/generar-iconos-v2.mjs            → escribe el archivo
//        node scripts/generar-iconos-v2.mjs --verificar → falla si está desactualizado
// =============================================================================
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LISTA = join(ROOT, "docs", "diseno", "aleya-2.0", "assets", "iconos-usados.md");
const CORE = join(ROOT, "node_modules", "@phosphor-icons", "core");
export const SALIDA = join(ROOT, "src", "ui", "v2", "iconos", "phosphor.ts");

/** Lee las dos tablas de iconos-usados.md → { duotone: [[nombre, Componente]], regular: [...] }. */
export function leerLista(md) {
  const out = { duotone: [], regular: [] };
  let seccion = null;
  for (const linea of md.split(/\r?\n/)) {
    if (/^##\s+Duotone/i.test(linea)) seccion = "duotone";
    else if (/^##\s+Regular/i.test(linea)) seccion = "regular";
    const m = /^\|\s*`([a-z0-9-]+)`\s*\|\s*`([A-Za-z0-9]+)`\s*\|/.exec(linea);
    if (m && seccion) out[seccion].push([m[1], m[2]]);
  }
  return out;
}

/** Extrae las rutas de un SVG de Phosphor: [{ d, acento }]. Solo admite <path d> (opacity="0.2" = acento). */
export function leerRutas(svg, nombre) {
  const rutas = [];
  const cuerpo = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const re = /<path\b([^>]*)\/>/g;
  let m;
  let resto = cuerpo;
  while ((m = re.exec(cuerpo))) {
    const attrs = m[1];
    const d = /\sd="([^"]+)"/.exec(attrs)?.[1];
    if (!d) throw new Error(`${nombre}: <path> sin d`);
    const otros = attrs.replace(/\sd="[^"]+"/, "").replace(/\sopacity="0\.2"/, "").trim();
    if (otros) throw new Error(`${nombre}: atributo no previsto en <path>: ${otros}`);
    rutas.push({ d, acento: /\sopacity="0\.2"/.test(attrs) });
    resto = resto.replace(m[0], "");
  }
  if (resto.trim()) throw new Error(`${nombre}: elemento SVG no previsto: ${resto.trim().slice(0, 80)}`);
  return rutas;
}

/** Construye el contenido de phosphor.ts (determinista: mismo resultado en cada corrida). */
export function generarModulo({ md = readFileSync(LISTA, "utf8"), leerSvg = (peso, n) => readFileSync(join(CORE, "assets", peso, peso === "duotone" ? `${n}-duotone.svg` : `${n}.svg`), "utf8"), version = JSON.parse(readFileSync(join(CORE, "package.json"), "utf8")).version, licencia = readFileSync(join(CORE, "LICENSE"), "utf8") } = {}) {
  const lista = leerLista(md);
  const iconos = new Map(); // Componente → { nombre, regular?, duotone? }
  for (const peso of ["duotone", "regular"]) {
    for (const [nombre, comp] of lista[peso]) {
      const prev = iconos.get(comp) ?? { nombre };
      if (prev.nombre !== nombre) throw new Error(`${comp}: dos nombres (${prev.nombre} y ${nombre})`);
      prev[peso] = leerRutas(leerSvg(peso, nombre), `${nombre} (${peso})`);
      iconos.set(comp, prev);
    }
  }
  const comps = [...iconos.keys()].sort();
  const lic = licencia.trim().split(/\r?\n/).map((l) => ` * ${l}`.trimEnd()).join("\n");
  const lineas = [
    "/**",
    " * GENERADO por scripts/generar-iconos-v2.mjs (npm run iconos:v2). NO EDITAR A MANO.",
    ` * Fuente: @phosphor-icons/core ${version} (https://phosphoricons.com), solo los íconos y pesos`,
    " * de docs/diseno/aleya-2.0/assets/iconos-usados.md. Pesos: r = regular, d = duotone",
    " * (a = capa de acento, que en el original lleva opacity=\"0.2\"; t = trazo).",
    " * ADR de íconos, alternativa (a): docs/auditoria/DECISIONES.md D-020 y D-036.",
    " *",
    " * Licencia de los íconos (MIT):",
    lic,
    " */",
    'import type { IconoSvg } from "./tipos";',
    "",
  ];
  for (const comp of comps) {
    const ic = iconos.get(comp);
    const partes = [`n: ${JSON.stringify(ic.nombre)}`];
    if (ic.regular) partes.push(`r: ${JSON.stringify(ic.regular.map((p) => p.d))}`);
    if (ic.duotone) {
      partes.push(`d: { a: ${JSON.stringify(ic.duotone.filter((p) => p.acento).map((p) => p.d))}, t: ${JSON.stringify(ic.duotone.filter((p) => !p.acento).map((p) => p.d))} }`);
    }
    lineas.push(`export const ${comp}: IconoSvg = { ${partes.join(", ")} };`);
  }
  lineas.push("");
  return { contenido: lineas.join("\n"), total: comps.length, duotone: lista.duotone.length, regular: lista.regular.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { contenido, total, duotone, regular } = generarModulo();
  if (process.argv.includes("--verificar")) {
    const actual = readFileSync(SALIDA, "utf8").replace(/\r\n/g, "\n");
    if (actual !== contenido) {
      console.error("[iconos-v2] src/ui/v2/iconos/phosphor.ts está desactualizado: corre npm run iconos:v2");
      process.exit(1);
    }
    console.log(`[iconos-v2] al día: ${total} íconos (${duotone} duotone, ${regular} regular)`);
  } else {
    writeFileSync(SALIDA, contenido);
    console.log(`[iconos-v2] ${SALIDA}: ${total} íconos (${duotone} duotone, ${regular} regular)`);
  }
}
