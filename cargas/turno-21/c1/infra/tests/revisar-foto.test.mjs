/**
 * Pruebas de la Lambda "revisar-foto" (AWS-IA).
 * Los clientes de AWS (Rekognition y Bedrock) se inyectan como dependencias simuladas: no hay red ni credenciales.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearManejador, LIMITE_BYTES, MODELO_BEDROCK } from "../src/revisar-foto.mjs";

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20];

/** Bytes de prueba con una firma de formato al inicio y el resto relleno. */
function bytes(firma, total = 64) {
  const b = Buffer.alloc(Math.max(total, firma.length), 7);
  Buffer.from(firma).copy(b, 0);
  return b;
}
const b64 = (b) => b.toString("base64");
const evento = (cuerpo, extra = {}) => ({ body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), isBase64Encoded: false, ...extra });

function dependencias({ moderacion = [], etiquetas = [], bedrockTexto = "Un perro café sentado en el pasto.", bedrockError, rekognitionError } = {}) {
  const rekognition = {
    detectModerationLabels: vi.fn(async () => {
      if (rekognitionError) throw rekognitionError;
      return { ModerationLabels: moderacion };
    }),
    detectLabels: vi.fn(async () => ({ Labels: etiquetas })),
  };
  const bedrock = {
    converse: vi.fn(async () => {
      if (bedrockError) throw bedrockError;
      return { output: { message: { role: "assistant", content: [{ text: bedrockTexto }] } } };
    }),
  };
  return { rekognition, bedrock };
}

const perro = [
  { Name: "Dog", Confidence: 99.4 },
  { Name: "Pet", Confidence: 99.4 },
];
const gato = [
  { Name: "Cat", Confidence: 97.2 },
  { Name: "Pet", Confidence: 97.2 },
];

function manejador(opciones = {}, extra = {}) {
  const deps = dependencias(opciones);
  const logs = { error: vi.fn(), info: vi.fn(), warn: vi.fn() };
  const handler = crearManejador({ ...deps, usarBedrock: false, registro: logs, ...extra });
  return { handler, ...deps, logs };
}

const salida = (r) => JSON.parse(r.body);

afterEach(() => vi.restoreAllMocks());

describe("revisar-foto · validación de la entrada (400 en español)", () => {
  it("sin cuerpo", async () => {
    const { handler, rekognition } = manejador();
    const r = await handler({});
    expect(r.statusCode).toBe(400);
    expect(salida(r).mensaje).toMatch(/Falta la foto/);
    expect(rekognition.detectLabels).not.toHaveBeenCalled();
  });

  it("JSON inválido", async () => {
    const r = await manejador().handler(evento("{no es json"));
    expect(r.statusCode).toBe(400);
    expect(salida(r).mensaje).toMatch(/Falta la foto/);
  });

  it("sin imagenBase64, vacía o que no es texto", async () => {
    const { handler } = manejador();
    for (const cuerpo of [{}, { imagenBase64: "" }, { imagenBase64: "   " }, { imagenBase64: 123 }, { imagenBase64: null }]) {
      const r = await handler(evento(cuerpo));
      expect(r.statusCode).toBe(400);
      expect(salida(r).mensaje).toMatch(/Falta la foto/);
    }
  });

  it("más de 1,5 MB: 400, y el límite exacto sí pasa", async () => {
    const { handler, rekognition } = manejador({ etiquetas: perro });
    expect(LIMITE_BYTES).toBe(1.5 * 1024 * 1024);
    const grande = await handler(evento({ imagenBase64: b64(bytes(JPEG, LIMITE_BYTES + 1)) }));
    expect(grande.statusCode).toBe(400);
    expect(salida(grande).mensaje).toMatch(/1,5 MB/);
    expect(rekognition.detectLabels).not.toHaveBeenCalled();

    const justo = await handler(evento({ imagenBase64: b64(bytes(JPEG, LIMITE_BYTES)) }));
    expect(justo.statusCode).toBe(200);
  });

  it("no es una imagen (texto, base64 inválido, PDF)", async () => {
    const { handler, rekognition } = manejador();
    const casos = [b64(Buffer.from("hola, esto no es una foto")), "esto no es base64 !!!", b64(bytes([0x25, 0x50, 0x44, 0x46, 0x2d]))];
    for (const imagenBase64 of casos) {
      const r = await handler(evento({ imagenBase64 }));
      expect(r.statusCode).toBe(400);
      expect(salida(r).mensaje).toMatch(/no es una imagen/);
    }
    expect(rekognition.detectLabels).not.toHaveBeenCalled();
  });

  it("WebP se reconoce como imagen pero Rekognition no lo admite: 400 con la razón", async () => {
    const { handler, rekognition } = manejador();
    const r = await handler(evento({ imagenBase64: b64(bytes(WEBP)) }));
    expect(r.statusCode).toBe(400);
    expect(salida(r).mensaje).toMatch(/WebP/);
    expect(salida(r).mensaje).toMatch(/JPEG o PNG/);
    expect(rekognition.detectLabels).not.toHaveBeenCalled();
  });

  it("la firma manda, no lo que diga el cliente (PNG y JPEG pasan)", async () => {
    const { handler } = manejador({ etiquetas: perro });
    expect((await handler(evento({ imagenBase64: b64(bytes(PNG)), tipo: "image/webp" }))).statusCode).toBe(200);
    expect((await handler(evento({ imagenBase64: b64(bytes(JPEG)) }))).statusCode).toBe(200);
  });

  it("acepta el prefijo data: y espacios o saltos de línea en el base64", async () => {
    const { handler, rekognition } = manejador({ etiquetas: perro });
    const foto = bytes(JPEG, 90);
    const texto = b64(foto);
    const conPrefijo = `data:image/jpeg;base64,${texto.slice(0, 20)}\n${texto.slice(20)}`;
    const r = await handler(evento({ imagenBase64: conPrefijo }));
    expect(r.statusCode).toBe(200);
    const enviado = rekognition.detectLabels.mock.calls[0][0].Image.Bytes;
    expect(Buffer.from(enviado).equals(foto)).toBe(true);
  });

  it("cuerpo en base64 de API Gateway (isBase64Encoded)", async () => {
    const { handler } = manejador({ etiquetas: perro });
    const cuerpo = Buffer.from(JSON.stringify({ imagenBase64: b64(bytes(JPEG)) })).toString("base64");
    const r = await handler({ body: cuerpo, isBase64Encoded: true });
    expect(r.statusCode).toBe(200);
  });
});

describe("revisar-foto · llamadas a Rekognition", () => {
  it("usa DetectModerationLabels (70) y DetectLabels (10 etiquetas, 80)", async () => {
    const { handler, rekognition } = manejador({ etiquetas: perro });
    await handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(rekognition.detectModerationLabels).toHaveBeenCalledTimes(1);
    expect(rekognition.detectModerationLabels.mock.calls[0][0]).toMatchObject({ MinConfidence: 70 });
    expect(rekognition.detectLabels).toHaveBeenCalledTimes(1);
    expect(rekognition.detectLabels.mock.calls[0][0]).toMatchObject({ MaxLabels: 10, MinConfidence: 80 });
  });

  it("devuelve exactamente { inapropiada, especie, confianza, sugerenciaAlt } con JSON", async () => {
    const { handler } = manejador({ etiquetas: perro });
    const r = await handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(r.statusCode).toBe(200);
    expect(r.headers["content-type"]).toMatch(/application\/json/);
    expect(Object.keys(salida(r)).sort()).toEqual(["confianza", "especie", "inapropiada", "sugerenciaAlt"]);
  });

  it("perro", async () => {
    const r = await manejador({ etiquetas: perro }).handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(salida(r)).toEqual({ inapropiada: false, especie: "perro", confianza: 99, sugerenciaAlt: "Foto de un perro" });
  });

  it("gato", async () => {
    const r = await manejador({ etiquetas: gato }).handler(evento({ imagenBase64: b64(bytes(PNG)) }));
    expect(salida(r)).toEqual({ inapropiada: false, especie: "gato", confianza: 97, sugerenciaAlt: "Foto de un gato" });
  });

  it("cachorro y gatito cuentan como perro y gato", async () => {
    const { handler: h1 } = manejador({ etiquetas: [{ Name: "Puppy", Confidence: 90 }] });
    expect(salida(await h1(evento({ imagenBase64: b64(bytes(JPEG)) }))).especie).toBe("perro");
    const { handler: h2 } = manejador({ etiquetas: [{ Name: "Kitten", Confidence: 91 }] });
    expect(salida(await h2(evento({ imagenBase64: b64(bytes(JPEG)) }))).especie).toBe("gato");
  });

  it("si salen perro y gato, gana el de mayor confianza", async () => {
    const etiquetas = [
      { Name: "Cat", Confidence: 82 },
      { Name: "Dog", Confidence: 91 },
    ];
    const r = await manejador({ etiquetas }).handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(salida(r).especie).toBe("perro");
    expect(salida(r).confianza).toBe(91);
  });

  it("otro animal u objeto: especie 'otro', confianza 0 y texto genérico", async () => {
    const etiquetas = [{ Name: "Horse", Confidence: 98 }];
    const r = await manejador({ etiquetas }).handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(salida(r)).toEqual({ inapropiada: false, especie: "otro", confianza: 0, sugerenciaAlt: "Foto de un animal" });
    const vacio = await manejador({ etiquetas: [] }).handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(salida(vacio).especie).toBe("otro");
  });

  it("imagen inapropiada: lo marca, no pide texto a Bedrock", async () => {
    const { handler, bedrock } = manejador(
      { moderacion: [{ Name: "Explicit Nudity", Confidence: 88 }], etiquetas: perro },
      { usarBedrock: true },
    );
    const r = await handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(salida(r).inapropiada).toBe(true);
    expect(salida(r).sugerenciaAlt).toBe("Foto de un perro");
    expect(bedrock.converse).not.toHaveBeenCalled();
  });

  it("si Rekognition falla: 502 amable en español, sin detalles internos", async () => {
    const { handler, logs } = manejador({ rekognitionError: Object.assign(new Error("AccessDenied: arn:secreto"), { name: "AccessDeniedException" }) });
    const r = await handler(evento({ imagenBase64: b64(bytes(JPEG)) }));
    expect(r.statusCode).toBe(502);
    expect(salida(r).mensaje).toMatch(/No pudimos revisar la foto/);
    expect(r.body).not.toMatch(/arn:secreto|AccessDenied/);
    expect(logs.error).toHaveBeenCalled();
  });
});

describe("revisar-foto · texto alternativo (sugerenciaAlt)", () => {
  const foto = () => evento({ imagenBase64: b64(bytes(JPEG)) });

  it("con UsarBedrock apagado no llama a Bedrock", async () => {
    const { handler, bedrock } = manejador({ etiquetas: perro });
    await handler(foto());
    expect(bedrock.converse).not.toHaveBeenCalled();
  });

  it("con UsarBedrock=true usa Nova Lite vía Converse con la imagen y pide español", async () => {
    const { handler, bedrock } = manejador({ etiquetas: perro }, { usarBedrock: true });
    const r = await handler(foto());
    expect(salida(r).sugerenciaAlt).toBe("Un perro café sentado en el pasto.");
    expect(bedrock.converse).toHaveBeenCalledTimes(1);
    const p = bedrock.converse.mock.calls[0][0];
    expect(p.modelId).toBe("us.amazon.nova-lite-v1:0");
    expect(MODELO_BEDROCK).toBe("us.amazon.nova-lite-v1:0");
    const contenido = p.messages[0].content;
    expect(contenido[0].image.format).toBe("jpeg");
    expect(Buffer.from(contenido[0].image.source.bytes).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(contenido.find((c) => c.text).text).toMatch(/español/);
    expect(contenido.find((c) => c.text).text).toMatch(/150/);
  });

  it("formato png para fotos PNG", async () => {
    const { handler, bedrock } = manejador({ etiquetas: gato }, { usarBedrock: true });
    await handler(evento({ imagenBase64: b64(bytes(PNG)) }));
    expect(bedrock.converse.mock.calls[0][0].messages[0].content[0].image.format).toBe("png");
  });

  it("recorta a 150 caracteres como máximo y limpia saltos de línea y comillas", async () => {
    const largo = `"${"Un perro muy grande y peludo descansando bajo un árbol. ".repeat(6)}"\n`;
    const { handler } = manejador({ etiquetas: perro, bedrockTexto: largo }, { usarBedrock: true });
    const alt = salida(await handler(foto())).sugerenciaAlt;
    expect(alt.length).toBeLessThanOrEqual(150);
    expect(alt.length).toBeGreaterThan(20);
    expect(alt).not.toMatch(/["\n]/);
  });

  it("si Bedrock falla, devuelve la plantilla", async () => {
    const { handler, logs } = manejador({ etiquetas: gato, bedrockError: new Error("ThrottlingException") }, { usarBedrock: true });
    const r = await handler(foto());
    expect(r.statusCode).toBe(200);
    expect(salida(r).sugerenciaAlt).toBe("Foto de un gato");
    expect(logs.warn).toHaveBeenCalled();
  });

  it("si Bedrock responde vacío o sin texto, devuelve la plantilla", async () => {
    const { handler } = manejador({ etiquetas: perro, bedrockTexto: "   " }, { usarBedrock: true });
    expect(salida(await handler(foto())).sugerenciaAlt).toBe("Foto de un perro");
  });

  it("si Bedrock tarda demasiado, devuelve la plantilla (no agota el tiempo de la Lambda)", async () => {
    const deps = dependencias({ etiquetas: perro });
    deps.bedrock.converse = vi.fn(() => new Promise(() => {}));
    const handler = crearManejador({ ...deps, usarBedrock: true, tiempoBedrockMs: 15, registro: { error() {}, warn() {}, info() {} } });
    const r = await handler(foto());
    expect(salida(r).sugerenciaAlt).toBe("Foto de un perro");
  });

  it("especie 'otro' usa 'Foto de un animal' si no hay Bedrock", async () => {
    const r = await manejador({ etiquetas: [{ Name: "Bird", Confidence: 95 }] }).handler(foto());
    expect(salida(r).sugerenciaAlt).toBe("Foto de un animal");
  });

  it("la bandera se lee del entorno (USAR_BEDROCK) en cada invocación si no se inyecta", async () => {
    const deps = dependencias({ etiquetas: perro });
    const handler = crearManejador({ ...deps, registro: { error() {}, warn() {}, info() {} } });
    vi.stubEnv("USAR_BEDROCK", "true");
    await handler(foto());
    expect(deps.bedrock.converse).toHaveBeenCalledTimes(1);
    vi.stubEnv("USAR_BEDROCK", "false");
    await handler(foto());
    expect(deps.bedrock.converse).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });
});

describe("revisar-foto · privacidad: nunca guarda ni registra la imagen", () => {
  it("ningún registro contiene la imagen ni el cuerpo, ni en éxito ni en error", async () => {
    const espiar = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const foto = bytes(JPEG, 400);
    const texto = b64(foto);
    // Éxito, fallo de Rekognition y fallo de Bedrock, usando el registro por omisión (console).
    const exito = dependencias({ etiquetas: perro });
    await crearManejador({ ...exito, usarBedrock: true })(evento({ imagenBase64: texto }));
    const falloR = dependencias({ rekognitionError: new Error(`fallo con ${texto}`) });
    await crearManejador({ ...falloR, usarBedrock: false })(evento({ imagenBase64: texto }));
    const falloB = dependencias({ etiquetas: perro, bedrockError: new Error(`fallo con ${texto}`) });
    await crearManejador({ ...falloB, usarBedrock: true })(evento({ imagenBase64: texto }));
    await crearManejador({ ...exito, usarBedrock: false })(evento({ imagenBase64: "no es una foto" }));

    const todo = espiar.flatMap((s) => s.mock.calls.flat().map((a) => (typeof a === "string" ? a : JSON.stringify(a)))).join("\n");
    expect(todo).not.toContain(texto.slice(0, 40));
    expect(todo).not.toContain("imagenBase64");
  });

  it("el código fuente no escribe en disco ni en S3", async () => {
    const { readFileSync } = await import("node:fs");
    const fuente = readFileSync(new URL("../src/revisar-foto.mjs", import.meta.url), "utf8");
    expect(fuente).not.toMatch(/node:fs|writeFile|client-s3|PutObject|DynamoDB/);
  });
});
