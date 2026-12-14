/**
 * Utilidades de las specs de la V2 (10 y 11): axe, capturas y el recorrido del Test V2.
 * Evidencia de D3: docs/diseno/aleya-2.0/evidencias/d3/ (axe/, capturas/<ancho>x<alto>/).
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { expect, optionText, ROOT, type Persona } from "./_helpers";

export const EVID_D3 = join(ROOT, "docs", "diseno", "aleya-2.0", "evidencias", "d3");
export const ETIQUETAS_AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
export const AVISO_VISTO = "aleya:aviso-estafas-visto-v1";

/** Espera a que terminen las animaciones finitas (axe mide el color final). */
export async function sinAnimaciones(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

export async function axeD3(page: Page, info: TestInfo, nombre: string, incluir?: string) {
  await sinAnimaciones(page);
  let b = new AxeBuilder({ page }).withTags(ETIQUETAS_AXE);
  if (incluir) b = b.include(incluir);
  const r = await b.analyze();
  const violaciones = r.violations.map((v) => ({ id: v.id, impacto: v.impact, ayuda: v.help, nodos: v.nodes.slice(0, 4).map((n) => n.target.join(" ")) }));
  const dir = join(EVID_D3, "axe", info.project.name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${nombre}.json`), JSON.stringify({ url: page.url(), revisadas: r.passes.length, violaciones }, null, 2));
  return violaciones;
}

export async function capturaD3(page: Page, nombre: string, fullPage = false) {
  const v = page.viewportSize()!;
  const dir = join(EVID_D3, "capturas", `${v.width}x${v.height}`);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${nombre}.jpg`), type: "jpeg", quality: 60, fullPage, scale: "css", animations: "disabled" });
}

/** Marca el aviso antiestafa como visto antes de cargar (para revisar lo demás sin el diálogo encima). */
export async function avisoYaVisto(page: Page) {
  await page.addInitScript((k) => localStorage.setItem(k, "true"), AVISO_VISTO);
}

const HINT_VIVIENDA: Record<Persona["housing"], string> = {
  Apartamento: "Sin patio propio",
  Casa: "Sin patio cerrado",
  "Casa con patio": "Patio o solar cerrado",
};

/** "Antes de empezar" del Test V2, ya abierto en /test (no navega: conserva el estado de la guarda). */
export async function llenarAntesDeEmpezar(page: Page, p: Persona) {
  await page.getByLabel(/¿Cómo te llamamos\?/).fill(p.name);
  await page.getByRole("radio", { name: new RegExp(p.city) }).click();
  await page.getByRole("button", { name: new RegExp(`^${p.housing} ${HINT_VIVIENDA[p.housing]}`) }).click();
  if (p.nets) await page.getByRole("button", { name: /mallas en ventanas/ }).click();
}

/** Elige la opción por su texto del JSON (no importa el orden barajado) y continúa. */
export async function responderSituacion(page: Page, i: number, optionId: string) {
  await expect(page.getByText(`Situación ${i + 1} de 7`)).toBeVisible();
  await page.locator("label").filter({ hasText: optionText(optionId).slice(0, 50) }).click();
  await page.getByRole("button", { name: i === 6 ? "Ver mi resultado" : "Continuar" }).click();
}

/** Responde las 7 situaciones del Test V2 (ya en la situación 1). */
export async function responderSituaciones(page: Page, p: Persona) {
  for (let i = 0; i < p.answers.length; i++) await responderSituacion(page, i, p.answers[i]!);
}

/** Recorrido completo del Test V2 desde /test hasta el resultado ("Llegaste a casa." o la Pausa). */
export async function completarTestV2(page: Page, p: Persona, base = "") {
  await page.goto(`${base}/test`);
  await llenarAntesDeEmpezar(page, p);
  await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
  await responderSituaciones(page, p);
  await expect(page.getByRole("heading", { level: 1, name: /Llegaste a casa\.|Hoy tu mejor forma de ayudar es otra\./ })).toBeVisible();
}

/** Test V2 completo + "Ver mis compatibles" (o "Ver casos que buscan padrino"): deja el perfil guardado. */
export async function completarYGuardarV2(page: Page, p: Persona, base = "") {
  await completarTestV2(page, p, base);
  const pausa = await page.getByRole("heading", { level: 1, name: /Hoy tu mejor forma/ }).count();
  await page.getByRole("button", { name: pausa ? /Ver casos que buscan padrino/ : /Ver mis compatibles/ }).click();
  await expect(page).toHaveURL(/\/catalogo/);
}

export interface SemillaAnimal {
  id: string;
  name: string;
  status: string;
  city: "Riohacha" | "Armenia";
  accepts: boolean;
}

/** Animales de la demo, leídos de src/data/demo-seed.ts (id, nombre, estado, ciudad). */
export function semillaDemo(): SemillaAnimal[] {
  const texto = readFileSync(join(ROOT, "src", "data", "demo-seed.ts"), "utf8");
  const bloques = texto.split(/\r?\n {2}\{\r?\n {4}id: "/).slice(1);
  return bloques.map((b) => {
    const id = b.slice(0, b.indexOf('"'));
    const campo = (k: string) => new RegExp(`\\b${k}: "([^"]+)"`).exec(b)?.[1] ?? "";
    return {
      id,
      name: campo("name"),
      status: campo("status"),
      city: campo("city") as SemillaAnimal["city"],
      accepts: /acceptsRemoteSponsorship: true/.test(b),
    };
  });
}

/** Lee un valor del almacén clave/valor de la bóveda IndexedDB (aleya-boveda / clave_valor). */
export async function leerBoveda<T = unknown>(page: Page, clave: string): Promise<T | null> {
  return page.evaluate(
    (k) =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open("aleya-boveda");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("clave_valor")) return resolve(null);
          const g = db.transaction("clave_valor", "readonly").objectStore("clave_valor").get(k);
          g.onsuccess = () => resolve(g.result ?? null);
          g.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      }),
    clave,
  ) as Promise<T | null>;
}
