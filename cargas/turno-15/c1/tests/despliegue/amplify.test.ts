/**
 * A3 · Despliegue en AWS Amplify Hosting.
 * Verifica, sin desplegar, los archivos que Amplify lee del repositorio
 * (customHttp.yml y amplify.yml) y la regla de reescritura de la SPA que se
 * pega en la consola (infra/amplify/reescrituras-spa.json).
 * La comprobación en vivo, después de desplegar, es scripts/verificar-despliegue.mjs.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error módulo .mjs sin tipos (compartido con el verificador en vivo)
import { headersFor, matchesPattern, parseCustomHttp } from "../../scripts/despliegue/custom-http.mjs";
import { excluidoDelPrecache } from "../../scripts/despliegue/precache.mjs";
// @ts-expect-error módulo .mjs sin tipos
import { rewriteRegex } from "../../scripts/despliegue/reescrituras.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

type Rule = { pattern: string; headers: Array<{ key: string; value: string }> };
type Hit = { pattern: string; value: string };

/** CSP vigente (la de public/_headers + la función de IA en API Gateway us-east-2, PREP-AWS). */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.execute-api.us-east-2.amazonaws.com; font-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

const SECURITY: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(self), geolocation=(), microphone=(), payment=()",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": CSP,
};

/** Rutas de la SPA declaradas en App.tsx (":id" → un UUID). */
function appRoutes(): string[] {
  const src = read("src/app/App.tsx");
  return [...src.matchAll(/path="([^"]+)"/g)]
    .map((m) => m[1]!)
    .filter((p) => p !== "*" && p !== "/")
    .map((p) => p.replace(/:[a-zA-Z]+/g, "00000000-0000-4000-8000-000000000101"));
}

/** Archivos reales que se publican (public/) y nombres típicos de Vite. */
function realFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string, base: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name), `${base}/${e.name}`);
      else files.push(`${base}/${e.name}`);
    }
  };
  walk(join(ROOT, "public"), "");
  return [...files, "/assets/index-DQ3kz9_a.js", "/assets/Publicar-DNDzRX4v.js", "/assets/index-B1x_Aq9c.css"];
}

describe("customHttp.yml (cabeceras de Amplify Hosting)", () => {
  const exists = existsSync(join(ROOT, "customHttp.yml"));

  it("existe en la raíz del repositorio", () => {
    expect(exists).toBe(true);
  });

  const rules: Rule[] = exists ? parseCustomHttp(read("customHttp.yml")) : [];
  const at = (path: string): Record<string, Hit[]> => headersFor(rules, path);
  const one = (path: string, key: string): string | undefined => {
    const hits = at(path)[key] ?? [];
    return hits.length === 1 ? hits[0]!.value : undefined;
  };

  it.each(["/", "/index.html", "/sw.js", "/manifest.json", "/assets/Publicar-DNDzRX4v.js", "/icons/icon-192.png", "/robots.txt", "/test"])(
    "las 6 cabeceras de seguridad (y la CSP vigente) aplican a %s",
    (path) => {
      for (const [k, v] of Object.entries(SECURITY)) expect(one(path, k), `${k} en ${path}`).toBe(v);
    },
  );

  it.each(["/sw.js", "/manifest.json", "/", "/index.html"])("%s sin caché (no-cache)", (path) => {
    expect(one(path, "cache-control")).toMatch(/no-cache/);
  });

  it("/sw.js además no-store (el navegador siempre ve el Service Worker nuevo)", () => {
    expect(one("/sw.js", "cache-control")).toMatch(/no-store/);
  });

  it("/assets/* (con hash) caché larga e inmutable", () => {
    expect(one("/assets/Publicar-DNDzRX4v.js", "cache-control")).toBe("public, max-age=31536000, immutable");
    expect(one("/assets/index-B1x_Aq9c.css", "cache-control")).toBe("public, max-age=31536000, immutable");
  });

  it("/icons/* (sin hash) una semana y SIN immutable", () => {
    const v = one("/icons/icon-192.png", "cache-control");
    expect(v).toBe("public, max-age=604800");
  });

  it("/historias/* (fotos sin hash) una semana y SIN immutable", () => {
    expect(one("/historias/luna-960.webp", "cache-control")).toBe("public, max-age=604800");
  });

  it("la CSP permite la función de IA (API Gateway en us-east-2) y Supabase, y nada más fuera de 'self'", () => {
    const csp = one("/", "content-security-policy")!;
    const connect = /connect-src ([^;]+)/.exec(csp)![1]!.split(" ");
    expect(connect).toEqual(["'self'", "https://*.supabase.co", "wss://*.supabase.co", "https://*.execute-api.us-east-2.amazonaws.com"]);
    expect(csp).not.toMatch(/script-src[^;]*(unsafe-eval|unsafe-inline|\*)/);
  });

  it("ningún patrón define Vary ni CORS abierto (PERF-01: Vary: Origin rompía el caché offline)", () => {
    for (const r of rules) for (const h of r.headers) expect(["vary", "access-control-allow-origin"]).not.toContain(h.key.toLowerCase());
  });

  it("ninguna cabecera llega desde dos patrones a la misma ruta (no dependemos de la precedencia, que Amplify no documenta)", () => {
    for (const path of [...realFiles(), ...appRoutes(), "/", "/index.html"]) {
      for (const [k, hits] of Object.entries(at(path))) expect(hits.length, `${k} en ${path}: ${hits.map((h) => h.pattern).join(" + ")}`).toBe(1);
    }
  });

  it("el analizador de patrones entiende los globs usados", () => {
    expect(matchesPattern("**", "/cualquier/cosa.js")).toBe(true);
    expect(matchesPattern("/assets/*", "/assets/a.js")).toBe(true);
    expect(matchesPattern("/assets/*", "/assets/sub/a.js")).toBe(false);
    expect(matchesPattern("/sw.js", "/sw.js")).toBe(true);
    expect(matchesPattern("/", "/")).toBe(true);
    expect(matchesPattern("/", "/test")).toBe(false);
  });
});

describe("amplify.yml (build en Amplify)", () => {
  const exists = existsSync(join(ROOT, "amplify.yml"));
  const yml = exists ? read("amplify.yml") : "";

  it("existe en la raíz", () => expect(exists).toBe(true));
  it("instala Node desde .node-version con nvm", () => {
    expect(yml).toMatch(/nvm install "\$\(cat \.node-version\)"/);
    expect(yml).toMatch(/nvm use "\$\(cat \.node-version\)"/);
  });
  it("npm ci con caché .npm y engine-strict (falla si Node < 22.12)", () => {
    expect(yml).toMatch(/npm ci --cache \.npm --prefer-offline --engine-strict/);
    expect(yml).toMatch(/- \.npm\/\*\*\/\*/);
  });
  it("compila con el build ESTRICTO (npm run build) y publica dist", () => {
    expect(yml).toMatch(/- npm run build\s*$/m);
    expect(yml).not.toMatch(/build:demo|--mode demo/);
    expect(yml).toMatch(/baseDirectory: dist/);
    expect(yml).toMatch(/- '\*\*\/\*'/);
  });
  it("no contiene variables VITE_* con valor ni claves (van en la consola de Amplify)", () => {
    expect(yml).not.toMatch(/VITE_[A-Z_]+\s*[:=]\s*\S/);
    expect(yml).not.toMatch(/supabase\.co|eyJ[A-Za-z0-9_-]{10,}|service_role/i);
  });
});

describe("Reescritura de la SPA (infra/amplify/reescrituras-spa.json, se pega en la consola)", () => {
  const file = "infra/amplify/reescrituras-spa.json";
  const exists = existsSync(join(ROOT, file));
  const rules: Array<{ source: string; target: string; status: string; condition: null }> = exists ? JSON.parse(read(file)) : [];

  it("existe y tiene una sola regla 200 → /index.html", () => {
    expect(exists).toBe(true);
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({ target: "/index.html", status: "200", condition: null });
  });

  const re: RegExp | null = exists ? rewriteRegex(rules[0]!.source) : null;

  it.each([...appRoutes(), "/fundacion", "/ruta/que/no/existe"])("reescribe la ruta profunda %s (no 404 al recargar)", (path) => {
    expect(re!.test(path)).toBe(true);
  });

  it("NO reescribe ningún archivo real (sw.js, manifest, íconos, robots, assets)", () => {
    for (const f of realFiles()) expect(re!.test(f), f).toBe(false);
  });
});

describe("Service Worker y fotos de historias (D-063)", () => {
  it("las fotos de /historias/ NO entran al precache; el resto del build sí", () => {
    expect(excluidoDelPrecache("/historias/luna-960.webp")).toBe(true);
    expect(excluidoDelPrecache("/historias/apolo-brazos-480.webp")).toBe(true);
    for (const f of ["/index.html", "/assets/index-ABC.js", "/icons/icon-192.png", "/manifest.json"]) expect(excluidoDelPrecache(f), f).toBe(false);
    for (const f of ["/sw.js", "/assets/a.js.map", "/robots.txt"]) expect(excluidoDelPrecache(f), f).toBe(true);
  });
  it("amplify.yml no enciende la V2: solo la variable de la consola de Amplify", () => {
    expect(read("amplify.yml")).not.toMatch(/VITE_UI_V2\s*[:=]/);
  });
});

describe("docs/DESPLIEGUE-AWS.md (PREP-AWS)", () => {
  const doc = read("docs/DESPLIEGUE-AWS.md");
  const variables = [...new Set([...(read("src/lib/entorno.ts") + read("vite.config.ts")).matchAll(/\bVITE_[A-Z0-9_]+\b/g)].map((m) => m[0]))];

  it("lista cada variable VITE_* que lee el código (y VITE_UI_V2=1 para la demo)", () => {
    expect(variables).toEqual(expect.arrayContaining(["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_DATOS_FICTICIOS", "VITE_UI_V2"]));
    for (const v of variables) expect(doc, v).toContain(`\`${v}\``);
    expect(doc).toMatch(/\| `VITE_UI_V2` \| \*\*Sí[^|]*\| `1`/);
  });

  it("pega la regla de reescritura EXACTA de infra/amplify/reescrituras-spa.json", () => {
    const json = read("infra/amplify/reescrituras-spa.json").replace(/\r\n/g, "\n").trim();
    expect(doc.replace(/\r\n/g, "\n")).toContain("```json\n" + json + "\n```");
  });

  it("no trae secretos ni URLs de Supabase con referencia de proyecto", () => {
    expect(doc).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}|postgres(ql)?:\/\/|[a-z0-9]{20}\.supabase\.co|sk_[A-Za-z0-9]{10,}/);
  });
});

describe("Cloudflare retirado", () => {
  it("public/_headers ya no existe (la única fuente de cabeceras es customHttp.yml)", () => {
    expect(existsSync(join(ROOT, "public", "_headers"))).toBe(false);
  });
});
