// =============================================================================
//  VERIFICADOR POST-DESPLIEGUE (A3 · AWS Amplify Hosting). Sin dependencias.
//  Comprueba EN VIVO lo que las pruebas locales no pueden ver:
//   1. Cabeceras de seguridad y CSP (las de customHttp.yml) en la respuesta real.
//   2. Rutas profundas de la SPA → 200 con index.html (no 404 al recargar).
//   3. sw.js, manifest, íconos y assets → el ARCHIVO real (no index.html), con su caché.
//   4. Un archivo inexistente → 404 (no index.html con 200).
//   5. PERF-01: el chunk de Publicar con "Origin" (como un import() real):
//      caché inmutable; informa "Vary"; y el sw.js desplegado trae ignoreVary.
//   6. A qué Supabase apunta el build (debe ser el proyecto DEMO).
//
//  Uso:  npm run verificar:despliegue -- https://main.d1234abcd.amplifyapp.com
//  Sale con código 1 si algo FALLA. "INFO" = dato para anotar, no es error.
// =============================================================================
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { headersFor, parseCustomHttp } from "./despliegue/custom-http.mjs";

const DEEP_ROUTES = ["/test", "/catalogo", "/publicar", "/contrato", "/escudo", "/panel", "/mascota/00000000-0000-4000-8000-000000000101", "/fundacion"];

/** @returns {Promise<Array<{estado: "PASS"|"FAIL"|"INFO", prueba: string, detalle: string}>>} */
export async function verificarDespliegue(baseUrl, { customHttpText, fetchImpl = fetch } = {}) {
  const base = baseUrl.replace(/\/+$/, "");
  const rules = parseCustomHttp(customHttpText ?? readFileSync(fileURLToPath(new URL("../customHttp.yml", import.meta.url)), "utf8"));
  const out = [];
  const add = (estado, prueba, detalle = "") => out.push({ estado, prueba, detalle });
  const check = (ok, prueba, detalle = "") => add(ok ? "PASS" : "FAIL", prueba, detalle);
  const get = async (path, headers = {}) => {
    const res = await fetchImpl(base + path, { redirect: "manual", headers: { "User-Agent": "aleya-verificador/1", ...headers } });
    const body = await res.text();
    return { status: res.status, h: (k) => res.headers.get(k), body };
  };
  const isHtml = (r) => /text\/html/i.test(r.h("content-type") ?? "") || /^\s*<!doctype html/i.test(r.body);
  /** Compara las cabeceras esperadas por customHttp.yml para `path` con la respuesta real. */
  const expectHeaders = (r, path, keys) => {
    const expected = headersFor(rules, path);
    for (const k of keys ?? Object.keys(expected)) {
      const want = expected[k]?.[0]?.value;
      if (!want) continue;
      const got = r.h(k);
      check(got !== null && got.trim() === want.trim(), `${path} · cabecera ${k}`, got === null ? "AUSENTE (¿customHttp.yml no se aplicó? ¿la app es 'Amplify Hosting'?)" : got === want ? "" : `recibido: ${got}`);
    }
  };

  // 1) Raíz: HTML + seguridad + no-cache
  const root = await get("/");
  check(root.status === 200 && isHtml(root), "/ responde 200 con index.html", `HTTP ${root.status}`);
  expectHeaders(root, "/");

  // 2) Rutas profundas → index.html (reescritura 200)
  for (const path of DEEP_ROUTES) {
    const r = await get(path);
    check(r.status === 200 && isHtml(r) && r.body.includes('id="root"'), `${path} → 200 con index.html (reescritura de la SPA)`, `HTTP ${r.status} · ${r.h("content-type")}`);
    if (path === "/test") {
      expectHeaders(r, path, ["content-security-policy", "x-frame-options"]);
      add("INFO", `${path} · cache-control`, r.h("cache-control") ?? "(sin cabecera)");
    }
  }

  // 3) Archivos reales: NO deben reescribirse a index.html
  const sw = await get("/sw.js");
  check(sw.status === 200 && !isHtml(sw) && /javascript/i.test(sw.h("content-type") ?? ""), "/sw.js es el Service Worker (no index.html)", `HTTP ${sw.status} · ${sw.h("content-type")}`);
  check(sw.body.includes("aleya-shell-") && !sw.body.includes("__ALEYA_BUILD_ID__"), "/sw.js estampado con BUILD_ID y precache (vite.config.ts)");
  check(/ignoreVary:\s*true/.test(sw.body), "PERF-01 · el sw.js desplegado usa ignoreVary en /assets/ e /icons/");
  expectHeaders(sw, "/sw.js", ["cache-control"]);

  const man = await get("/manifest.json");
  check(man.status === 200 && !isHtml(man) && /json/i.test(man.h("content-type") ?? ""), "/manifest.json es JSON (no index.html)", `HTTP ${man.status} · ${man.h("content-type")}`);
  expectHeaders(man, "/manifest.json", ["cache-control"]);

  const icon = await get("/icons/icon-192.png");
  check(icon.status === 200 && /image\/png/i.test(icon.h("content-type") ?? ""), "/icons/icon-192.png es una imagen", `HTTP ${icon.status} · ${icon.h("content-type")}`);
  expectHeaders(icon, "/icons/icon-192.png", ["cache-control"]);

  const robots = await get("/robots.txt");
  check(robots.status === 200 && !isHtml(robots), "/robots.txt es el archivo real", `HTTP ${robots.status}`);

  // 4) Inexistentes → 404 (si da 200 con HTML, la regla por defecto "/<*> 404-200" sigue activa)
  for (const path of ["/icons/no-existe-a3.png", "/assets/no-existe-a3.js"]) {
    const r = await get(path);
    check(r.status === 404 || (r.status !== 200 && !isHtml(r)), `${path} → 404 (no index.html)`, r.status === 200 ? "HTTP 200: borra la regla por defecto '/<*>' 404-200 en Rewrites and redirects" : `HTTP ${r.status}`);
  }

  // 5) PERF-01: chunk de Publicar pedido como un import() real (con Origin)
  const entry = /\/assets\/index-[\w-]+\.js/.exec(root.body)?.[0];
  check(Boolean(entry), "index.html referencia el chunk principal /assets/index-*.js", entry ?? "no encontrado");
  if (entry) {
    const main = await get(entry, { Origin: base });
    check(main.status === 200 && /javascript/i.test(main.h("content-type") ?? ""), `${entry} es JavaScript`, `HTTP ${main.status} · ${main.h("content-type")}`);
    expectHeaders(main, entry, ["cache-control"]);
    const pub = /Publicar-[\w-]+\.js/.exec(main.body)?.[0];
    check(Boolean(pub), "El chunk principal referencia el chunk lazy de Publicar", pub ?? "no encontrado");
    if (pub) {
      const r = await get(`/assets/${pub}`, { Origin: base });
      check(r.status === 200 && /javascript/i.test(r.h("content-type") ?? ""), `/assets/${pub} (con Origin) → 200 JavaScript`, `HTTP ${r.status} · ${r.h("content-type")}`);
      expectHeaders(r, `/assets/${pub}`, ["cache-control"]);
      const vary = r.h("vary");
      add("INFO", `PERF-01 · Vary en /assets/${pub}`, vary === null ? "(sin Vary) · sin riesgo inmediato" : `${vary}${/origin/i.test(vary) ? " · contiene Origin: el arreglo ignoreVary del SW es el que protege el offline" : ""}`);
    }
    // 6) ¿A qué Supabase apunta este build?
    const refs = [...new Set(main.body.match(/https:\/\/[a-z0-9-]+\.supabase\.co/g) ?? [])];
    check(!refs.some((u) => u.includes("placeholder")), "El build NO trae la URL ficticia de CI (placeholder.supabase.co)", refs.join(", "));
    add("INFO", "Proyecto Supabase del build", refs.length ? `${refs.join(", ")} · compáralo con el proyecto DEMO (nunca el de producción)` : "ninguno (build en Modo Demo: VITE_MODO_DEMO=1)");
  }
  return out;
}

// ---- CLI ----
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const url = process.argv[2];
  if (!url || !/^https?:\/\//.test(url)) {
    console.error("Uso: npm run verificar:despliegue -- https://<rama>.<id>.amplifyapp.com");
    process.exit(2);
  }
  const res = await verificarDespliegue(url);
  for (const r of res) console.log(`${r.estado.padEnd(4)} · ${r.prueba}${r.detalle ? ` · ${r.detalle}` : ""}`);
  const fails = res.filter((r) => r.estado === "FAIL").length;
  const total = res.filter((r) => r.estado !== "INFO").length;
  console.log(`\n${total - fails}/${total} comprobaciones superadas en ${url}`);
  process.exit(fails ? 1 : 0);
}
