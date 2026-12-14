/**
 * B1 · Recorrido de TODAS las rutas: captura, axe (WCAG 2.2 A/AA),
 * objetivos táctiles < 44 px, desborde horizontal, mojibake y tono.
 */
import AxeBuilder from "@axe-core/playwright";
import { test, expect, shot, saveEvidence, completeTestAndSave } from "./_helpers";

// S2 · "Catálogo solo tras el test": las rutas con `conTest` se recorren con el test ya hecho
// (como antes de S2: mismas capturas y aserciones); las `sinTest` deben llevar al test.
const ROUTES: Array<{ path: string; name: string; conTest?: boolean; sinTest?: boolean }> = [
  { path: "/", name: "inicio" },
  { path: "/test", name: "test" },
  { path: "/catalogo", name: "catalogo", conTest: true },
  { path: "/catalogo?modo=apadrinar", name: "catalogo-apadrinar", conTest: true },
  { path: "/mascota/00000000-0000-4000-8000-000000000101", name: "mascota-brisa", conTest: true },
  { path: "/mascota/no-existe", name: "mascota-inexistente", conTest: true },
  { path: "/catalogo", name: "catalogo-sin-test", sinTest: true },
  { path: "/mascota/00000000-0000-4000-8000-000000000101", name: "mascota-brisa-sin-test", sinTest: true },
  { path: "/seguimiento", name: "seguimiento-333" },
  { path: "/privacidad", name: "privacidad" },
  { path: "/ingresar", name: "ingresar" },
  { path: "/panel", name: "panel" },
  { path: "/publicar", name: "publicar" },
  { path: "/contrato", name: "contrato-sin-solicitud" },
  { path: "/escudo", name: "escudo" },
  { path: "/ruta-que-no-existe", name: "404" },
];

const summary: Record<string, unknown> = {};

test.describe("Rutas públicas y privadas (Modo Demo)", () => {
  for (const r of ROUTES) {
    test(`ruta ${r.path}${r.sinTest ? " (sin test)" : ""}`, async ({ page, journal }, info) => {
      // Ciudad elegida para que las vistas dependientes de ciudad rendericen contenido.
      await page.addInitScript(() => localStorage.setItem("aleya:ciudad-activa-v1", JSON.stringify("Riohacha")));
      if (r.conTest) await completeTestAndSave(page);
      const resp = await page.goto(r.path);
      expect(resp?.status(), "El servidor debe responder 200 (SPA)").toBe(200);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);

      const demoBanner = await page.getByText(/Modo demo · datos ficticios/).isVisible();
      const file = await shot(page, info, `ruta-${r.name}`);

      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const violations = axe.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
        ejemplos: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(" "), html: n.html.slice(0, 160), resumen: n.failureSummary?.slice(0, 200) })),
      }));

      const layout = await page.evaluate(() => {
        const small: Array<{ tag: string; text: string; w: number; h: number }> = [];
        document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [role=radio], label:has(input[type=checkbox])").forEach((el) => {
          const s = getComputedStyle(el);
          if (s.display === "none" || s.visibility === "hidden" || (el as HTMLInputElement).type === "hidden") return;
          if (el.closest("[aria-hidden=true]") || el.classList.contains("hidden")) return;
          const b = el.getBoundingClientRect();
          if (b.width === 0 || b.height === 0) return;
          // Inputs dentro de una etiqueta grande cuentan como la etiqueta.
          if (el.tagName === "INPUT" && el.closest("label")) return;
          if (b.height < 44 || b.width < 44) small.push({ tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "").trim().slice(0, 50), w: Math.round(b.width), h: Math.round(b.height) });
        });
        const text = document.body.innerText;
        return {
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
          smallTargets: small,
          mojibake: (text.match(/Ã.|Â.|â€/g) ?? []).slice(0, 10),
          rechaz: /rechaz/i.test(text),
          h1: Array.from(document.querySelectorAll("h1")).map((h) => h.textContent?.trim()),
          title: document.title,
          lang: document.documentElement.lang,
        };
      });

      const guarda = r.sinTest
        ? {
            url: new URL(page.url()).pathname,
            aviso: await page.getByText(/Primero, conozcámonos/).isVisible(),
            animalesVisibles: await page.locator('a[href^="/mascota/"], img[alt*="foto"]').count(),
          }
        : null;

      summary[`${info.project.name} ${r.path}${r.sinTest ? " (sin test)" : ""}`] = {
        guarda,
        captura: file,
        bannerDemo: demoBanner,
        axe: violations,
        desbordeHorizontal: layout.scrollW > layout.clientW ? `${layout.scrollW}>${layout.clientW}` : false,
        objetivosTactilesPequenos: layout.smallTargets.length,
        ejemplosPequenos: layout.smallTargets.slice(0, 8),
        mojibake: layout.mojibake,
        textoRechazo: layout.rechaz,
        h1: layout.h1,
        title: layout.title,
        lang: layout.lang,
        erroresConsola: journal.console.filter((c) => c.type === "error").map((c) => c.text),
        erroresPagina: journal.pageErrors,
      };
      expect(demoBanner, "Debe verse el banner de Modo Demo").toBe(true);
      if (guarda) {
        expect(guarda.url, "Sin test, el catálogo y la ficha llevan al test").toBe("/test");
        expect(guarda.aviso, "Texto cálido de la guarda").toBe(true);
        expect(guarda.animalesVisibles, "Sin test no se ve ningún animal").toBe(0);
        expect(layout.rechaz, "Nunca 'rechazado'").toBe(false);
      }
      if (r.conTest) expect(new URL(page.url()).pathname, "Con el test hecho se ve la ruta pedida").toBe(r.path.split("?")[0]);
    });
  }

  test.afterAll(async ({}, info) => {
    saveEvidence(`b1-rutas-${info.project.name}`, summary);
  });
});
