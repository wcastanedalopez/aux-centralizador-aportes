/**
 * S4 · D1 · Galería /__v2 de la interfaz V2 (solo desarrollo) y su ausencia en el build.
 *
 * - "build": contra BASE_URL (vite preview del build de auditoría), /__v2 NO es la galería.
 * - "galería": contra GALERIA_URL (un `vite` de desarrollo). Sin GALERIA_URL se omite.
 *   axe (WCAG 2.2 AA) en tema día y noche y en los dos shells, teclado en los controles,
 *   diálogo (Esc y foco), interruptor, historias de ejemplo y CaminoACasa.
 * Evidencia: docs/diseno/aleya-2.0/evidencias/d1/galeria/<proyecto>/.
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { expect, ROOT, test } from "./_helpers";

const GALERIA = process.env.GALERIA_URL;
const EVID = join(ROOT, "docs", "diseno", "aleya-2.0", "evidencias", "d1", "galeria");
const ETIQUETAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function axe(page: Page, info: TestInfo, nombre: string, incluir?: string) {
  let b = new AxeBuilder({ page }).withTags(ETIQUETAS);
  if (incluir) b = b.include(incluir);
  const r = await b.analyze();
  const violaciones = r.violations.map((v) => ({ id: v.id, impacto: v.impact, ayuda: v.help, nodos: v.nodes.slice(0, 4).map((n) => n.target.join(" ")) }));
  const dir = join(EVID, info.project.name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `axe-${nombre}.json`), JSON.stringify({ url: page.url(), revisadas: r.passes.length, violaciones }, null, 2));
  return violaciones;
}

async function captura(page: Page, info: TestInfo, nombre: string, fullPage = false) {
  const dir = join(EVID, info.project.name);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${nombre}.jpg`), type: "jpeg", quality: 60, fullPage, scale: "css" });
}

test.describe("build de producción", () => {
  test("/__v2 no existe: es la página 'no encontrada' de la V1", async ({ page, journal }) => {
    void journal;
    const r = await page.goto("/__v2");
    expect(r?.status()).toBe(200); // SPA
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Galería V2")).toHaveCount(0);
    await expect(page.locator("[data-tema]")).toHaveCount(0);
  });
});

test.describe("galería /__v2 (desarrollo)", () => {
  test.skip(!GALERIA, "Sin GALERIA_URL (servidor de desarrollo) no se revisa la galería");
  test.use({ baseURL: GALERIA });
  /** La galería se carga perezosa: espera su título antes de revisar. */
  async function abrir(page: Page, ruta = "/__v2") {
    await page.goto(ruta);
    if (ruta === "/__v2") await expect(page.getByRole("heading", { name: "Galería V2" })).toBeVisible();
    await page.waitForLoadState("networkidle");
  }

  test("componentes: axe sin violaciones en tema día y tema noche", async ({ page, journal }, info) => {
    await abrir(page);
    const dia = await axe(page, info, "componentes-dia", '[data-tema="dia"]');
    const noche = await axe(page, info, "componentes-noche", '[data-tema="noche"]');
    await captura(page, info, "componentes", true);
    expect(dia, "axe en tema día").toEqual([]);
    expect(noche, "axe en tema noche").toEqual([]);
    expect(journal.pageErrors).toEqual([]);
  });

  for (const vista of ["publica", "equipo"] as const) {
    test(`shell ${vista}: axe sin violaciones`, async ({ page, journal }, info) => {
      await abrir(page, `/__v2?vista=${vista}`);
      await expect(page.locator(`[data-tema="${vista === "publica" ? "dia" : "noche"}"]`).first()).toBeVisible();
      const v = await axe(page, info, `shell-${vista}`);
      await captura(page, info, `shell-${vista}`);
      expect(v).toEqual([]);
      expect(journal.pageErrors).toEqual([]);
    });
  }

  test("teclado: radios con flechas e interruptor con espacio", async ({ page }) => {
    await abrir(page);
    const grupo = page.getByRole("group", { name: "Marcador de punto" }).first();
    const si = grupo.getByRole("radio", { name: "Sí" });
    await si.focus();
    await page.keyboard.press("Space");
    await expect(si).toBeChecked();
    await page.keyboard.press("ArrowDown");
    await expect(grupo.getByRole("radio", { name: "No" })).toBeChecked();

    const sw = page.getByRole("switch", { name: "Avisarme por correo" }).first();
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await sw.focus();
    await page.keyboard.press("Space");
    await expect(sw).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("switch", { name: "Deshabilitado" }).first()).toBeDisabled();
  });

  test("diálogo: abre con foco adentro, Esc lo cierra y el foco vuelve al botón", async ({ page }, info) => {
    await abrir(page);
    const boton = page.getByRole("button", { name: "Abrir diálogo", exact: true }).first();
    await boton.click();
    const dialogo = page.getByRole("dialog", { name: "Antes de seguir" });
    await expect(dialogo).toBeVisible();
    expect(await dialogo.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await captura(page, info, "dialogo");
    expect(await axe(page, info, "dialogo", "dialog[open]")).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialogo).toBeHidden();
    await expect(boton).toBeFocused();
    // El botón Cerrar también cierra.
    await page.getByRole("button", { name: "Abrir hoja inferior" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("historias: solo de ejemplo (nunca 'Historia real'), pausa y zonas de toque", async ({ page }) => {
    await abrir(page);
    const carrusel = page.locator('[aria-roledescription="carrusel"]');
    await expect(carrusel).toHaveCount(1);
    await expect(page.getByText("Historia real")).toHaveCount(0);
    await expect(page.getByText("compartida por su familia")).toHaveCount(0);
    await expect(carrusel.getByText("Ejemplo", { exact: true }).first()).toBeVisible();
    await carrusel.getByRole("button", { name: "Pausar historias" }).click();
    await expect(carrusel.getByRole("button", { name: "Reproducir historias" })).toBeVisible();
    await expect(carrusel).toHaveAttribute("data-pausado", "si");
    await carrusel.getByRole("button", { name: "Historia siguiente" }).click();
    await expect(carrusel.getByRole("button", { name: "Historia 2 de 2" })).toHaveAttribute("aria-current", "true");
    await carrusel.getByRole("button", { name: "Historia anterior" }).click();
    await expect(carrusel.getByRole("button", { name: "Historia 1 de 2" })).toHaveAttribute("aria-current", "true");
  });

  test("CaminoACasa: avanza con el scroll y llega a casa al final", async ({ page }, info) => {
    await abrir(page);
    const barra = page.getByRole("progressbar", { name: "Avance de lectura" }).filter({ visible: true }).first();
    await expect(barra).toHaveAttribute("aria-valuenow", "0");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await expect.poll(async () => Number(await barra.getAttribute("aria-valuenow"))).toBeGreaterThan(30);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(barra).toHaveAttribute("aria-valuetext", "Leído completo");
    await captura(page, info, "camino-llegada");
  });

  test("ProgresoTest: el perrito avanza y cambia de estado", async ({ page }) => {
    await abrir(page);
    const avance = page.getByRole("progressbar", { name: "Avance del test" });
    await expect(avance).toHaveAttribute("aria-valuetext", "Situación 3 de 7");
    await page.getByRole("button", { name: "Siguiente", exact: true }).click();
    await expect(avance).toHaveAttribute("aria-valuetext", "Situación 4 de 7");
    await expect(avance.locator("[data-estado]").first()).toHaveAttribute("data-estado", "curioso");
    await page.getByRole("button", { name: "Elegir opción" }).click();
    await expect(avance.locator("[data-estado]").first()).toHaveAttribute("data-estado", "feliz");
  });

  test("anillo de afinidad: siempre laguna, nunca rojo", async ({ page }) => {
    await abrir(page);
    const trazos = await page.locator('[data-anillo="valor"]').evaluateAll((els) => els.map((e) => getComputedStyle(e).stroke));
    expect(trazos.length).toBeGreaterThan(0);
    for (const t of trazos) expect(t).toBe("rgb(15, 107, 122)");
  });
});
