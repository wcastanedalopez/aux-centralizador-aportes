/**
 * S7 · D4 · ZONA DEL EQUIPO V2 (Fundación /panel, Acta /contrato, Escudo /escudo, Publicar /publicar) en tema noche.
 * Contra builds con VITE_UI_V2=1 (smoke:audit los arma; D-051/D-060):
 *  - V2_URL       build --mode demo (sin Supabase): entra como CURADOR de demostración.
 *  - V2_ANON_URL  la V2 con un Supabase FALSO local (127.0.0.1:54399, interceptado aquí; nunca sale a la red):
 *                 Playwright POR ROL (anónimo, sesión sin rol, organización verificada, organización pendiente, curaduría).
 *  - V1_ANON_URL  la V1 (bandera apagada) con el mismo Supabase falso, para la paridad V1 ↔ V2.
 * Sin la variable correspondiente, el bloque se omite. Evidencia: docs/diseno/aleya-2.0/evidencias/d4/.
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route, TestInfo } from "@playwright/test";
import { expect, ROOT, test } from "./_helpers";

const V2 = process.env.V2_URL;
const ANON = process.env.V2_ANON_URL;
const V1_ANON = process.env.V1_ANON_URL;
const EVID = join(ROOT, "docs", "diseno", "aleya-2.0", "evidencias", "d4");
const ETIQUETAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const AVISO_VISTO = "aleya:aviso-estafas-visto-v1";
const FALSO = "http://127.0.0.1:54399";
const RUTAS_EQUIPO = ["/panel", "/publicar", "/contrato", "/escudo"] as const;
const BRISA = "00000000-0000-4000-8000-000000000101";
const SOLICITUD_VERDE = "00000000-0000-4000-8000-000000000301";

// ── utilidades ──────────────────────────────────────────────────────────────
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

async function axe(page: Page, info: TestInfo, nombre: string) {
  await sinAnimaciones(page);
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze();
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

async function avisoYaVisto(page: Page) {
  await page.addInitScript((k) => localStorage.setItem(k, "true"), AVISO_VISTO);
}

const esMovil = (page: Page) => page.viewportSize()!.width < 1024;

async function abrir(page: Page, ruta: string, titulo?: RegExp | string) {
  await page.goto(ruta);
  if (titulo) await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** El menú de la zona (el de escritorio o el inferior, el que se vea). */
function menu(page: Page) {
  return page.locator("nav[aria-label='Zona de la fundación'] >> visible=true");
}
async function itemsMenu(page: Page): Promise<string[]> {
  const textos = await menu(page).getByRole("link").allInnerTexts();
  return textos.map((t) => t.replace(/\s+/g, " ").replace(/, nuevas: \d+/, "").replace(/^\d+\s/, "").replace(/\s\d+$/, "").trim());
}

/** Una firma con trazos en el lienzo. */
async function firmar(page: Page) {
  const lienzo = page.locator("canvas[data-firma]");
  // Al centro: en celular el menú inferior es fijo y taparía el borde de abajo.
  await lienzo.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const caja = (await lienzo.boundingBox())!;
  await page.mouse.move(caja.x + 30, caja.y + 80);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(caja.x + 30 + i * 12, caja.y + 80 + (i % 2 ? -22 : 22));
  await page.mouse.up();
  await expect(lienzo).toHaveAttribute("data-firma", "con-tinta");
}

async function pngBase64(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 800, 600);
    grad.addColorStop(0, "#8c6a3f");
    grad.addColorStop(1, "#e8d2a8");
    g.fillStyle = grad;
    g.fillRect(0, 0, 800, 600);
    g.fillStyle = "#3a2a14";
    g.beginPath();
    g.arc(400, 300, 140, 0, Math.PI * 2);
    g.fill();
    return c.toDataURL("image/png").split(",")[1]!;
  });
  return Buffer.from(b64, "base64");
}

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · zona del equipo (build demo con VITE_UI_V2=1, entra como curaduría de demostración)", () => {
  test.skip(!V2, "Sin V2_URL no hay build con la V2");
  test.use({ baseURL: V2 });
  test.beforeEach(async ({ page }) => avisoYaVisto(page));

  test("Entrada: '/' es la portada pública; /panel aterriza en Hoy con el menú completo de curaduría y 'Salir' vuelve a '/'", async ({ page, journal }, info) => {
    void journal;
    await abrir(page, "/", /Adopta con/);
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "dia");
    await abrir(page, "/panel", /^Hola/);
    await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "noche");
    const items = await itemsMenu(page);
    expect(items).toEqual(expect.arrayContaining(["Hoy", "Solicitudes", "Publicar", "Escudo"]));
    expect(items.length).toBe(4);
    // Sin tareas, pausa, necesidades, evidencias, equipo, animales ni voluntariado (D-029).
    for (const f of ["Tareas", "Pausa", "Necesidades", "Evidencias", "Equipo", "Animales", "Voluntariado"]) {
      await expect(menu(page).getByRole("link", { name: f, exact: true })).toHaveCount(0);
    }
    await expect(page.getByText("Demostración", { exact: true })).toHaveCount(0);
    expect(await axe(page, info, "panel-hoy")).toEqual([]);
    await captura(page, "panel-hoy");
    const salir = page.locator("[data-accion='salir'] >> visible=true");
    await expect(salir).toBeVisible();
    const caja = (await salir.boundingBox())!;
    expect(caja.height).toBeGreaterThanOrEqual(44);
    await salir.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: /Adopta con/ })).toBeVisible();
  });

  test("Fundación: Hoy con cifras reales, semáforo con filtros, detalle ('Por qué este color', Detalle con 5D), WhatsApp, Archivar; axe y teclado", async ({ page, journal }, info) => {
    void journal;
    await abrir(page, "/panel", /^Hola/);
    const hoy = page.getByRole("list", { name: "Hoy" });
    await expect(hoy).toBeVisible();
    await expect(hoy.getByText("Solicitudes nuevas")).toBeVisible();
    // Filtros de la V1, incluido Gestionados.
    const filtros = page.getByRole("group", { name: "Filtrar por semáforo" });
    for (const f of ["Todas", "Verde", "Amarillo", "Rojo", "Gestionados"]) await expect(filtros.getByRole("button", { name: new RegExp(`^${f}`) })).toBeVisible();
    // Solo dos ciudades.
    await expect(page.getByRole("radio")).toHaveCount(2);
    await expect(page.getByText("Otro", { exact: true })).toHaveCount(0);
    // La lista del semáforo (cada fila es un botón con el nombre de la persona).
    const filas = page.locator("[data-solicitud]");
    await expect(filas.first()).toBeVisible();
    await filas.first().click();
    const detalle = page.locator("[data-detalle] >> visible=true").first();
    await expect(detalle).toBeVisible();
    await expect(detalle.getByText("Por qué este color")).toBeVisible();
    await expect(detalle.locator("a[href^='https://wa.me/']").first()).toBeVisible();
    await expect(detalle.getByRole("button", { name: "Archivar" })).toBeVisible();
    await detalle.getByRole("button", { name: "Detalle" }).click();
    await expect(detalle.getByRole("button", { name: "Detalle" })).toHaveAttribute("aria-expanded", "true");
    expect(await axe(page, info, "panel-solicitudes-detalle")).toEqual([]);
    await captura(page, "panel-solicitudes-detalle");
    // Teclado: Tab avanza y el foco se ve (contorno) en el elemento enfocado.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const foco = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const s = getComputedStyle(el);
      return { etiqueta: el.tagName, contorno: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 };
    });
    expect(foco.contorno, `el foco de ${foco.etiqueta} debe verse`).toBe(true);
    // En celular el detalle es una hoja: Escape la cierra y devuelve el foco a la fila.
    if (esMovil(page)) {
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(0);
    }
    // Filtro Gestionados.
    await filtros.getByRole("button", { name: /^Gestionados/ }).click();
    await expect(filtros.getByRole("button", { name: /^Gestionados/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("A1/QA-04: 'Abrir acta' NO cambia el estado de la solicitud", async ({ page, journal }) => {
    void journal;
    await abrir(page, "/panel", /^Hola/);
    const verde = page.locator(`[data-solicitud="${SOLICITUD_VERDE}"]`);
    await expect(verde).toBeVisible();
    const antes = (await verde.innerText()).replace(/\s+/g, " ");
    await verde.click();
    const detalle = page.locator("[data-detalle] >> visible=true").first();
    await detalle.getByRole("button", { name: "Abrir acta" }).click();
    await expect(page).toHaveURL(new RegExp(`/contrato\\?solicitud=${SOLICITUD_VERDE}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Acta de adopción" })).toBeVisible();
    // Vuelve al panel por el menú: la misma fila, con el mismo semáforo y sin 'Contactada'/'Aprobada'.
    await menu(page).getByRole("link", { name: /^Hoy/ }).first().click();
    await expect(page).toHaveURL(/\/panel/);
    const despues = (await page.locator(`[data-solicitud="${SOLICITUD_VERDE}"]`).innerText()).replace(/\s+/g, " ");
    expect(despues).toBe(antes);
    expect(despues).not.toMatch(/Contactada|Aprobada|Archivada/);
  });

  test("Acta: campos de la V1, 3 autorizaciones desmarcadas, firma táctil, sello SHA-256, secuencia de botones y axe; funciona SIN conexión", async ({ page, context, journal }, info) => {
    void journal;
    await abrir(page, `/contrato?solicitud=${SOLICITUD_VERDE}`, "Acta de adopción");
    await expect(page.getByText("Funciona sin conexión")).toBeVisible();
    // Consentimientos siempre desmarcados.
    const casillas = page.getByRole("checkbox");
    await expect(casillas).toHaveCount(3);
    for (const c of await casillas.all()) await expect(c).toHaveAttribute("aria-checked", "false");
    await expect(page.getByText(/Ley 1774/).first()).toBeVisible();
    await expect(page.getByText(/Ley 1581/).first()).toBeVisible();
    await expect(page.getByText(/Ley 527/).first()).toBeVisible();
    // El texto prohibido de la maqueta no aparece (D-027).
    await expect(page.getByText(/queda seudonimizada|se env[ií]a cuando vuelva la se[ñn]al/i)).toHaveCount(0);
    await expect(page.getByText(/cifrad/i)).toHaveCount(0);
    const boton = page.getByRole("button", { name: /^Firmar y sellar el acta|^Falta/ });
    await expect(boton).toBeDisabled();
    expect(await axe(page, info, "acta-vacia")).toEqual([]);
    await captura(page, "acta-vacia");
    // Sin conexión: el acta se sella y se guarda en este celular.
    await context.setOffline(true);
    await page.getByLabel("Nombre completo del adoptante").fill("Persona de Ejemplo Uno");
    await page.getByLabel("Cédula de ciudadanía").fill("1000000999");
    await page.getByLabel(/Dirección donde vivirá/).fill("Calle 1 # 2-3, Riohacha");
    await page.getByLabel("WhatsApp del adoptante").fill("300 123 4567");
    await page.getByLabel("Quién entrega por la organización").fill("Representante Ficticia, coordinadora");
    for (const c of await casillas.all()) await c.click();
    await firmar(page);
    await expect(page.getByRole("button", { name: "Firmar y sellar el acta" })).toBeEnabled();
    expect(await axe(page, info, "acta-completa-con-firma")).toEqual([]);
    await captura(page, "acta-completa-con-firma");
    await page.getByRole("button", { name: "Firmar y sellar el acta" }).click();
    await expect(page.getByRole("button", { name: "Guardar PDF / imprimir" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Confirmar firma por WhatsApp" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Enviar radicado al adoptante" })).toBeVisible();
    const sello = await page.locator("footer", { hasText: "SELLO SHA-256" }).innerText();
    expect(sello).toMatch(/SELLO SHA-256: [0-9a-f]{64}/);
    await expect(page.getByText(/ACTA-(RIO|ARM)-\d{8}-[A-Z0-9]{4}/).first()).toBeVisible();
    await captura(page, "acta-sellada");
    await context.setOffline(false);
    // Reabre desde la bóveda del celular (90 días): huella verificada.
    await page.reload();
    await expect(page.getByText(/Acta reabierta desde este celular/)).toBeVisible();
    await expect(page.getByText(/Huella verificada/)).toBeVisible();
  });

  test("Escudo: PROPIO (sin 'Bitácora', sin texto libre, retención real, sin 'La persona no ve el motivo'); consulta y registro; axe", async ({ page, journal }, info) => {
    void journal;
    await abrir(page, "/escudo", "Escudo comunitario");
    await expect(page.getByText("Ves solo los reportes de tu fundación.")).toBeVisible();
    await expect(page.getByText(/La persona no ve el motivo/)).toHaveCount(0);
    await expect(page.getByLabel(/Qu[eé] pas[oó]/)).toHaveCount(0);
    await expect(page.getByText(/Registrado por/)).toHaveCount(0);
    await expect(page.getByText(/La huella del reporte se conserva \d+ años; la bitácora de consultas, \d+ días\./)).toBeVisible();
    // 3 severidades reales.
    await expect(page.getByRole("radiogroup", { name: "Gravedad" }).getByRole("radio")).toHaveCount(3);
    expect(await axe(page, info, "escudo-propio")).toEqual([]);
    await captura(page, "escudo-propio");
    await page.getByRole("radiogroup", { name: "Tipo de dato a consultar" }).getByRole("radio", { name: "Cédula" }).click();
    await page.getByLabel("Cédula a consultar").fill("1000000001");
    await page.getByRole("button", { name: "Verificar" }).click();
    await expect(page.getByText("Hay un reporte previo")).toBeVisible();
    await expect(page.getByText(/Abandono o maltrato comprobado · Riohacha.* · agosto de 2026/)).toBeVisible();
    expect(await axe(page, info, "escudo-propio-con-reporte")).toEqual([]);
    await captura(page, "escudo-propio-con-reporte");
    // El celular que reportó OTRA organización no aparece (Escudo no compartido).
    await page.getByRole("radiogroup", { name: "Tipo de dato a consultar" }).getByRole("radio", { name: "Celular" }).click();
    await page.getByLabel("Celular a consultar").fill("300 000 0001");
    await page.getByRole("button", { name: "Verificar" }).click();
    await expect(page.getByText("Tu organización no tiene reportes de este contacto.")).toBeVisible();
    // Registrar: exige la evidencia.
    const registrar = page.getByRole("button", { name: "Registrar huella" });
    await expect(registrar).toBeDisabled();
    await page.getByLabel("Número a registrar").fill("3001112233");
    await page.getByRole("checkbox").click();
    await registrar.click();
    await expect(page.getByText(/Modo demo: reporte guardado solo en esta sesión/)).toBeVisible();
  });

  test("Publicar: sin señal guarda en la bandeja (IndexedDB, nunca localStorage), 'En espera', vista previa y axe", async ({ page, context, journal }, info) => {
    void journal;
    await abrir(page, "/publicar", "Publicar un rescatado");
    await expect(page.getByText("Funciona sin señal: lo que guardes queda en este celular y se sube solo.")).toBeVisible();
    await expect(page.getByRole("heading", { name: /^En espera \(0\)/ })).toBeVisible();
    // Sin Desparasitado, Guardar borrador ni Con otros perros (D-028).
    await expect(page.getByText(/Desparasitad|Guardar borrador|Con otros perros/)).toHaveCount(0);
    await expect(page.getByRole("radiogroup", { name: "Estado" }).getByRole("radio")).toHaveCount(3);
    await page.getByLabel("Nombre", { exact: true }).fill("Canela");
    // Organización: la curaduría la elige.
    await page.getByRole("radiogroup", { name: "Organización" }).getByRole("radio").first().click();
    // Foto: se comprime en el celular (< 38 KB).
    await page.locator("input[type=file]").setInputFiles({ name: "canela.png", mimeType: "image/png", buffer: await pngBase64(page) });
    await expect(page.getByText(/[\d.]+ KB · −[\d.]+%/)).toBeVisible({ timeout: 20_000 });
    expect(await axe(page, info, "publicar-formulario")).toEqual([]);
    await captura(page, "publicar-formulario");
    if (!esMovil(page)) await expect(page.getByRole("complementary", { name: "Vista previa" })).toContainText("Canela");
    // Sin conexión: el botón lo dice y el expediente queda en la bandeja.
    await context.setOffline(true);
    await expect(page.getByRole("button", { name: /Guardar y publicar con señal/ })).toBeEnabled();
    await page.getByRole("button", { name: /Guardar y publicar con señal/ }).click();
    await expect(page.getByText(/Canela.*quedó guardado en este celular/)).toBeVisible();
    // En Modo Demo la sincronización no depende de la señal (supabase-service.ts) y el autoSync puede vaciar la
    // bandeja en cuanto se guarda (igual que en la V1): se acepta el instante "En espera (1)" o el resultado ya subido.
    await expect(
      page.getByRole("heading", { name: /^En espera \(1\)/ }).or(page.getByText(/Se subieron 1 expediente\(s\) en la última sincronización/)),
    ).toBeVisible();
    expect(await axe(page, info, "publicar-con-cola")).toEqual([]);
    await captura(page, "publicar-con-cola");
    // Las fotos NO van a localStorage.
    const enLocal = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    expect(enLocal).not.toMatch(/data:image|blob:|canela\.png/);
    await context.setOffline(false);
  });

  test("Toques: los controles de la zona del equipo miden ≥ 44 px y el menú lleva a cada pantalla sin escribir URL", async ({ page, journal }) => {
    void journal;
    await abrir(page, "/panel", /^Hola/);
    for (const [nombre, ruta] of [["Publicar", /\/publicar$/], ["Escudo", /\/escudo$/], ["Hoy", /\/panel/]] as const) {
      await menu(page).getByRole("link", { name: new RegExp(`^${nombre}`) }).first().click();
      await expect(page).toHaveURL(ruta);
      await page.waitForLoadState("networkidle");
      const chicos = await page.evaluate(() => {
        const fuera: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>("main button, main a[href], main [role=radio], main [role=checkbox], main [role=switch]")) {
          const r = el.getBoundingClientRect();
          // Se omiten los elementos de 1 px (texto solo para lector de pantalla). No se nombra la clase aquí: Tailwind la leería (D-062).
          if (r.width <= 1 || r.height <= 1) continue;
          if (r.height < 43.5) fuera.push(`${el.tagName} ${(el.textContent ?? "").trim().slice(0, 30)} ${Math.round(r.height)}px`);
        }
        return fuera;
      });
      expect(chicos, `objetivos táctiles < 44 px en ${nombre}`).toEqual([]);
    }
  });

  test("Capturas a 390 × 844 (celular grande) de las 4 pantallas", async ({ page, journal }) => {
    void journal;
    await page.setViewportSize({ width: 390, height: 844 });
    await abrir(page, "/panel", /^Hola/);
    await captura(page, "panel-hoy");
    await abrir(page, `/contrato?solicitud=${SOLICITUD_VERDE}`, "Acta de adopción");
    await captura(page, "acta-vacia");
    await abrir(page, "/escudo", "Escudo comunitario");
    await captura(page, "escudo-propio");
    await abrir(page, "/publicar", "Publicar un rescatado");
    await captura(page, "publicar-formulario");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Supabase FALSO con ROLES (interceptado: nada sale a la red). La sesión se siembra en localStorage.
type Rol = "anonimo" | "sin-rol" | "org-verificada" | "org-pendiente" | "curaduria";
const CORREO = "equipo@ejemplo.org";
const USUARIO = { id: "u-1", aud: "authenticated", role: "authenticated", email: CORREO, app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" };
function jwt(): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u-1", email: CORREO, role: "authenticated", aud: "authenticated", exp })}.firma`;
}
const MEMBRESIA: Record<Rol, Record<string, unknown> | null> = {
  anonimo: null,
  "sin-rol": null,
  "org-verificada": { user_id: "u-1", role: "ORG_EDITOR", org_id: "o-1", org_name: "Fundación Ficticia", org_verified: true },
  "org-pendiente": { user_id: "u-1", role: "ORG_EDITOR", org_id: "o-2", org_name: "Fundación Nueva", org_verified: false },
  curaduria: { user_id: "u-1", role: "CURADOR", org_id: null, org_name: null, org_verified: true },
};
const ORGS = [
  { id: "o-1", name: "Fundación Ficticia", ciudad: "Riohacha", tier: "VERIFICADA" },
  { id: "o-2", name: "Fundación Nueva", ciudad: "Armenia", tier: "PENDIENTE" },
];
const FILA_PET = {
  id: BRISA, name: "Brisa", species: "PERRO", sex: "HEMBRA", size: "MEDIANO", age_months: 36, status: "DISPONIBLE_ADOPCION", ciudad: "Riohacha",
  org_id: "o-1", org_name: "Fundación Ficticia", org_verified: true, org_whatsapp: null, donation_channel: null, is_sterilized: true, is_vaccinated: true,
  special_condition: null, story: "Historia ficticia de Brisa para la auditoría.", photo_paths: [], lqip: null, requires_enclosed_yard: false,
  accepts_remote_sponsorship: true, vec_e: 2, vec_s: 3, vec_t: 1, vec_f: 2, vec_c: 5, created_at: "2026-12-01T00:00:00Z",
};
const FILA_SOLICITUD = {
  id: SOLICITUD_VERDE, created_at: "2026-12-10T15:00:00Z", type: "ADOPCION", status: "FILTRO_VERDE", pet_id: BRISA,
  applicant_name: "Persona de ejemplo 1", applicant_whatsapp: "3000000101", applicant_city: "Riohacha", housing_type: "CASA_CON_PATIO",
  is_rented: false, has_landlord_permission: true, has_safety_nets: false, shield_flag: false, shield_severity: null, spam_suspect: false, notes: null,
  answers: { q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_b", q3_imprevisto_veterinario: "q3_b", q4_vivienda_dos_anos: "q4_a", q5_ritmo_de_vida: "q5_c", q6_hogar_convivencia: "q6_c", q7_compromiso_etico: "q7_a" },
  pets: { name: "Brisa", ciudad: "Riohacha", species: "PERRO", photo_paths: [], special_condition: null, requires_enclosed_yard: false, vec_e: 2, vec_s: 3, vec_t: 1, vec_f: 2, vec_c: 5 },
};

/** Siembra la sesión de supabase-js (clave sb-127-auth-token para el host 127.0.0.1). */
async function sembrarSesion(page: Page) {
  const sesion = { access_token: jwt(), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r-1", user: USUARIO };
  await page.addInitScript((s) => localStorage.setItem("sb-127-auth-token", JSON.stringify(s)), sesion);
}

interface Registro {
  /** Todas las peticiones al Supabase falso: "MÉTODO ruta". */
  pedidos: string[];
  /** Cuerpos de las RPC de escritura. */
  rpc: Array<{ nombre: string; cuerpo: unknown }>;
}
async function supabaseConRoles(page: Page, rol: Rol): Promise<Registro> {
  const reg: Registro = { pedidos: [], rpc: [] };
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await page.route(`${FALSO}/**`, async (route: Route) => {
    const req = route.request();
    const ruta = new URL(req.url()).pathname;
    reg.pedidos.push(`${req.method()} ${ruta}`);
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    if (ruta.endsWith("/auth/v1/user")) return rol === "anonimo" ? json({ code: 401, msg: "sin sesión" }, 401) : json(USUARIO);
    if (ruta.endsWith("/auth/v1/logout")) return route.fulfill({ status: 204, headers: cors });
    if (ruta.endsWith("/rest/v1/rpc/my_membership")) return json(MEMBRESIA[rol]);
    if (ruta.endsWith("/rpc/get_catalog")) return json([FILA_PET]);
    if (ruta.endsWith("/rest/v1/organizations")) return json(ORGS);
    if (ruta.endsWith("/rest/v1/applications")) return json([FILA_SOLICITUD]);
    if (ruta.endsWith("/rest/v1/followups")) return json([]);
    if (ruta.endsWith("/rpc/verify_adopter_hash_secure")) return json({ flagged: false, alcance: "PROPIO" });
    const m = /\/rpc\/(set_application_status|register_contract|report_security_alert)$/.exec(ruta);
    if (m) {
      reg.rpc.push({ nombre: m[1]!, cuerpo: req.postDataJSON() });
      return json({ ok: true });
    }
    return json([]);
  });
  if (rol !== "anonimo") await sembrarSesion(page);
  return reg;
}

const PROTEGIDAS = [/\/rest\/v1\/applications/, /\/rpc\/verify_adopter_hash_secure/, /\/rpc\/report_security_alert/, /\/rpc\/register_contract/, /\/rpc\/set_application_status/, /\/rest\/v1\/followups/];

interface Esperado {
  menu: string[];
  acceso: Record<(typeof RUTAS_EQUIPO)[number], "pantalla" | "negado" | "aviso-pendiente">;
  llama: boolean;
}
const ESPERADOS: Record<Rol, Esperado> = {
  anonimo: { menu: [], acceso: { "/panel": "negado", "/publicar": "negado", "/contrato": "negado", "/escudo": "negado" }, llama: false },
  "sin-rol": { menu: [], acceso: { "/panel": "negado", "/publicar": "negado", "/contrato": "negado", "/escudo": "negado" }, llama: false },
  "org-verificada": { menu: ["Hoy", "Solicitudes", "Publicar", "Escudo"], acceso: { "/panel": "pantalla", "/publicar": "pantalla", "/contrato": "pantalla", "/escudo": "pantalla" }, llama: true },
  "org-pendiente": { menu: ["Hoy", "Solicitudes", "Publicar"], acceso: { "/panel": "pantalla", "/publicar": "pantalla", "/contrato": "pantalla", "/escudo": "aviso-pendiente" }, llama: true },
  curaduria: { menu: ["Hoy", "Solicitudes", "Publicar", "Escudo"], acceso: { "/panel": "pantalla", "/publicar": "pantalla", "/contrato": "pantalla", "/escudo": "pantalla" }, llama: true },
};

test.describe("V2 · zona del equipo POR ROL (Supabase falso)", () => {
  test.skip(!ANON, "Sin V2_ANON_URL no hay build con Supabase falso");
  test.use({ baseURL: ANON });
  test.beforeEach(async ({ page }) => avisoYaVisto(page));

  for (const rol of Object.keys(ESPERADOS) as Rol[]) {
    test(`Rol ${rol}: acceso o denegación en las 4 rutas, menú solo con lo del rol y ninguna petición protegida si no corresponde`, async ({ page, journal }, info) => {
      void journal;
      const reg = await supabaseConRoles(page, rol);
      const esp = ESPERADOS[rol];
      const resumen: Record<string, string> = {};
      for (const ruta of RUTAS_EQUIPO) {
        const destino = ruta === "/contrato" ? `${ruta}?solicitud=${SOLICITUD_VERDE}` : ruta;
        await page.goto(destino);
        await page.waitForLoadState("networkidle");
        const negado = page.getByRole("heading", { level: 1, name: "Acceso para fundaciones" });
        if (esp.acceso[ruta] === "negado") {
          await expect(negado, `${rol} en ${ruta}`).toBeVisible();
          await expect(page.getByRole("link", { name: "Ingresar" }).first()).toHaveAttribute("href", "/ingresar");
          await expect(page.locator("[data-solicitud], [data-detalle], canvas[data-firma]")).toHaveCount(0);
          resumen[ruta] = "denegado";
        } else if (esp.acceso[ruta] === "aviso-pendiente") {
          await expect(negado).toHaveCount(0);
          await expect(page.getByText("Tu organización aún está en verificación.")).toBeVisible();
          await expect(page.getByLabel("Cédula a consultar")).toHaveCount(0);
          resumen[ruta] = "aviso: organización pendiente";
        } else {
          await expect(negado, `${rol} en ${ruta}`).toHaveCount(0);
          await expect(page.locator("[data-tema]").first()).toHaveAttribute("data-tema", "noche");
          resumen[ruta] = "pantalla";
        }
      }
      // Menú y aterrizaje: solo lo del rol.
      if (esp.menu.length) {
        await abrir(page, "/panel", /^Hola/);
        const items = (await itemsMenu(page)).map((t) => t.replace(/\s*\d+$/, ""));
        expect(items).toEqual(esp.menu);
        if (rol === "org-pendiente") {
          await expect(page.getByText(/no salen en el cat[aá]logo hasta que curadur[ií]a te verifique/)).toBeVisible();
          await expect(menu(page).getByRole("link", { name: /^Escudo/ })).toHaveCount(0);
        }
        expect(await axe(page, info, `panel-${rol}`)).toEqual([]);
        await captura(page, `panel-${rol}`);
      }
      // Ninguna petición protegida salió para quien no debe verlas (ni un 200 con datos).
      const protegidas = reg.pedidos.filter((p) => PROTEGIDAS.some((r) => r.test(p)));
      if (!esp.llama) expect(protegidas, `${rol} no debe disparar peticiones protegidas`).toEqual([]);
      else expect(protegidas.length).toBeGreaterThan(0);
      writeFileSync(join(EVID, `roles-${rol}-${info.project.name}.json`), JSON.stringify({ rol, rutas: resumen, menu: esp.menu, peticionesProtegidas: protegidas.length }, null, 2));
    });
  }

  test("Org verificada: 'Salir' cierra la sesión y vuelve a '/'", async ({ page, journal }) => {
    void journal;
    const reg = await supabaseConRoles(page, "org-verificada");
    await abrir(page, "/panel", /^Hola/);
    await page.locator("[data-accion='salir'] >> visible=true").click();
    await expect(page).toHaveURL(/\/$/);
    expect(reg.pedidos.some((p) => p.endsWith("/auth/v1/logout"))).toBe(true);
  });

  test("Escudo con Supabase falso: consulta y registro llaman a las RPC con el número crudo por conexión segura (sin hash en el navegador)", async ({ page, journal }) => {
    void journal;
    const reg = await supabaseConRoles(page, "org-verificada");
    await abrir(page, "/escudo", "Escudo comunitario");
    await page.getByLabel("Celular a consultar").fill("300 123 4567");
    await page.getByRole("button", { name: "Verificar" }).click();
    await expect(page.getByText("Tu organización no tiene reportes de este contacto.")).toBeVisible();
    await page.getByLabel("Número a registrar").fill("3001234567");
    await page.getByRole("checkbox").click();
    await page.getByRole("button", { name: "Registrar huella" }).click();
    await expect(page.getByText(/Huella HMAC registrada/)).toBeVisible();
    const reporte = reg.rpc.find((r) => r.nombre === "report_security_alert")!;
    expect(reporte.cuerpo).toMatchObject({ p_identifier: "3001234567", p_type: "TEL", p_severity: "ALTA_MALTRATO_ABANDONO" });
    expect(JSON.stringify(reporte.cuerpo)).not.toMatch(/[0-9a-f]{64}/);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// VERIFICACIÓN EXTRA: las mismas acciones producen los mismos cuerpos de RPC con la bandera apagada (V1) y encendida (V2).
async function huellaAcciones(page: Page, base: string, v2: boolean) {
  const reg = await supabaseConRoles(page, "curaduria");
  await avisoYaVisto(page);
  // 1) Archivar la solicitud (set_application_status).
  await page.goto(`${base}/panel`);
  await page.waitForLoadState("networkidle");
  if (v2) {
    await page.locator(`[data-solicitud="${SOLICITUD_VERDE}"]`).click();
    await page.locator("[data-detalle] >> visible=true").first().getByRole("button", { name: "Archivar" }).click();
  } else {
    await page.getByRole("button", { name: "Archivar" }).first().click();
  }
  await expect.poll(() => reg.rpc.some((r) => r.nombre === "set_application_status")).toBe(true);
  // 2) Sellar el acta (register_contract).
  await page.goto(`${base}/contrato?solicitud=${SOLICITUD_VERDE}`);
  await page.waitForLoadState("networkidle");
  if (v2) {
    await page.getByLabel("Nombre completo del adoptante").fill("Persona de Ejemplo Uno");
    await page.getByLabel("Cédula de ciudadanía").fill("1000000999");
    await page.getByLabel(/Dirección donde vivirá/).fill("Calle 1 # 2-3, Riohacha");
    await page.getByLabel("WhatsApp del adoptante").fill("300 123 4567");
    for (const c of await page.getByRole("checkbox").all()) await c.click();
    await firmar(page);
    await page.getByRole("button", { name: "Firmar y sellar el acta" }).click();
  } else {
    await page.locator("input").nth(0).fill("Persona de Ejemplo Uno");
    await page.getByPlaceholder("Solo números").fill("1000000999");
    await page.getByLabel(/Dirección/).fill("Calle 1 # 2-3, Riohacha");
    await page.getByLabel(/WhatsApp/).first().fill("300 123 4567");
    for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
    const lienzo = page.locator("canvas").first();
    const caja = (await lienzo.boundingBox())!;
    await page.mouse.move(caja.x + 30, caja.y + 60);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(caja.x + 30 + i * 12, caja.y + 60 + (i % 2 ? -20 : 20));
    await page.mouse.up();
    await page.getByRole("button", { name: /Firmar y sellar el acta/ }).click();
  }
  await expect.poll(() => reg.rpc.some((r) => r.nombre === "register_contract"), { timeout: 15_000 }).toBe(true);
  const contrato = reg.rpc.find((r) => r.nombre === "register_contract")!.cuerpo as Record<string, unknown>;
  const estado = reg.rpc.find((r) => r.nombre === "set_application_status")!.cuerpo as Record<string, unknown>;
  return {
    estado,
    contrato: {
      ...contrato,
      p_contract_number: String(contrato.p_contract_number).replace(/\d{8}-[A-Z0-9]{4}$/, "AAAAMMDD-XXXX"),
      p_document_sha256: /^[0-9a-f]{64}$/.test(String(contrato.p_document_sha256)) ? "sha256" : "?",
    },
  };
}

test.describe("V1 ↔ V2 · paridad de las acciones del equipo (mismo cuerpo de RPC)", () => {
  test.skip(!ANON || !V1_ANON, "Faltan V2_ANON_URL o V1_ANON_URL");

  test("archivar una solicitud y sellar el acta producen los mismos cuerpos de set_application_status y register_contract", async ({ browser }, info) => {
    const c1 = await browser.newContext({ baseURL: V1_ANON });
    const p1 = await c1.newPage();
    const v1 = await huellaAcciones(p1, V1_ANON!, false);
    await c1.close();
    const c2 = await browser.newContext({ baseURL: ANON });
    const p2 = await c2.newPage();
    const v2 = await huellaAcciones(p2, ANON!, true);
    await c2.close();
    writeFileSync(join(EVID, `paridad-${info.project.name}.json`), JSON.stringify({ v1, v2 }, null, 2));
    expect(v2).toEqual(v1);
  });
});
