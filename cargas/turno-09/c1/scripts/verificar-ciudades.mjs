/**
 * GUARDIÁN TERRITORIAL: el software opera SOLO en Riohacha y Armenia.
 * Falla el build si aparece cualquier municipio descartado en el código,
 * la base de datos o los archivos públicos.
 * Uso: npm run verificar:ciudades
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCAN = ["src", "supabase", "public", "index.html"];
const EXT = /\.(ts|tsx|js|mjs|json|sql|html|css)$/i;

// Municipios de La Guajira y el Quindío descartados (y variantes sin tilde).
const BANNED = [
  "Maicao", "Uribia", "Manaure", "Fonseca", "San Juan del Cesar", "Barrancas", "Dibulla", "Hatonuevo", "Villanueva",
  "Distracción", "Distraccion", "El Molino", "Urumita", "La Jagua del Pilar", "Albania (La Guajira)",
  "Calarcá", "Calarca", "Circasia", "Montenegro", "La Tebaida", "Salento", "Filandia", "Quimbaya", "Pijao", "Génova", "Genova",
  "Córdoba (Quindío)", "Buenavista (Quindío)",
];

/**
 * A4 · Archivos EXCLUIDOS a propósito: guardan el domicilio de notificaciones
 * (ciudad y dirección) de los responsables del tratamiento de datos. Ese
 * domicilio NO es una ciudad de operación y puede estar en cualquier municipio,
 * así que no debe bloquear el build. El resto del código sigue vigilado.
 * No agregues más archivos aquí sin un ADR.
 */
export const EXCLUIDOS = ["src/config/responsable.ts", "src/data/politica-privacidad.ts"];

/** Revisa `root` y devuelve los archivos revisados y las coincidencias ("ruta:línea → nombre"). */
export function buscarMunicipios(root) {
  const files = [];
  function walk(p) {
    const full = join(root, p);
    let st;
    try {
      st = statSync(full);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      for (const e of readdirSync(full)) walk(join(p, e));
    } else if (EXT.test(full)) files.push(full);
  }
  SCAN.forEach(walk);

  const hits = [];
  for (const f of files) {
    const rel = relative(root, f).split("\\").join("/");
    if (f.endsWith("verificar-ciudades.mjs") || EXCLUIDOS.includes(rel)) continue;
    const lines = readFileSync(f, "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const name of BANNED) {
        const re = new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "u");
        if (re.test(line)) hits.push(`${rel}:${i + 1} → "${name}"`);
      }
    });
  }
  return { files, hits };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { files, hits } = buscarMunicipios(root);
  if (hits.length > 0) {
    console.error("\n🚫 Se encontraron municipios descartados. Solo se permiten Riohacha y Armenia:\n");
    hits.forEach((h) => console.error("   " + h));
    console.error("\nCorrige esas líneas y vuelve a ejecutar el build.\n");
    process.exit(1);
  }
  console.log(`✔ Guardián territorial: ${files.length} archivos revisados, solo Riohacha y Armenia (excluidos a propósito: ${EXCLUIDOS.join(", ")}).`);
}
