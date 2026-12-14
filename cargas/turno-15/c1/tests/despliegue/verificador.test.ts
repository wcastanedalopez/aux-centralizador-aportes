/**
 * A3 · Prueba del verificador post-despliegue (scripts/verificar-despliegue.mjs)
 * contra un servidor local que SIMULA Amplify Hosting: aplica customHttp.yml y
 * la regla de reescritura de infra/amplify/reescrituras-spa.json. No prueba
 * Amplify en sí (eso se hace en el dominio real): prueba que el verificador
 * detecta lo que debe detectar.
 */
import { createServer, type Server } from "node:http";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos
import { headersFor, parseCustomHttp } from "../../scripts/despliegue/custom-http.mjs";
// @ts-expect-error módulo .mjs sin tipos
import { rewriteRegex } from "../../scripts/despliegue/reescrituras.mjs";
// @ts-expect-error módulo .mjs sin tipos
import { verificarDespliegue } from "../../scripts/verificar-despliegue.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const RULES = parseCustomHttp(readFileSync(join(ROOT, "customHttp.yml"), "utf8"));
const REWRITE: RegExp = rewriteRegex(JSON.parse(readFileSync(join(ROOT, "infra/amplify/reescrituras-spa.json"), "utf8"))[0].source);
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".png": "image/png", ".txt": "text/plain" };

type Opciones = { cabeceras: boolean; reglaPorDefecto404a200: boolean; swSinIgnoreVary?: boolean };

function distFicticio(o: Opciones): string {
  const dir = mkdtempSync(join(tmpdir(), "aleya-amplify-"));
  mkdirSync(join(dir, "assets"));
  mkdirSync(join(dir, "icons"));
  writeFileSync(join(dir, "index.html"), '<!doctype html><html><head><script type="module" src="/assets/index-Ab_1.js"></script></head><body><div id="root"></div></body></html>');
  writeFileSync(join(dir, "assets", "index-Ab_1.js"), 'const r=()=>import("./Publicar-Cd-2.js");const u="https://abcdefghij.supabase.co";');
  writeFileSync(join(dir, "assets", "Publicar-Cd-2.js"), "export default 1;");
  writeFileSync(
    join(dir, "sw.js"),
    `const BUILD_ID = "0123456789abcdef"; const SHELL_CACHE = "aleya-shell-" + BUILD_ID; cacheFirst(request, SHELL_CACHE${o.swSinIgnoreVary ? "" : ", { ignoreVary: true }"});`,
  );
  writeFileSync(join(dir, "manifest.json"), "{}");
  writeFileSync(join(dir, "robots.txt"), "User-agent: *");
  writeFileSync(join(dir, "icons", "icon-192.png"), "PNG");
  return dir;
}

function servidorAmplify(dir: string, o: Opciones): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const send = (file: string, status = 200) => {
      res.statusCode = status;
      res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
      if (o.cabeceras) for (const [k, hits] of Object.entries(headersFor(RULES, path) as Record<string, Array<{ value: string }>>)) res.setHeader(k, hits[0]!.value);
      if (path.startsWith("/assets/")) res.setHeader("Vary", "Origin"); // el caso que rompía el offline (PERF-01)
      res.end(readFileSync(file));
    };
    const file = join(dir, path === "/" ? "index.html" : path);
    if (path !== "/" && existsSync(file)) return send(file);
    if (path === "/" || REWRITE.test(path) || o.reglaPorDefecto404a200) return send(join(dir, "index.html"));
    res.statusCode = 404;
    res.end("Not Found");
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}` })));
}

async function correr(o: Opciones) {
  const { server, url } = await servidorAmplify(distFicticio(o), o);
  try {
    return (await verificarDespliegue(url)) as Array<{ estado: string; prueba: string; detalle: string }>;
  } finally {
    server.close();
  }
}

describe("verificar-despliegue contra un Amplify simulado", () => {
  let bien: Awaited<ReturnType<typeof correr>>;
  beforeAll(async () => {
    bien = await correr({ cabeceras: true, reglaPorDefecto404a200: false });
  });
  afterAll(() => undefined);

  it("bien configurado → ninguna FALLA", () => {
    expect(bien.filter((r) => r.estado === "FAIL")).toEqual([]);
    expect(bien.filter((r) => r.estado === "PASS").length).toBeGreaterThan(25);
  });
  it("informa el Vary del chunk de Publicar y el proyecto Supabase del build", () => {
    expect(bien.find((r) => r.prueba.startsWith("PERF-01 · Vary"))?.detalle).toMatch(/Origin/);
    expect(bien.find((r) => r.prueba === "Proyecto Supabase del build")?.detalle).toMatch(/abcdefghij\.supabase\.co/);
  });

  it("sin customHttp.yml aplicado (p. ej. el 'nuevo AWS Amplify') → FALLA la CSP y el caché", async () => {
    const r = await correr({ cabeceras: false, reglaPorDefecto404a200: false });
    const fails = r.filter((x) => x.estado === "FAIL").map((x) => x.prueba);
    expect(fails).toContain("/ · cabecera content-security-policy");
    expect(fails).toContain("/sw.js · cabecera cache-control");
  });

  it("con la regla por defecto '/<*>' 404-200 → FALLA: un archivo inexistente devuelve index.html", async () => {
    const r = await correr({ cabeceras: true, reglaPorDefecto404a200: true });
    const f = r.find((x) => x.prueba.startsWith("/assets/no-existe-a3.js"));
    expect(f?.estado).toBe("FAIL");
    expect(f?.detalle).toMatch(/404-200/);
  });

  it("si el sw.js desplegado no trae ignoreVary → FALLA PERF-01", async () => {
    const r = await correr({ cabeceras: true, reglaPorDefecto404a200: false, swSinIgnoreVary: true });
    expect(r.find((x) => x.prueba.startsWith("PERF-01 · el sw.js"))?.estado).toBe("FAIL");
  });
});
