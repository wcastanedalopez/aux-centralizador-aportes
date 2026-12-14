/**
 * S5 · D2 · ZONA PÚBLICA V2 contra builds con VITE_UI_V2=1 (smoke:audit los arma).
 *
 *  - V2_URL        build --mode demo con la V2 (sin PREVIEW): Inicio, Aviso, Guía, Privacidad,
 *                  404, botón principal, catálogo, teclado, Apadrinar → test → catálogo.
 *  - V2_ANON_URL   build con la V2 y un Supabase FALSO local (127.0.0.1:54399, interceptado
 *                  aquí; nunca sale a la red): visitante anónimo de verdad. Ingreso "Equipo"
 *                  (correo → código → error → /panel) y la verificación extra (BFS).
 *  - V2_PREVIA_URL igual que el anterior con VITE_UI_V2_PREVIEW=1: tarjeta "Persona",
 *                  "Mi proceso" sin sesión → /ingresar y la foto (mascota) que se encoge.
 * Sin la variable correspondiente, el bloque se omite.
 * Evidencia: docs/diseno/aleya-2.0/evidencias/d2/ (axe/, capturas/<ancho>x<alto>/).
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route, TestInfo } from "@playwright/test";
import { expect, PERSONAS, ROOT, test } from "./_helpers";
import { llenarAntesDeEmpezar, responderSituaciones } from "./_v2";

const V2 = process.env.V2_URL;
const ANON = process.env.V2_ANON_URL;
const PREVIA = process.env.V2_PREVIA_URL;
const EVID = join(ROOT, "docs", "diseno", "aleya-2.0", "evidencias", "d2");
const ETIQUETAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const AVISO_VISTO = "aleya:aviso-estafas-visto-v1";
const TITULO_AVISO = "Adoptar en Aleya es gratis.";
const INTERNAS = ["/panel", "/publicar", "/contrato", "/escudo"];

// ── utilidades ──────────────────────────────────────────────────────────────
/** Espera a que terminen las animaciones finitas (entradas con opacidad): axe mide el color final. */
async function sinAnimaciones(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

async function axe(page: Page, info: TestInfo, nombre: string, incluir?: string) {
  await sinAnimaciones(page);
  let b = new AxeBuilder({ page }).withTags(ETIQUETAS);
  if (incluir) b = b.include(incluir);
  const r = await b.analyze();
  const violaciones = r.violations.map((v) => ({ id: v.id, impacto: v.impact, ayuda: v.help, nodos: v.nodes.slice(0, 4).map((n) => n.target.join(" ")) }));
  const dir = join(EVID, "axe", info.project.name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${nombre}.json`), JSON.stringify({ url: page.url(), revisadas: r.passes.length, violaciones }, null, 2));
  return violaciones;
}

async function captura(page: Page, nombre: string, fullPage = false) {
  const v = page.viewportSize()!;
  const dir = join(EVID, "capturas", `${v.width}x${v.height}`);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${nombre}.jpg`), type: "jpeg", quality: 60, fullPage, scale: "css", animations: "disabled" });
}

/** Marca el aviso como visto antes de cargar (para revisar lo demás sin el diálogo encima). */
async function avisoYaVisto(page: Page) {
  await page.addInitScript((k) => localStorage.setItem(k, "true"), AVISO_VISTO);
}

/** Espera a que la página perezosa de la V2 esté pintada. */
async function abrir(page: Page, ruta: string, titulo?: RegExp | string) {
  await page.goto(ruta);
  if (titulo) await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** S6 · D3: responde el Test V2 (/test) ya abierto por la guarda, sin navegar (conserva el estado de la guarda). */
async function responderTestAbierto(page: Page) {
  await llenarAntesDeEmpezar(page, PERSONAS.compatible);
  await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
  await responderSituaciones(page, PERSONAS.compatible);
  await page.getByRole("button", { name: /Ver mis compatibles/ }).click();
}

/** Nombres de los animales de la demo (src/data/demo-seed.ts). */
const ANIMALES = [...readFileSync(join(ROOT, "src", "data", "demo-seed.ts"), "utf8").matchAll(/^\s{4}name: "([^"]+)"/gm)].map((m) => m[1]!);

// ── Supabase falso (solo auth + my_membership), interceptado: nada sale a la red ──
const FALSO = "http://127.0.0.1:54399";
const CODIGO_BUENO = "123456";
const CORREO = "equipo@ejemplo.org";
function jwt(): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u-1", email: CORREO, role: "authenticated", aud: "authenticated", exp })}.firma`;
}
const USUARIO = { id: "u-1", aud: "authenticated", role: "authenticated", email: CORREO, app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" };
async function supabaseFalso(page: Page) {
  const pedidos: string[] = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await page.route(`${FALSO}/**`, async (route: Route) => {
    const req = route.request();
    const ruta = new URL(req.url()).pathname;
    pedidos.push(`${req.method()} ${ruta}`);
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (status: number, cuerpo: unknown) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    if (ruta.endsWith("/auth/v1/otp")) return json(200, {});
    if (ruta.endsWith("/auth/v1/verify")) {
      const cuerpo = req.postDataJSON() as { token?: string };
      if (cuerpo.token !== CODIGO_BUENO) return json(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
      return json(200, { access_token: jwt(), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r-1", user: USUARIO });
    }
    if (ruta.endsWith("/auth/v1/user")) return json(200, USUARIO);
    if (ruta.endsWith("/rest/v1/rpc/my_membership")) return json(200, { user_id: "u-1", role: "ORG_EDITOR", org_id: "o-1", org_name: "Fundación Ficticia", org_verified: true });
    return json(200, []);
  });
  return pedidos;
}

/**
 * VERIFICACIÓN EXTRA: recorrido en anchura desde la zona pública, como visitante anónimo,
 * siguiendo TODOS los enlaces internos y los botones que navegan, salvo el enlace del pie
 * marcado data-enlace="equipo" ("¿Eres de una fundación?"). Devuelve las rutas alcanzadas.
 */
async function recorridoAnonimo(page: Page): Promise<{ visitadas: string[]; alcanzadas: string[]; internas: string[]; enlacesPie: string[] }> {
  const pendientes = ["/", "/seguimiento", "/privacidad", "/no-existe", "/ingresar"];
  const visitadas = new Set<string>();
  const alcanzadas = new Set<string>();
  const enlacesPie = new Set<string>();
  // Solo se recorren páginas de la zona pública V2; las rutas V1 (test, catálogo…) se registran como alcanzadas.
  const esV1 = (r: string) => /^\/(test|catalogo|mascota|publicar|panel|contrato|escudo)(\/|$)/.test(r);
  while (pendientes.length && visitadas.size < 30) {
    const ruta = pendientes.shift()!;
    if (visitadas.has(ruta)) continue;
    visitadas.add(ruta);
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    const { enlaces, equipo } = await page.evaluate(() => {
      const todos = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).filter((a) => a.origin === location.origin);
      return {
        enlaces: todos.filter((a) => a.getAttribute("data-enlace") !== "equipo").map((a) => a.pathname),
        equipo: todos.filter((a) => a.getAttribute("data-enlace") === "equipo").map((a) => a.pathname),
      };
    });
    equipo.forEach((e) => enlacesPie.add(e));
    for (const e of enlaces) {
      const limpia = e.replace(/\/$/, "") || "/";
      alcanzadas.add(limpia);
      if (!esV1(limpia) && !visitadas.has(limpia) && !pendientes.includes(limpia)) pendientes.push(limpia);
    }
  }
  const lista = [...alcanzadas].sort();
  return { visitadas: [...visitadas], alcanzadas: lista, internas: lista.filter((r) => INTERNAS.some((i) => r === i || r.startsWith(`${i}/`))), enlacesPie: [...enlacesPie] };
}

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · zona pública (build demo con VITE_UI_V2=1)", () => {
  test.skip(!V2, "Sin V2_URL no hay build con la V2");
  test.use({ baseURL: V2 });

  test("Aviso: solo en la primera visita; hoja en celular, diálogo en escritorio; Esc, foco de vuelta y reapertura", async ({ page, journal }, info) => {
    void journal;
    await page.goto("/");
    const aviso = page.getByRole("dialog", { name: TITULO_AVISO });
    await expect(aviso).toBeVisible();
    await expect(page.getByRole("button", { name: "Entendido" })).toBeFocused();
    // Forma: hoja inferior a todo lo ancho (< 768 px) o diálogo centrado (≥ 768 px).
    const caja = (await aviso.boundingBox())!;
    const v = page.viewportSize()!;
    if (v.width < 768) {
      expect(Math.round(caja.width)).toBe(v.width);
      expect(Math.round(caja.y + caja.height)).toBeGreaterThanOrEqual(v.height - 1);
    } else {
      expect(caja.width).toBeLessThanOrEqual(600);
      expect(Math.abs(caja.x + caja.width / 2 - v.width / 2)).toBeLessThan(2);
    }
    await page.waitForTimeout(600); // fin de la animación de entrada
    expect(await axe(page, info, "aviso-primera-visita", "dialog")).toEqual([]);
    await captura(page, v.width < 768 ? "aviso-hoja" : "aviso-dialogo");
    // Esc cierra y guarda "visto" (safe-storage, prefijo aleya:).
    await page.keyboard.press("Escape");
    await expect(aviso).toBeHidden();
    expect(await page.evaluate((k) => localStorage.getItem(k), AVISO_VISTO)).toBe("true");
    await expect(page.getByRole("status").filter({ hasText: "Evita estafas" })).toBeVisible();
    // Segunda visita: no vuelve a abrirse.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(aviso).toHaveCount(0);
    // Reapertura desde la franja "Evita estafas": Esc devuelve el foco al botón.
    const franja = page.getByRole("button", { name: v.width < 1024 ? "Evita estafas" : "Cómo evitar estafas" }).first();
    await franja.click();
    await expect(aviso).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(aviso).toBeHidden();
    await expect(franja).toBeFocused();
    // Reapertura desde el pie: "Entendido" también devuelve el foco.
    const pie = page.locator("footer").getByRole("button", { name: "Evita estafas" });
    await pie.scrollIntoViewIfNeeded();
    await pie.click();
    await expect(aviso).toBeVisible();
    await page.getByRole("button", { name: "Entendido" }).click();
    await expect(aviso).toBeHidden();
    await expect(pie).toBeFocused();
  });

  test("Inicio: axe sin violaciones; 'Hacer el test' es el único botón principal; sin animales del catálogo; con las 4 'Historia real' autorizadas (D-063)", async ({ page, journal }, info) => {
    void journal;
    await avisoYaVisto(page);
    await abrir(page, "/", /Adopta con/);
    await page.waitForTimeout(1500); // trazo del título
    expect(await axe(page, info, "inicio-dia")).toEqual([]);
    const principales = page.locator('[data-variante="principal"]:visible');
    const textos = (await principales.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
    expect(textos.length).toBeGreaterThan(0);
    for (const t of textos) expect(t).toMatch(/^Hacer el test/);
    const texto = await page.locator("body").innerText();
    expect(ANIMALES.length).toBeGreaterThan(5);
    for (const n of ANIMALES) expect(texto, `El Inicio no debe nombrar a ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`));
    await expect(page.locator('a[href^="/mascota/"]')).toHaveCount(0);
    // D-063: solo las fotos autorizadas de public/historias/ (4 historias + tarjeta Adoptar + guía 3-3-3); ninguna del catálogo.
    const fuentes = await page.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""));
    expect(fuentes).toHaveLength(6);
    for (const f of fuentes) expect(f, "foto fuera de /historias/").toMatch(/^\/historias\/[\w-]+-\d+\.webp$/);
    await expect(page.getByRole("region", { name: "Historias de hogar" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Historia \d de 4$/ })).toHaveCount(4);
    expect(texto).toMatch(/Historia real/i);
    expect(texto).not.toMatch(/rechazad/i);
    // Preguntas frecuentes: abre y cierra con aria-expanded.
    const faq = page.getByRole("button", { name: "¿Cuánto cuesta adoptar?" });
    await faq.click();
    await expect(faq).toHaveAttribute("aria-expanded", "true");
    expect(await axe(page, info, "inicio-faq-abierta", "#faq")).toEqual([]);
    await captura(page, "inicio");
    await captura(page, "inicio-completo", true);
  });

  test("Teclado: 'Saltar al contenido' primero, foco visible en cada parada, se llega a 'Hacer el test'", async ({ page, journal }, info) => {
    void journal;
    await avisoYaVisto(page);
    await abrir(page, "/", /Adopta con/);
    const paradas: Array<{ texto: string; visible: boolean }> = [];
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      paradas.push(
        await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return { texto: "(body)", visible: false };
          const s = getComputedStyle(el);
          const anillo = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== "none" && s.boxShadow !== "");
          return { texto: (el.getAttribute("aria-label") ?? el.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 50), visible: anillo };
        }),
      );
    }
    writeFileSync(join(EVID, `teclado-${info.project.name}.json`), JSON.stringify(paradas, null, 2));
    expect(paradas[0]!.texto).toMatch(/Saltar al contenido/);
    expect(paradas.filter((p) => !p.visible), "Cada parada del tabulador debe tener foco visible").toEqual([]);
    expect(paradas.some((p) => /Hacer el test/.test(p.texto))).toBe(true);
    // "Saltar al contenido" lleva el foco al <main>.
    await abrir(page, "/", /Adopta con/);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("main#contenido")).toBeFocused();
  });

  test("Apadrinar (Inicio) → guarda del test → al terminar vuelve a /catalogo?modo=apadrinar (precisión n)", async ({ page, journal }) => {
    void journal;
    await avisoYaVisto(page);
    await abrir(page, "/", /Adopta con/);
    await page.getByRole("link", { name: /Apadrinar una necesidad/ }).click();
    await expect(page).toHaveURL(/\/test$/);
    await responderTestAbierto(page);
    await expect(page).toHaveURL(/\/catalogo\?modo=apadrinar$/);
    // Con test completo, el botón principal del Inicio dice "Ver mis compatibles".
    await abrir(page, "/", /Adopta con/);
    await expect(page.locator("main").getByRole("link", { name: "Ver mis compatibles" }).first()).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: /Hacer el test/ })).toHaveCount(0);
  });

  test("Guía 3-3-3, Privacidad y 404: axe sin violaciones y capturas", async ({ page, journal }, info) => {
    void journal;
    await avisoYaVisto(page);
    await abrir(page, "/seguimiento", "La regla 3-3-3");
    expect(await axe(page, info, "seguimiento")).toEqual([]);
    await captura(page, "seguimiento");
    await abrir(page, "/privacidad", /Política de tratamiento/);
    expect(await axe(page, info, "privacidad")).toEqual([]);
    await captura(page, "privacidad");
    await abrir(page, "/no-existe", "Esta página no existe");
    expect(await axe(page, info, "no-encontrada")).toEqual([]);
    await captura(page, "no-encontrada");
  });

  test("Ingreso en Modo Demo: igual que la V1 ('Modo demo · Ir al Semáforo'), tema noche, axe", async ({ page, journal }, info) => {
    void journal;
    await abrir(page, "/ingresar", "Modo demo");
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "noche");
    await expect(page.getByRole("link", { name: /Ir al Semáforo/ })).toHaveAttribute("href", "/panel");
    expect(await axe(page, info, "ingreso-demo-noche")).toEqual([]);
    await captura(page, "ingreso-demo");
  });

  test("Capturas a 390 × 844 (celular grande)", async ({ page, journal }, info) => {
    test.skip(info.project.name !== "movil", "Solo en el proyecto móvil");
    void journal;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("dialog", { name: TITULO_AVISO })).toBeVisible();
    await page.waitForTimeout(600);
    await captura(page, "aviso-hoja");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1500);
    await captura(page, "inicio");
    await abrir(page, "/seguimiento", "La regla 3-3-3");
    await captura(page, "seguimiento");
    await abrir(page, "/ingresar", "Modo demo");
    await captura(page, "ingreso-demo");
  });
});

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · visitante anónimo e ingreso 'Equipo' (Supabase falso, sin PREVIEW)", () => {
  test.skip(!ANON, "Sin V2_ANON_URL no hay build anónimo con la V2");
  test.use({ baseURL: ANON });

  test("Verificación extra: un anónimo no llega a /panel, /publicar, /contrato ni /escudo salvo por el enlace del pie", async ({ page, journal }) => {
    void journal;
    await supabaseFalso(page);
    await avisoYaVisto(page);
    const r = await recorridoAnonimo(page);
    writeFileSync(join(EVID, `recorrido-anonimo-${test.info().project.name}.json`), JSON.stringify(r, null, 2));
    expect(r.internas).toEqual([]);
    expect(r.enlacesPie).toEqual(["/ingresar"]);
    // Sin PREVIEW, el 4.º ítem del menú es "3-3-3" y no hay "Ingresar" en el encabezado.
    await abrir(page, "/", /Adopta con/);
    if (page.viewportSize()!.width < 1024) await expect(page.getByRole("navigation", { name: "Principal" }).last().getByRole("link", { name: "3-3-3" })).toBeVisible();
    await expect(page.locator("header").getByRole("link", { name: "Ingresar" })).toHaveCount(0);
  });

  test("Ingreso: correo → código en 6 casillas (pegado completo) → error → /panel; tema noche y axe", async ({ page, journal }, info) => {
    void journal;
    const pedidos = await supabaseFalso(page);
    await avisoYaVisto(page);
    await abrir(page, "/ingresar", "Correo de tu invitación");
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "noche");
    await expect(page.getByText("Persona", { exact: true })).toHaveCount(0);
    expect(await axe(page, info, "ingreso-correo-noche")).toEqual([]);
    await captura(page, "ingreso-correo");
    await page.getByLabel("Correo").fill(CORREO);
    await page.getByRole("button", { name: "Enviar código" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Escribe el código" })).toBeVisible();
    await expect(page.getByText(CORREO)).toBeVisible();
    await expect(page.getByText(/Reenviar en 0:[0-5]\d|Reenviar en 1:00/)).toBeVisible();
    const d1 = page.getByLabel("Dígito 1");
    await expect(d1).toHaveAttribute("autocomplete", "one-time-code");
    await expect(page.getByRole("group", { name: "Código de 6 dígitos" }).locator("input")).toHaveCount(6);
    // Pegar el código completo llena las 6 casillas.
    await d1.fill("000000");
    for (let i = 1; i <= 6; i++) await expect(page.getByLabel(`Dígito ${i}`)).toHaveValue("0");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page.getByRole("alert")).toContainText("Código incorrecto o vencido");
    expect(await axe(page, info, "ingreso-codigo-error-noche")).toEqual([]);
    await captura(page, "ingreso-codigo-error");
    await d1.fill(CODIGO_BUENO);
    await expect(page.getByLabel("Dígito 6")).toHaveValue("6");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/panel$/);
    // Se usaron las funciones de siempre: OTP sin crear usuarios, verify y my_membership.
    expect(pedidos).toEqual(expect.arrayContaining(["POST /auth/v1/otp", "POST /auth/v1/verify", "POST /rest/v1/rpc/my_membership"]));
    // De vuelta en /ingresar con sesión: "Hola, {correo}" y el rol real de la membresía.
    await abrir(page, "/ingresar", `Hola, ${CORREO}`);
    await expect(page.getByText("Tu zona: Fundación · Fundación Ficticia. Solo verás las herramientas de tu rol.")).toBeVisible();
    await captura(page, "ingreso-con-sesion");
  });
});

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · PREVIEW (demostración): tarjeta Persona y 'Mi proceso'", () => {
  test.skip(!PREVIA, "Sin V2_PREVIA_URL no hay build con PREVIEW");
  test.use({ baseURL: PREVIA });

  test("Elegir Persona/Equipo solo cambia texto y tema; en celular la mascota se encoge al pasar al correo", async ({ page, journal }, info) => {
    void journal;
    await supabaseFalso(page);
    await avisoYaVisto(page);
    await abrir(page, "/ingresar", "Ingresa a tu cuenta");
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "dia");
    await expect(page.getByText("Demostración")).toBeVisible();
    await expect(page.getByText("Elegir aquí no da permisos")).toBeVisible();
    expect(await axe(page, info, "ingreso-tipo-dia")).toEqual([]);
    await captura(page, "ingreso-tipo");
    const movil = page.viewportSize()!.width < 1024;
    const panel = page.locator('[data-panel="mascota-movil"]');
    const alto = async () => ((await panel.boundingBox())?.height ?? 0);
    if (movil) expect(Math.round(await alto())).toBe(440);
    await page.getByRole("button", { name: /^Persona/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "¿Cuál es tu correo?" })).toBeVisible();
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "dia");
    if (movil) await expect.poll(alto).toBeLessThan(160);
    expect(await axe(page, info, "ingreso-persona-dia")).toEqual([]);
    await captura(page, "ingreso-persona-correo");
    await page.getByRole("button", { name: "Atrás" }).click();
    await page.getByRole("button", { name: /^Equipo/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Correo de tu invitación" })).toBeVisible();
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "noche");
  });

  test("'Mi proceso' sin sesión lleva a /ingresar; el recorrido anónimo tampoco llega a herramientas internas", async ({ page, journal }) => {
    void journal;
    await supabaseFalso(page);
    await avisoYaVisto(page);
    await abrir(page, "/", /Adopta con/);
    if (page.viewportSize()!.width < 1024) {
      await page.getByRole("link", { name: "Mi proceso" }).click();
      await expect(page).toHaveURL(/\/ingresar$/);
      await expect(page.getByRole("heading", { level: 1, name: "Ingresa a tu cuenta" })).toBeVisible();
    } else {
      await expect(page.locator("header").getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/ingresar");
    }
    const r = await recorridoAnonimo(page);
    expect(r.internas).toEqual([]);
  });
});
