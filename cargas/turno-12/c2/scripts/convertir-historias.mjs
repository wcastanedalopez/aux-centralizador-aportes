// =============================================================================
//  FOTOS DE LAS HISTORIAS DE HOGAR · conversión reproducible (D-063)
//  Uso:  npm run historias:convertir -- [carpeta-con-los-jpg]
//        (por omisión: ../handoff-v3/aleya-2.0/fotos, junto al proyecto)
//
//  Qué hace, por cada foto autorizada:
//   - Aplica la orientación EXIF (para que la imagen quede derecha) y DESCARTA
//     todos los metadatos: EXIF, GPS, XMP, IPTC y perfil ICC. No se llama a
//     withMetadata(), así que sharp no escribe ninguno.
//   - Exporta WebP calidad 0,8 en los anchos 480, 960 y 1600, SIN agrandar:
//     solo los anchos menores o iguales al original (si el original es más
//     angosto que 480, se exporta a su propio ancho).
//   - Escribe public/historias/<nombre>-<ancho>.webp
//
//  sharp es SOLO devDependency: no entra al paquete de la app.
//  Después de convertir, corre `npm run historias:verificar`.
// =============================================================================
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const ANCHOS = [480, 960, 1600];
export const CALIDAD = 80;

/**
 * Fotos con autorización escrita de las familias (D-063).
 * `incluir: false` = autorizada pero sin pantalla en la V2 (no se publica en dist/).
 */
export const FOTOS = [
  { nombre: "apolo-brazos", incluir: true, donde: "Historia 1" },
  { nombre: "siki", incluir: true, donde: "Historia 2" },
  { nombre: "luna", incluir: true, donde: "Historia 3 · panel del Ingreso" },
  { nombre: "trueno-apolo", incluir: true, donde: "Historia 4 · guía La regla 3-3-3" },
  { nombre: "apolo-sofa", incluir: true, donde: "Tarjeta Adoptar" },
  // La tarjeta "Tu casa tiene que decir que sí" no existe en la V2 (D-030: solo "La regla 3-3-3").
  { nombre: "trueno", incluir: false, donde: "sin pantalla en la V2" },
];

/** Anchos que se exportan para una foto de `anchoOriginal` píxeles (nunca agranda). */
export function anchosPara(anchoOriginal) {
  const validos = ANCHOS.filter((a) => a <= anchoOriginal);
  return validos.length ? validos : [anchoOriginal];
}

async function main() {
  const origen = resolve(process.argv[2] ?? join(RAIZ, "..", "handoff-v3", "aleya-2.0", "fotos"));
  const destino = join(RAIZ, "public", "historias");
  if (!existsSync(origen)) {
    console.error(`✘ No existe la carpeta de origen: ${origen}`);
    process.exit(1);
  }
  mkdirSync(destino, { recursive: true });

  for (const f of FOTOS.filter((x) => x.incluir)) {
    const ruta = join(origen, `${f.nombre}.jpg`);
    if (!existsSync(ruta)) {
      console.error(`✘ Falta ${ruta}`);
      process.exit(1);
    }
    const bytes = readFileSync(ruta);
    const meta = await sharp(bytes).metadata();
    // Solo se informa si había metadatos, nunca su contenido (puede traer GPS).
    const traia = [meta.exif && "EXIF", meta.xmp && "XMP", meta.iptc && "IPTC", meta.icc && "ICC"].filter(Boolean).join("+") || "ninguno";
    const anchos = anchosPara(meta.width ?? 0);
    const salida = [];
    for (const ancho of anchos) {
      const archivo = `${f.nombre}-${ancho}.webp`;
      const info = await sharp(bytes).rotate().resize({ width: ancho, withoutEnlargement: true }).webp({ quality: CALIDAD, effort: 6 }).toFile(join(destino, archivo));
      salida.push(`${ancho}px=${(info.size / 1024).toFixed(1)} KB`);
    }
    console.log(`✔ ${f.nombre}: original ${meta.width}×${meta.height} (metadatos en el original: ${traia}) → ${salida.join(" · ")}`);
  }
  console.log(`Destino: ${destino}\nSiguiente paso: npm run historias:verificar`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
