/**
 * Cliente de "Revisar foto" (AWS-IA). ÚNICO archivo de la zona del equipo que hace una llamada de red.
 * Habla con la API de infra/template.yaml (POST { imagenBase64 } → { inapropiada, especie, confianza, sugerenciaAlt }).
 * - La dirección sale de VITE_IA_FOTO_URL; sin ella el botón no existe. Solo se aceptan URL https.
 * - Envía la foto YA comprimida por la app. La revisión solo admite JPEG o PNG; el compresor suele producir WebP, así que
 *   una foto que no es JPEG se re-codifica a JPEG en el navegador antes de enviarla (D-081).
 * - Nunca lanza: devuelve { ok:false, mensaje } con un texto amable. Publicar no depende de este módulo.
 * - No guarda nada (ni resultado ni foto) y no escribe en la consola.
 */

export interface ResultadoIA {
  inapropiada: boolean;
  especie: "perro" | "gato" | "otro";
  /** 0–100. En "otro" vale 0. */
  confianza: number;
  sugerenciaAlt: string;
}

export type RespuestaRevision =
  | { ok: true; resultado: ResultadoIA }
  | { ok: false; motivo: "red" | "servidor" | "respuesta"; mensaje: string };

export const MAX_ALT = 150;
const TIEMPO_MAX_MS = 15000;
const AMABLE = "No pudimos revisar la foto ahora. Puedes publicar igual.";

/** Dirección de la API de revisión (VITE_IA_FOTO_URL), o null si no existe o no es https. */
export function urlIaFoto(env: { VITE_IA_FOTO_URL?: string } = import.meta.env): string | null {
  const crudo = typeof env.VITE_IA_FOTO_URL === "string" ? env.VITE_IA_FOTO_URL.trim() : "";
  if (!crudo) return null;
  try {
    return new URL(crudo).protocol === "https:" ? crudo : null;
  } catch {
    return null;
  }
}

export function textoResultado(r: ResultadoIA): string {
  if (r.especie === "perro") return `Se ve un perro (${r.confianza} %)`;
  if (r.especie === "gato") return `Se ve un gato (${r.confianza} %)`;
  return "No parece un perro ni un gato. Revisa que la foto muestre al animal.";
}

/** Bytes de un Blob en base64, sin prefijo data:. Por bloques para no desbordar la pila en fotos grandes. */
export async function aBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

/** Re-codifica una imagen a JPEG con un canvas (solo navegador). Sin cambiar de tamaño: la foto ya viene comprimida. */
export async function rasterizarAJpeg(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("sin canvas");
    ctx.fillStyle = "white"; // fondo blanco: JPEG no tiene transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    const salida = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    canvas.width = 0;
    if (!salida || salida.type !== "image/jpeg") throw new Error("sin jpeg");
    return salida;
  } finally {
    bitmap.close();
  }
}

function esResultado(x: unknown): x is ResultadoIA {
  if (!x || typeof x !== "object") return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r.inapropiada === "boolean" &&
    (r.especie === "perro" || r.especie === "gato" || r.especie === "otro") &&
    typeof r.confianza === "number" &&
    Number.isFinite(r.confianza) &&
    typeof r.sugerenciaAlt === "string"
  );
}

export interface PedirRevisionOpciones {
  url: string;
  foto: Blob;
  fetchImpl?: typeof fetch;
  convertirAJpeg?: (b: Blob) => Promise<Blob>;
  tiempoMaxMs?: number;
}

export async function pedirRevision({ url, foto, fetchImpl, convertirAJpeg = rasterizarAJpeg, tiempoMaxMs = TIEMPO_MAX_MS }: PedirRevisionOpciones): Promise<RespuestaRevision> {
  const llamar = fetchImpl ?? fetch;
  let imagenBase64: string;
  try {
    const listo = foto.type === "image/jpeg" ? foto : await convertirAJpeg(foto);
    imagenBase64 = await aBase64(listo);
  } catch {
    return { ok: false, motivo: "respuesta", mensaje: AMABLE };
  }

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), tiempoMaxMs);
  try {
    const r = await llamar(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ imagenBase64 }),
      credentials: "omit",
      signal: control.signal,
    });
    let cuerpo: unknown = null;
    try {
      cuerpo = await r.json();
    } catch {
      cuerpo = null;
    }
    if (!r.ok) {
      const msg = r.status === 400 && cuerpo && typeof (cuerpo as { mensaje?: unknown }).mensaje === "string" ? (cuerpo as { mensaje: string }).mensaje : "";
      return { ok: false, motivo: "servidor", mensaje: msg ? `${msg} Puedes publicar igual.` : AMABLE };
    }
    if (!esResultado(cuerpo)) return { ok: false, motivo: "respuesta", mensaje: AMABLE };
    return { ok: true, resultado: { ...cuerpo, sugerenciaAlt: cuerpo.sugerenciaAlt.slice(0, MAX_ALT) } };
  } catch {
    return { ok: false, motivo: "red", mensaje: "No pudimos conectar para revisar la foto. Revisa tu señal. Puedes publicar igual." };
  } finally {
    clearTimeout(temporizador);
  }
}

/** Copia al portapapeles. Devuelve false si el navegador no lo permite (la vista pide copiar a mano). */
export async function copiarTexto(texto: string, portapapeles: Pick<Clipboard, "writeText"> | undefined = typeof navigator === "undefined" ? undefined : navigator.clipboard): Promise<boolean> {
  if (!portapapeles) return false;
  try {
    await portapapeles.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** La foto que el servicio marcó como inapropiada no puede quedar de portada. */
export function esPortadaBloqueada(portada: string | undefined, marcada: string | null): boolean {
  return Boolean(portada) && portada === marcada;
}
