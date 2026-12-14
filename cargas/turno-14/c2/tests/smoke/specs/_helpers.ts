/**
 * Utilidades compartidas de los smoke tests de auditoría.
 * - Registra consola, errores de página y peticiones de red de cada prueba.
 * - Aborta cualquier navegación a WhatsApp (nunca se envía un mensaje real).
 * - Falla si la app intenta hablar con un Supabase remoto (*.supabase.co).
 */
import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, "..", "..", "..");
// EVID_SUBDIR (p. ej. "a3") separa la evidencia de cada fase y no pisa la de B1/B2.
export const EVID = join(ROOT, "docs", "auditoria", "evidencias", process.env.EVID_SUBDIR ?? "");
/** true cuando BASE_URL apunta a un despliegue real (https), p. ej. el dominio de Amplify. */
export const REMOTE = /^https:\/\//.test(process.env.BASE_URL ?? "");
const LOG_DIR = resolve(here, "..", "test-results", "logs");

export interface Journal {
  console: Array<{ type: string; text: string; url: string }>;
  pageErrors: string[];
  requests: string[];
  blockedWhatsApp: string[];
  remoteSupabase: string[];
}

export const test = base.extend<{ journal: Journal }>({
  journal: async ({ page }, use, testInfo) => {
    const j: Journal = { console: [], pageErrors: [], requests: [], blockedWhatsApp: [], remoteSupabase: [] };
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") j.console.push({ type: m.type(), text: m.text().slice(0, 500), url: page.url() });
    });
    page.on("pageerror", (e) => j.pageErrors.push(`${e.name}: ${e.message}`.slice(0, 500)));
    page.on("request", (r) => {
      const u = r.url();
      if (!u.startsWith("data:") && !u.startsWith("blob:")) j.requests.push(`${r.method()} ${u}`);
      if (/\.supabase\.co/i.test(u)) j.remoteSupabase.push(u);
    });
    await page.context().route(/https:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\/.*/, (route) => {
      j.blockedWhatsApp.push(route.request().url());
      return route.abort();
    });
    await use(j);
    mkdirSync(LOG_DIR, { recursive: true });
    const name = `${testInfo.project.name}__${testInfo.titlePath.slice(1).join("__")}`.replace(/[^\w.-]+/g, "_").slice(0, 150);
    writeFileSync(join(LOG_DIR, `${name}.json`), JSON.stringify(j, null, 2));
    // Contra el despliegue real (REMOTE) la app SÍ habla con su Supabase de demo.
    if (!REMOTE) expect(j.remoteSupabase, "La app NO debe contactar un Supabase remoto durante la auditoría").toEqual([]);
  },
});

export { expect };

/** Captura liviana (JPEG) en docs/auditoria/evidencias/<proyecto>/<nombre>.jpg */
export async function shot(page: Page, info: TestInfo, name: string, fullPage = true): Promise<string> {
  const dir = join(EVID, info.project.name);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 55, fullPage });
  return `evidencias/${info.project.name}/${name}.jpg`;
}

/** Guarda un JSON de evidencia en docs/auditoria/evidencias/datos/ */
export function saveEvidence(name: string, data: unknown): string {
  const dir = join(EVID, "datos");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json`), JSON.stringify(data, null, 2));
  return `evidencias/datos/${name}.json`;
}

interface TestJson {
  questions: Array<{ id: string; options: Array<{ id: string; text: string }> }>;
}
export const TEST_DATA: TestJson = JSON.parse(readFileSync(join(ROOT, "src", "data", "psychometric-test.json"), "utf8"));

export function optionText(optionId: string): string {
  for (const q of TEST_DATA.questions) {
    const o = q.options.find((x) => x.id === optionId);
    if (o) return o.text;
  }
  throw new Error(`Opción ${optionId} no existe`);
}

export interface Persona {
  name: string;
  city: "Riohacha" | "Armenia";
  housing: "Apartamento" | "Casa" | "Casa con patio";
  nets: boolean;
  answers: string[]; // 7 ids de opción, en orden q1..q7
}

export const PERSONAS = {
  compatible: {
    name: "Laura Prueba",
    city: "Riohacha",
    housing: "Casa con patio",
    nets: true,
    answers: ["q1_a", "q2_a", "q3_a", "q4_a", "q5_b", "q6_a", "q7_a"],
  },
  riesgo: {
    name: "Pedro Riesgo",
    city: "Armenia",
    housing: "Apartamento",
    nets: false,
    answers: ["q1_d", "q2_d", "q3_d", "q4_c", "q5_d", "q6_d", "q7_d"],
  },
  // S2 · DOM-02: perfil compatible salvo la vivienda (q4_c → SIN_PERMISO_VIVIENDA, bandera de CONTEXTO).
  permiso: {
    name: "Pablo Permiso",
    city: "Armenia",
    housing: "Casa con patio",
    nets: true,
    answers: ["q1_a", "q2_a", "q3_a", "q4_c", "q5_b", "q6_a", "q7_a"],
  },
  mudanza: {
    name: "Ana Mudanza",
    city: "Armenia",
    housing: "Apartamento",
    nets: true,
    answers: ["q1_a", "q2_b", "q3_b", "q4_d", "q5_b", "q6_a", "q7_b"],
  },
} satisfies Record<string, Persona>;

/** Completa el test psicométrico desde /test y se detiene en "Tu resultado" (aún sin guardar el perfil). */
export async function completeTest(page: Page, p: Persona, base = ""): Promise<void> {
  await page.goto(`${base}/test`);
  await page.getByPlaceholder("Tu nombre o apodo").fill(p.name);
  await page.getByRole("radio", { name: new RegExp(p.city) }).click();
  const housingButtons = page.locator("fieldset button");
  await housingButtons.filter({ hasText: new RegExp(`^.{0,4}${p.housing}`) }).first().click();
  if (p.nets) await page.getByRole("button", { name: /mallas en ventanas/ }).click();
  await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
  for (let i = 0; i < p.answers.length; i++) {
    await expect(page.getByText(`Situación ${i + 1} de 7`)).toBeVisible();
    await page.getByRole("button", { name: optionText(p.answers[i]!).slice(0, 60) }).click();
  }
  await expect(page.getByText("Tu resultado")).toBeVisible();
}

/**
 * S2 · "Catálogo solo tras el test": completa el test, pulsa "Ver animales compatibles conmigo"
 * (eso guarda el perfil en este navegador) y espera el catálogo. Úsalo antes de entrar a
 * /catalogo o /mascota/:id. `base` sirve para otro origen (p. ej. el :4174 de la spec 06).
 */
export async function completeTestAndSave(page: Page, p: Persona = PERSONAS.compatible, base = ""): Promise<void> {
  await completeTest(page, p, base);
  await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
  await expect(page).toHaveURL(/\/catalogo/);
}

/** Espera hasta 5 s a que el locator sea visible; devuelve true/false sin lanzar. */
export async function seen(locator: import("@playwright/test").Locator, timeout = 5000): Promise<boolean> {
  return locator
    .first()
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

/** Busca un texto en las 4 bandejas del Semáforo; devuelve la bandeja donde aparece. */
export async function findInPanel(page: Page, city: "Riohacha" | "Armenia", text: RegExp): Promise<string | null> {
  await page.goto("/panel");
  await page.getByRole("radio", { name: new RegExp(city) }).first().click();
  await seen(page.getByText(/Semáforo de solicitudes/));
  await page.waitForTimeout(500);
  for (const b of ["Verde", "Amarillo", "Rojo", "Gestionados"]) {
    await page.getByRole("button", { name: new RegExp(`^${b}`) }).click();
    if (await seen(page.getByText(text), 1200)) return b;
  }
  return null;
}

/** Lee todo lo que la app dejó en localStorage (prefijo aleya:). */
export async function appLocalStorage(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!k.startsWith("aleya:")) continue;
      try {
        out[k] = JSON.parse(localStorage.getItem(k)!);
      } catch {
        out[k] = localStorage.getItem(k);
      }
    }
    return out;
  });
}

/** Lee las claves del almacén clave/valor de la bóveda IndexedDB. */
export async function vaultKeys(page: Page): Promise<{ kv: string[]; outbox: number }> {
  return page.evaluate(
    () =>
      new Promise<{ kv: string[]; outbox: number }>((resolve) => {
        const req = indexedDB.open("aleya-boveda");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("clave_valor")) return resolve({ kv: [], outbox: 0 });
          const tx = db.transaction(["clave_valor", "bandeja_salida"], "readonly");
          const k = tx.objectStore("clave_valor").getAllKeys();
          const c = tx.objectStore("bandeja_salida").count();
          tx.oncomplete = () => resolve({ kv: (k.result as IDBValidKey[]).map(String), outbox: c.result });
        };
        req.onerror = () => resolve({ kv: [], outbox: -1 });
      }),
  );
}
