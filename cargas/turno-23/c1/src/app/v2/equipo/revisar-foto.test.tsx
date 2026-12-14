/**
 * AWS-IA · "Revisar foto" de Publicar V2 (precisión n de S7, rellenada por la sesión AWS-IA).
 * Sin DOM en Vitest (entorno Node): la lógica va en funciones puras con fetch, conversor y portapapeles simulados, y la
 * vista se prueba con renderToStaticMarkup.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RevisarFoto, { VistaRevisarFoto } from "./RevisarFoto";
import {
  aBase64,
  copiarTexto,
  esPortadaBloqueada,
  pedirRevision,
  textoResultado,
  urlIaFoto,
  type ResultadoIA,
} from "./revisar-foto-cliente";

const URL_API = "https://abc123.execute-api.us-east-2.amazonaws.com/revisar-foto";
const perro: ResultadoIA = { inapropiada: false, especie: "perro", confianza: 99, sugerenciaAlt: "Foto de un perro" };
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: "image/jpeg" });
const webp = () => new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46])], { type: "image/webp" });

function respuestaJson(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

describe("urlIaFoto · el botón solo existe si hay VITE_IA_FOTO_URL", () => {
  it("sin variable, vacía o mal formada: null", () => {
    expect(urlIaFoto({})).toBeNull();
    expect(urlIaFoto({ VITE_IA_FOTO_URL: "" })).toBeNull();
    expect(urlIaFoto({ VITE_IA_FOTO_URL: "   " })).toBeNull();
    expect(urlIaFoto({ VITE_IA_FOTO_URL: "no es una url" })).toBeNull();
  });
  it("solo acepta https (nunca http ni otros esquemas)", () => {
    expect(urlIaFoto({ VITE_IA_FOTO_URL: "http://abc.execute-api.us-east-2.amazonaws.com/revisar-foto" })).toBeNull();
    expect(urlIaFoto({ VITE_IA_FOTO_URL: "javascript:alert(1)" })).toBeNull();
  });
  it("con una URL https válida la devuelve sin espacios", () => {
    expect(urlIaFoto({ VITE_IA_FOTO_URL: `  ${URL_API} ` })).toBe(URL_API);
  });
});

describe("textoResultado", () => {
  it("'Se ve un perro (99 %)' y 'Se ve un gato (97 %)'", () => {
    expect(textoResultado(perro)).toBe("Se ve un perro (99 %)");
    expect(textoResultado({ ...perro, especie: "gato", confianza: 97 })).toBe("Se ve un gato (97 %)");
  });
  it("otro animal u objeto: sin porcentaje y sin juicio", () => {
    expect(textoResultado({ ...perro, especie: "otro", confianza: 0 })).toBe("No parece un perro ni un gato. Revisa que la foto muestre al animal.");
  });
});

describe("aBase64", () => {
  it("convierte los bytes tal cual (sin prefijo data:)", async () => {
    expect(await aBase64(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])]))).toBe("/9j/4A==");
  });
  it("funciona con archivos más grandes que un bloque de conversión", async () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 251);
    expect(await aBase64(new Blob([bytes]))).toBe(Buffer.from(bytes).toString("base64"));
  });
});

describe("pedirRevision (fetch simulado)", () => {
  it("manda POST con JSON { imagenBase64 } de la foto ya comprimida y devuelve el resultado", async () => {
    const fetchSim = vi.fn(async () => respuestaJson(perro));
    const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: fetchSim as unknown as typeof fetch });
    expect(r).toEqual({ ok: true, resultado: perro });
    const [url, init] = fetchSim.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(URL_API);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["content-type"]).toBe("application/json");
    expect(init.credentials).toBe("omit");
    const cuerpo = JSON.parse(init.body as string);
    expect(Object.keys(cuerpo)).toEqual(["imagenBase64"]);
    expect(cuerpo.imagenBase64).toBe("/9j/4AECAw==");
  });

  it("si la foto no es JPEG (WebP del compresor) la convierte antes de enviarla", async () => {
    const fetchSim = vi.fn(async () => respuestaJson(perro));
    const convertir = vi.fn(async () => jpeg());
    await pedirRevision({ url: URL_API, foto: webp(), fetchImpl: fetchSim as unknown as typeof fetch, convertirAJpeg: convertir });
    expect(convertir).toHaveBeenCalledTimes(1);
    const cuerpo = JSON.parse((fetchSim.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(cuerpo.imagenBase64).toBe("/9j/4AECAw==");
  });

  it("una foto JPEG no se convierte", async () => {
    const convertir = vi.fn(async () => jpeg());
    await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: (async () => respuestaJson(perro)) as unknown as typeof fetch, convertirAJpeg: convertir });
    expect(convertir).not.toHaveBeenCalled();
  });

  it("error de red: mensaje amable que dice que publicar sigue funcionando, sin lanzar", async () => {
    const fetchSim = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: fetchSim as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.motivo).toBe("red");
      expect(r.mensaje).toMatch(/Puedes publicar igual/);
      expect(r.mensaje).not.toMatch(/Failed to fetch|TypeError/);
    }
  });

  it("error de conversión de la foto: también amable", async () => {
    const r = await pedirRevision({
      url: URL_API,
      foto: webp(),
      fetchImpl: (async () => respuestaJson(perro)) as unknown as typeof fetch,
      convertirAJpeg: async () => {
        throw new Error("canvas");
      },
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensaje).toMatch(/Puedes publicar igual/);
  });

  it("tiempo agotado: aborta y responde amable", async () => {
    const fetchSim = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, rechazar) => init?.signal?.addEventListener("abort", () => rechazar(new DOMException("abortado", "AbortError")))),
    );
    const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: fetchSim as unknown as typeof fetch, tiempoMaxMs: 20 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe("red");
  });

  it("400 de la API: muestra el mensaje en español de la API", async () => {
    const msg = "La foto pesa más de 1,5 MB. Usa una foto más liviana.";
    const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: (async () => respuestaJson({ mensaje: msg }, 400)) as unknown as typeof fetch });
    expect(r).toMatchObject({ ok: false, motivo: "servidor" });
    if (!r.ok) {
      expect(r.mensaje).toContain(msg);
      expect(r.mensaje).toMatch(/Puedes publicar igual/);
    }
  });

  it("429 (muchas revisiones) y 502: mensajes amables", async () => {
    for (const status of [429, 502, 500]) {
      const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: (async () => respuestaJson({ message: "Too Many Requests" }, status)) as unknown as typeof fetch });
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.mensaje).toMatch(/Puedes publicar igual/);
        expect(r.mensaje).not.toMatch(/Too Many Requests/);
      }
    }
  });

  it("respuesta con forma inesperada: error amable (no se confía en el servidor)", async () => {
    for (const cuerpo of [{}, { inapropiada: "no", especie: "perro", confianza: 9, sugerenciaAlt: "x" }, { inapropiada: false, especie: "dragon", confianza: 9, sugerenciaAlt: "x" }, null]) {
      const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: (async () => respuestaJson(cuerpo)) as unknown as typeof fetch });
      expect(r.ok).toBe(false);
    }
  });

  it("recorta la descripción sugerida a 150 caracteres", async () => {
    const larga = { ...perro, sugerenciaAlt: "a".repeat(400) };
    const r = await pedirRevision({ url: URL_API, foto: jpeg(), fetchImpl: (async () => respuestaJson(larga)) as unknown as typeof fetch });
    expect(r.ok && r.resultado.sugerenciaAlt.length).toBe(150);
  });
});

describe("copiarTexto", () => {
  it("usa el portapapeles y avisa si salió bien", async () => {
    const escribir = vi.fn(async () => {});
    expect(await copiarTexto("Foto de un perro", { writeText: escribir })).toBe(true);
    expect(escribir).toHaveBeenCalledWith("Foto de un perro");
  });
  it("sin portapapeles o si falla: false (la vista pide copiar a mano)", async () => {
    expect(await copiarTexto("x", undefined)).toBe(false);
    expect(await copiarTexto("x", { writeText: async () => Promise.reject(new Error("denegado")) })).toBe(false);
  });
});

describe("esPortadaBloqueada · la foto inapropiada no puede quedar de portada", () => {
  it("bloquea solo si la portada actual es la marcada", () => {
    expect(esPortadaBloqueada("blob:a", "blob:a")).toBe(true);
    expect(esPortadaBloqueada("blob:b", "blob:a")).toBe(false);
    expect(esPortadaBloqueada(undefined, "blob:a")).toBe(false);
    expect(esPortadaBloqueada("blob:a", null)).toBe(false);
  });
});

describe("RevisarFoto · visibilidad", () => {
  const foto = { blob: jpeg(), nombre: "portada-30kb", kb: 30 };
  it("sin VITE_IA_FOTO_URL no pinta nada", () => {
    expect(renderToStaticMarkup(<RevisarFoto foto={foto} url={null} />)).toBe("");
  });
  it("con URL pero sin foto tampoco (no hay qué revisar)", () => {
    expect(renderToStaticMarkup(<RevisarFoto foto={null} url={URL_API} />)).toBe("");
  });
  it("con URL y foto pinta el botón 'Revisar foto' y avisa que no se guarda", () => {
    const html = renderToStaticMarkup(<RevisarFoto foto={foto} url={URL_API} />);
    expect(html).toContain("Revisar foto");
    expect(html).toMatch(/no se guarda/);
  });
});

describe("VistaRevisarFoto · estados", () => {
  const base = { alt: "", alCambiarAlt: () => {}, alRevisar: () => {}, alCopiar: () => {}, copiado: null as null | "si" | "no" };

  it("cargando: botón deshabilitado y texto 'Revisando…'", () => {
    const html = renderToStaticMarkup(<VistaRevisarFoto {...base} estado={{ tipo: "cargando" }} />);
    expect(html).toContain("Revisando");
    expect(html).toContain("disabled");
  });

  it("resultado normal: 'Se ve un perro (99 %)', 'Descripción sugerida' editable y botón 'Copiar'", () => {
    const html = renderToStaticMarkup(<VistaRevisarFoto {...base} alt="Foto de un perro" estado={{ tipo: "listo", resultado: perro }} />);
    expect(html).toContain("Se ve un perro (99 %)");
    expect(html).toContain("Descripción sugerida");
    expect(html).toContain('value="Foto de un perro"');
    expect(html).not.toContain("readonly");
    expect(html).toContain("Copiar");
    expect(html).not.toContain("no se puede usar como portada");
    expect(html).not.toContain("semaforo-rojo");
  });

  it("inapropiada: aviso claro, sin rojo, sin 'rechazado' y sin ofrecer la descripción", () => {
    const html = renderToStaticMarkup(<VistaRevisarFoto {...base} estado={{ tipo: "listo", resultado: { ...perro, inapropiada: true } }} />);
    expect(html).toContain("no se puede usar como portada");
    expect(html).toMatch(/Quítala|Quita esta foto/);
    expect(html).not.toContain("semaforo-rojo");
    expect(html).not.toMatch(/rechazad/i);
    expect(html).not.toContain("Descripción sugerida");
  });

  it("error de red: mensaje amable en rojo (el único rojo) con role=alert", () => {
    const html = renderToStaticMarkup(<VistaRevisarFoto {...base} estado={{ tipo: "error", mensaje: "No pudimos revisar la foto ahora. Puedes publicar igual." }} />);
    expect(html).toContain("Puedes publicar igual");
    expect(html).toContain('role="alert"');
    expect(html).toContain("semaforo-rojo");
  });

  it("confirma el copiado, o pide copiar a mano si el navegador no deja", () => {
    const ok = renderToStaticMarkup(<VistaRevisarFoto {...base} copiado="si" alt="x" estado={{ tipo: "listo", resultado: perro }} />);
    expect(ok).toContain("Copiado");
    const no = renderToStaticMarkup(<VistaRevisarFoto {...base} copiado="no" alt="x" estado={{ tipo: "listo", resultado: perro }} />);
    expect(no).toMatch(/selecciona el texto/i);
    expect(no).not.toContain("semaforo-rojo");
  });
});
