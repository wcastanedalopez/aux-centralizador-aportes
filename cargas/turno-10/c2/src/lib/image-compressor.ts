/**
 * ============================================================================
 *  COMPRESOR EXTREMO DE FOTOS (< 38 KB) SEGURO EN MEMORIA
 * ============================================================================
 *  Pensado para Android de gama baja (2 GB de RAM) en Riohacha y para iPhone.
 *
 *  Correcciones frente a la versión anterior (auditoría):
 *  1. Safari/iOS NO codifica WebP en <canvas>: toBlob('image/webp') devuelve
 *     PNG en silencio. El código viejo lo nombraba ".webp" con un PNG de
 *     300 KB adentro. Aquí detectamos el formato real y usamos JPEG si hace
 *     falta (el bucket acepta image/webp e image/jpeg).
 *  2. Decodificar una foto de 12 MP ocupa ~48 MB de RAM. Usamos
 *     createImageBitmap con resizeWidth (decodificación reducida) cuando el
 *     navegador lo soporta, y procesamos UNA foto a la vez.
 *  3. Se liberan bitmaps y canvas (width = 0) para que el recolector de
 *     basura recupere memoria entre fotos.
 *  4. No crea object URLs: quien muestre la vista previa debe revocarlas
 *     (ver hook useObjectUrl en src/components/ui/useObjectUrl.ts).
 *  5. Búsqueda binaria de calidad (≤ 7 codificaciones) en vez de pasos fijos.
 * ============================================================================
 */

export interface CompressedPhoto {
  blob: Blob;
  mime: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
  width: number;
  height: number;
  originalKB: number;
  compressedKB: number;
  savingsPercent: number;
  /** Miniatura borrosa JPEG en base64 (~300-900 caracteres) para carga instantánea. */
  lqip: string;
  processingMs: number;
}

export interface CompressionOptions {
  maxDimension?: number;
  targetMaxKB?: number;
  minQuality?: number;
}

const MAX_INPUT_BYTES = 30 * 1024 * 1024;

let webpSupportPromise: Promise<boolean> | null = null;

/** Detecta UNA vez si el navegador sabe codificar WebP desde un canvas. */
export function canEncodeWebP(): Promise<boolean> {
  if (!webpSupportPromise) {
    webpSupportPromise = new Promise<boolean>((resolve) => {
      try {
        const c = document.createElement("canvas");
        c.width = 2;
        c.height = 2;
        c.toBlob((b) => {
          c.width = 0;
          resolve(Boolean(b && b.type === "image/webp"));
        }, "image/webp", 0.8);
      } catch {
        resolve(false);
      }
    });
  }
  return webpSupportPromise;
}

function toBlobAsync(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));
}

async function decodeReduced(file: Blob, maxDimension: number): Promise<ImageBitmap> {
  // Primer intento: decodificación reducida (ahorra hasta 90% de RAM en Chrome Android).
  try {
    return await createImageBitmap(file, {
      resizeWidth: maxDimension * 2,
      resizeQuality: "medium",
      imageOrientation: "from-image",
    });
  } catch {
    // Safari antiguo no soporta las opciones: decodificación completa.
    return await createImageBitmap(file);
  }
}

function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= max && h <= max) return { width: w, height: h };
  const ratio = w > h ? max / w : max / h;
  return { width: Math.max(1, Math.round(w * ratio)), height: Math.max(1, Math.round(h * ratio)) };
}

export async function compressPetPhoto(input: File | Blob, options: CompressionOptions = {}): Promise<CompressedPhoto> {
  const start = performance.now();
  const maxDimension = options.maxDimension ?? 840;
  const targetBytes = (options.targetMaxKB ?? 38) * 1024;
  const minQuality = options.minQuality ?? 0.38;

  if (!input.type.startsWith("image/")) throw new Error("El archivo no es una imagen. Toma o elige una foto.");
  if (input.size > MAX_INPUT_BYTES) throw new Error("La foto pesa más de 30 MB. Elige otra o tómala de nuevo.");

  const useWebP = await canEncodeWebP();
  const mime: CompressedPhoto["mime"] = useWebP ? "image/webp" : "image/jpeg";

  const bitmap = await decodeReduced(input, maxDimension);
  let { width, height } = fitWithin(bitmap.width, bitmap.height, maxDimension);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    bitmap.close();
    throw new Error("Este celular no permitió procesar la imagen. Intenta de nuevo.");
  }

  // LQIP: miniatura de 16 px de ancho.
  const tiny = document.createElement("canvas");
  tiny.width = 16;
  tiny.height = Math.max(8, Math.round((16 * height) / width));
  const tinyCtx = tiny.getContext("2d");
  let lqip = "";
  if (tinyCtx) {
    tinyCtx.drawImage(bitmap, 0, 0, tiny.width, tiny.height);
    lqip = tiny.toDataURL("image/jpeg", 0.5);
  }
  tiny.width = 0;
  tiny.height = 0;

  let best: Blob | null = null;
  // Hasta 3 escalas: si con calidad mínima no cabe, se reduce 15% y se repite.
  for (let scaleStep = 0; scaleStep < 3 && !best; scaleStep++) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);

    let lo = minQuality;
    let hi = 0.86;
    let fitting: Blob | null = null;
    const first = await toBlobAsync(canvas, mime, hi);
    if (first && first.size <= targetBytes) fitting = first;
    for (let i = 0; i < 6 && !fitting; i++) {
      const q = (lo + hi) / 2;
      const candidate = await toBlobAsync(canvas, mime, q);
      if (!candidate) break;
      if (candidate.size <= targetBytes) {
        fitting = candidate;
        lo = q;
      } else hi = q;
    }
    if (!fitting) {
      const floor = await toBlobAsync(canvas, mime, minQuality);
      if (floor && floor.size <= targetBytes) fitting = floor;
    }
    if (fitting) best = fitting;
    else {
      width = Math.round(width * 0.85);
      height = Math.round(height * 0.85);
    }
  }

  bitmap.close();
  const finalWidth = canvas.width;
  const finalHeight = canvas.height;

  if (!best) {
    // Último recurso: la calidad mínima a la última escala (puede pasar de 38 KB en fotos con mucho detalle).
    best = await toBlobAsync(canvas, mime, minQuality);
  }
  canvas.width = 0;
  canvas.height = 0;

  if (!best || best.size === 0) throw new Error("No se pudo codificar la foto. Intenta con otra imagen.");
  if (best.type && best.type !== mime) {
    throw new Error("El navegador generó un formato inesperado. Actualiza el navegador o usa Chrome.");
  }

  const originalKB = Math.round((input.size / 1024) * 10) / 10;
  const compressedKB = Math.round((best.size / 1024) * 10) / 10;
  return {
    blob: best,
    mime,
    extension: mime === "image/webp" ? "webp" : "jpg",
    width: finalWidth,
    height: finalHeight,
    originalKB,
    compressedKB,
    savingsPercent: originalKB > 0 ? Math.max(0, Math.round(((originalKB - compressedKB) / originalKB) * 1000) / 10) : 0,
    lqip,
    processingMs: Math.round(performance.now() - start),
  };
}

/** Comprime varias fotos EN SERIE (nunca en paralelo: protege la RAM). */
export async function compressPhotosSequentially(
  files: File[],
  onProgress?: (done: number, total: number) => void,
  options?: CompressionOptions,
): Promise<{ ok: CompressedPhoto[]; errors: string[] }> {
  const ok: CompressedPhoto[] = [];
  const errors: string[] = [];
  for (let i = 0; i < files.length; i++) {
    try {
      ok.push(await compressPetPhoto(files[i]!, options));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "No se pudo procesar una foto.");
    }
    onProgress?.(i + 1, files.length);
    // Cede el hilo para que la pantalla no se congele en celulares lentos.
    await new Promise((r) => setTimeout(r, 0));
  }
  return { ok, errors };
}
