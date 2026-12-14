/**
 * Lambda "revisar-foto" · Aleya (sesión AWS-IA).
 *
 * Recibe POST { imagenBase64 } con la foto YA comprimida por la app y responde
 *   { inapropiada: boolean, especie: "perro" | "gato" | "otro", confianza: 0-100, sugerenciaAlt: string }.
 *
 * Privacidad: la imagen vive solo en memoria durante la invocación. NUNCA se guarda (ni disco, ni S3, ni base de datos)
 * y NUNCA se escribe en los registros: solo se registra el NOMBRE del error, jamás su mensaje (podría traer datos).
 *
 * Sin dependencias empaquetadas: @aws-sdk/client-rekognition y @aws-sdk/client-bedrock-runtime ya vienen en el runtime
 * de Node.js 22 de Lambda. Se cargan de forma perezosa; las pruebas inyectan clientes simulados y no los necesitan.
 */

/** Límite de la foto ya decodificada: 1,5 MB. */
export const LIMITE_BYTES = 1.5 * 1024 * 1024;
/** Perfil de inferencia de Amazon Nova Lite (el IAM de infra/template.yaml solo permite este y su modelo base). */
export const MODELO_BEDROCK = "us.amazon.nova-lite-v1:0";

const CONF_MODERACION = 70;
const MAX_ETIQUETAS = 10;
const CONF_ETIQUETAS = 80;
const MAX_ALT = 150;
const TIEMPO_BEDROCK_MS = 5000;

const ETIQUETAS_PERRO = new Set(["dog", "puppy", "canine"]);
const ETIQUETAS_GATO = new Set(["cat", "kitten", "feline"]);

const PLANTILLAS = { perro: "Foto de un perro", gato: "Foto de un gato", otro: "Foto de un animal" };

const MSG = {
  falta: "Falta la foto. Envía un JSON con el campo imagenBase64.",
  grande: "La foto pesa más de 1,5 MB. Usa una foto más liviana.",
  noImagen: "El archivo no es una imagen. Envía una foto en formato JPEG o PNG.",
  webp: "La foto está en formato WebP, que la revisión no admite. Envía una foto en JPEG o PNG.",
  fallo: "No pudimos revisar la foto ahora. Intenta de nuevo en un momento.",
};

function respuesta(statusCode, cuerpo) {
  return { statusCode, headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify(cuerpo) };
}
const error400 = (mensaje) => respuesta(400, { mensaje });

/** Firma de bytes (no se confía en lo que declare el cliente). Rekognition solo admite JPEG y PNG. */
export function detectarFormato(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/** Lee el cuerpo JSON del evento de la HTTP API (formato 2.0). Devuelve el texto base64 limpio o null. */
function extraerBase64(evento) {
  let crudo = evento?.body;
  if (typeof crudo !== "string" || crudo.length === 0) return null;
  if (evento.isBase64Encoded) crudo = Buffer.from(crudo, "base64").toString("utf8");
  let datos;
  try {
    datos = JSON.parse(crudo);
  } catch {
    return null;
  }
  const valor = datos && typeof datos === "object" ? datos.imagenBase64 : null;
  if (typeof valor !== "string") return null;
  const limpio = valor.replace(/^\s*data:[^,]*,/i, "").replace(/\s+/g, "");
  return limpio.length > 0 ? limpio : null;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function bytesDecodificados(base64) {
  const relleno = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - relleno;
}

function elegirEspecie(etiquetas) {
  let mejor = { especie: "otro", confianza: 0 };
  for (const e of etiquetas ?? []) {
    const nombre = String(e?.Name ?? "").toLowerCase();
    const confianza = Number(e?.Confidence ?? 0);
    const especie = ETIQUETAS_PERRO.has(nombre) ? "perro" : ETIQUETAS_GATO.has(nombre) ? "gato" : null;
    if (especie && confianza > mejor.confianza) mejor = { especie, confianza };
  }
  return { especie: mejor.especie, confianza: Math.round(mejor.confianza) };
}

function limpiarTexto(texto) {
  let t = String(texto ?? "")
    .replace(/\s+/g, " ")
    .replace(/["“”«»]/g, "")
    .trim();
  if (t.length > MAX_ALT) {
    const corte = t.slice(0, MAX_ALT - 1);
    const espacio = corte.lastIndexOf(" ");
    t = `${(espacio > 60 ? corte.slice(0, espacio) : corte).trimEnd()}…`;
  }
  return t;
}

function conLimite(promesa, ms) {
  let temporizador;
  const limite = new Promise((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new Error("tiempo agotado")), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

async function describirConBedrock(bedrock, bytes, formato, tiempoMs) {
  const salida = await conLimite(
    bedrock.converse({
      modelId: MODELO_BEDROCK,
      messages: [
        {
          role: "user",
          content: [
            { image: { format: formato, source: { bytes } } },
            {
              text:
                "Describe en una sola frase en español, de máximo 150 caracteres, al animal de la foto (especie, color y qué hace), " +
                "para usarla como texto alternativo. Responde solo con la frase, sin comillas.",
            },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 120, temperature: 0.2 },
    }),
    tiempoMs,
  );
  const partes = salida?.output?.message?.content ?? [];
  return limpiarTexto(partes.map((p) => p?.text ?? "").join(" "));
}

/** Clientes reales del SDK v3 (incluido en el runtime). Solo se crean si no se inyectan. */
function clientesReales() {
  let rek = null;
  let bed = null;
  return {
    rekognition: {
      async detectModerationLabels(p) {
        const m = await import("@aws-sdk/client-rekognition");
        rek ??= new m.RekognitionClient({});
        return rek.send(new m.DetectModerationLabelsCommand(p));
      },
      async detectLabels(p) {
        const m = await import("@aws-sdk/client-rekognition");
        rek ??= new m.RekognitionClient({});
        return rek.send(new m.DetectLabelsCommand(p));
      },
    },
    bedrock: {
      async converse(p) {
        const m = await import("@aws-sdk/client-bedrock-runtime");
        bed ??= new m.BedrockRuntimeClient({});
        return bed.send(new m.ConverseCommand(p));
      },
    },
  };
}

/**
 * Fábrica del manejador. Todo lo externo se inyecta (clientes de AWS, bandera, registro, tiempo máximo de Bedrock).
 * @param {{ rekognition?: object, bedrock?: object, usarBedrock?: boolean, registro?: Console, tiempoBedrockMs?: number }} dependencias
 */
export function crearManejador(dependencias = {}) {
  const reales = dependencias.rekognition && dependencias.bedrock ? null : clientesReales();
  const rekognition = dependencias.rekognition ?? reales.rekognition;
  const bedrock = dependencias.bedrock ?? reales.bedrock;
  const registro = dependencias.registro ?? console;
  const tiempoBedrockMs = dependencias.tiempoBedrockMs ?? TIEMPO_BEDROCK_MS;
  const usarBedrock = () => (typeof dependencias.usarBedrock === "boolean" ? dependencias.usarBedrock : process.env.USAR_BEDROCK === "true");

  return async function handler(evento) {
    const base64 = extraerBase64(evento);
    if (!base64) return error400(MSG.falta);

    if (bytesDecodificados(base64) > LIMITE_BYTES) return error400(MSG.grande);
    if (!BASE64.test(base64) || base64.length % 4 === 1) return error400(MSG.noImagen);

    const bytes = Buffer.from(base64, "base64");
    if (bytes.length > LIMITE_BYTES) return error400(MSG.grande);
    const formato = detectarFormato(bytes);
    if (!formato) return error400(MSG.noImagen);
    if (formato === "webp") return error400(MSG.webp);

    let moderacion;
    let etiquetas;
    try {
      const imagen = { Bytes: bytes };
      [moderacion, etiquetas] = await Promise.all([
        rekognition.detectModerationLabels({ Image: imagen, MinConfidence: CONF_MODERACION }),
        rekognition.detectLabels({ Image: imagen, MaxLabels: MAX_ETIQUETAS, MinConfidence: CONF_ETIQUETAS }),
      ]);
    } catch (err) {
      registro.error("revisar-foto: falló Rekognition", err?.name ?? "Error");
      return respuesta(502, { mensaje: MSG.fallo });
    }

    const inapropiada = (moderacion?.ModerationLabels ?? []).length > 0;
    const { especie, confianza } = elegirEspecie(etiquetas?.Labels);

    let sugerenciaAlt = PLANTILLAS[especie];
    if (!inapropiada && usarBedrock()) {
      try {
        const frase = await describirConBedrock(bedrock, bytes, formato, tiempoBedrockMs);
        if (frase) sugerenciaAlt = frase;
      } catch (err) {
        registro.warn("revisar-foto: Bedrock no respondió, se usa la plantilla", err?.name ?? "Error");
      }
    }

    return respuesta(200, { inapropiada, especie, confianza, sugerenciaAlt });
  };
}

/** Punto de entrada de Lambda (Handler: revisar-foto.handler). */
export const handler = crearManejador();
