// Lector mínimo de contenedores WebP (RIFF), sin dependencias: lista los chunks y
// el tamaño. Sirve para comprobar que una foto NO lleva EXIF, GPS, XMP ni ICC.
// (Un WebP con metadatos los guarda en los chunks "EXIF", "XMP " e "ICCP".)

/** @param {Uint8Array} bytes */
export function chunksWebp(bytes) {
  const texto = (i, n) => String.fromCharCode(...bytes.slice(i, i + n));
  if (bytes.length < 12 || texto(0, 4) !== "RIFF" || texto(8, 4) !== "WEBP") throw new Error("No es un WebP válido (cabecera RIFF/WEBP).");
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const id = texto(pos, 4);
    const largo = vista.getUint32(pos + 4, true);
    chunks.push({ id, largo, inicio: pos + 8 });
    pos += 8 + largo + (largo % 2); // los chunks se rellenan a número par
  }
  return chunks;
}

/** Ancho y alto del WebP (VP8, VP8L o VP8X). */
export function dimensionesWebp(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (const c of chunksWebp(bytes)) {
    const p = c.inicio;
    if (c.id === "VP8X") return { ancho: 1 + (vista.getUint8(p + 4) | (vista.getUint8(p + 5) << 8) | (vista.getUint8(p + 6) << 16)), alto: 1 + (vista.getUint8(p + 7) | (vista.getUint8(p + 8) << 8) | (vista.getUint8(p + 9) << 16)) };
    if (c.id === "VP8 ") return { ancho: vista.getUint16(p + 6, true) & 0x3fff, alto: vista.getUint16(p + 8, true) & 0x3fff };
    if (c.id === "VP8L") {
      const b = vista.getUint32(p + 1, true);
      return { ancho: (b & 0x3fff) + 1, alto: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  throw new Error("El WebP no trae datos de imagen.");
}

/** Chunks de metadatos que NO deben existir en una foto publicada. */
export const CHUNKS_DE_METADATOS = ["EXIF", "XMP ", "ICCP"];

/** @returns {string[]} problemas (vacío = sin metadatos). */
export function metadatosEnWebp(bytes) {
  const problemas = [];
  for (const c of chunksWebp(bytes)) if (CHUNKS_DE_METADATOS.includes(c.id)) problemas.push(`chunk ${c.id.trim()}`);
  // Segunda mirada, por si alguien incrustó los bytes fuera de un chunk reconocido.
  const crudo = Buffer.from(bytes).toString("latin1");
  if (/Exif\0\0|MM\0\*|II\*\0/.test(crudo)) problemas.push("cabecera TIFF/Exif en los bytes");
  if (/http:\/\/ns\.adobe\.com\/xap|<x:xmpmeta/.test(crudo)) problemas.push("paquete XMP en los bytes");
  if (/GPSLatitude|GPSLongitude|GPSInfo/.test(crudo)) problemas.push("etiquetas GPS en los bytes");
  return problemas;
}
