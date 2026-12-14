// =============================================================================
//  RUTAS DE LA V2 EN UNA VISTA PREVIA O EN EL SITIO DESPLEGADO (PREP-AWS)
//  Uso:  node tests/smoke/scripts/rutas-vista-previa.mjs [url=http://localhost:4190]
//  Abre cada ruta con un navegador real (Chrome), RECARGA la página en la ruta
//  profunda (lo que falla si la reescritura SPA no existe) y comprueba que:
//   - la respuesta HTTP sea 200,
//   - la pantalla sea la V2 (atributo data-tema) y muestre su título (no la V1, ni una página en blanco),
//   - no haya errores de JavaScript en la consola,
//   - el Inicio muestre "Historias de hogar" con 4 historias y 6 fotos de /historias/.
//  Las peticiones a otros dominios (Supabase) se bloquean: aquí solo se prueba la interfaz.
//  Requiere `npm ci` dentro de tests/smoke (Playwright) y Chrome instalado.
// =============================================================================
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(fileURLToPath(new URL("../package.json", import.meta.url)));
const { chromium } = require("@playwright/test");

const base = (process.argv[2] ?? "http://localhost:4190").replace(/\/$/, "");
const origen = new URL(base).origin;

// [ruta, expresión que debe verse como título (h1/h2) de la pantalla V2]
const RUTAS = [
  ["/", /Adopta con el corazón/],
  ["/test", /Descubre qué compañero encaja con tu vida/],
  ["/catalogo", /Descubre qué compañero encaja con tu vida/], // sin test previo, el catálogo lleva al test
  ["/ingresar", /Correo de tu invitación/],
  ["/seguimiento", /regla 3-3-3/i],
  ["/privacidad", /privacidad|datos/i],
  ["/ruta/que/no/existe", /no encontr|perd|404|no existe/i],
];

const navegador = await chromium.launch({ channel: "chrome" });
let fallos = 0;
for (const viewport of [{ width: 390, height: 844, nombre: "celular 390" }, { width: 1366, height: 768, nombre: "escritorio 1366" }]) {
  const ctx = await navegador.newContext({ viewport, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("aleya:aviso-estafas-visto-v1", "true"));
  await ctx.route("**/*", (r) => (r.request().url().startsWith(origen) ? r.continue() : r.abort()));
  for (const [ruta, titulo] of RUTAS) {
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    const resp = await page.goto(base + ruta, { waitUntil: "networkidle" });
    await page.reload({ waitUntil: "networkidle" }); // recargar en la ruta profunda
    const encabezados = (await page.locator("h1, h2").allInnerTexts()).join(" | ").replace(/\s+/g, " ");
    const esV2 = (await page.locator("[data-tema]").count()) > 0; // la V2 pinta su tema; la V1 no
    const ok = resp?.status() === 200 && esV2 && titulo.test(encabezados) && errores.length === 0;
    if (!ok) fallos++;
    console.log(`${ok ? "✔" : "✘"} [${viewport.nombre}] ${ruta} · HTTP ${resp?.status()} · ${encabezados.slice(0, 90)}${errores.length ? ` · ERRORES: ${errores.join("; ")}` : ""}`);
    if (ruta === "/") {
      const fotos = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""));
      const historias = await page.getByRole("button", { name: /^Historia \d de \d$/ }).count();
      const region = await page.getByRole("region", { name: "Historias de hogar" }).count();
      const buenas = fotos.length === 6 && fotos.every((f) => /^\/historias\/[\w-]+-\d+\.webp$/.test(f)) && historias === 4 && region === 1;
      if (!buenas) fallos++;
      console.log(`${buenas ? "✔" : "✘"} [${viewport.nombre}] Inicio: "Historias de hogar" ${historias} historias · ${fotos.length} fotos de /historias/`);
    }
    await page.close();
  }
  await ctx.close();
}
await navegador.close();
console.log(fallos ? `\n✘ ${fallos} comprobación(es) fallaron.` : "\n✔ Todas las rutas de la V2 cargan, también al recargar.");
process.exit(fallos ? 1 : 0);
