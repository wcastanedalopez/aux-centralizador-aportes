/**
 * S6 · D3 · FLUJO DE ADOPCIÓN V2 (Test, Pausa, Catálogo, Ficha, Postulación, Confirmación)
 * contra builds con VITE_UI_V2=1 (smoke:audit los arma; D-051):
 *  - V2_URL        build --mode demo con la V2 (sin PREVIEW).
 *  - V2_ANON_URL   la V2 con un Supabase FALSO local (127.0.0.1:54399, interceptado: get_catalog y
 *                  submit_application); nunca sale a la red.
 *  - V2_PREVIA_URL igual con VITE_UI_V2_PREVIEW=1 (código, "Mi proceso" y "Qué pasa ahora", como demostración).
 *  - BASE_URL / V1_ANON_URL: los builds con la bandera APAGADA (V1), para la VERIFICACIÓN EXTRA (paridad).
 * Sin la variable correspondiente, el bloque se omite.
 * Evidencia: docs/diseno/aleya-2.0/evidencias/d3/ (axe/, capturas/<ancho>x<alto>/, paridad-*.json).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import { completeTest, expect, optionText, PERSONAS, saveEvidence, TEST_DATA, test, type Persona } from "./_helpers";
import {
  avisoYaVisto,
  axeD3,
  capturaD3,
  completarTestV2,
  completarYGuardarV2,
  EVID_D3,
  leerBoveda,
  llenarAntesDeEmpezar,
  responderSituacion,
  responderSituaciones,
  semillaDemo,
} from "./_v2";

const V2 = process.env.V2_URL;
const ANON = process.env.V2_ANON_URL;
const PREVIA = process.env.V2_PREVIA_URL;
const V1 = process.env.BASE_URL;
const V1_ANON = process.env.V1_ANON_URL;

const BRISA = "00000000-0000-4000-8000-000000000101"; // Riohacha, DISPONIBLE_ADOPCION
const ARENA = "00000000-0000-4000-8000-000000000102"; // Riohacha, EN_RECUPERACION_APADRINABLE
const TINTO = "00000000-0000-4000-8000-000000000201"; // Armenia, DISPONIBLE_ADOPCION
const SEMILLA = semillaDemo();

// Lo que el adoptante nunca debe ver (D-021, D-034).
const FLAGS = (TEST_DATA as unknown as { flags: Record<string, { foundationMessage: string; adopterMessage: string }> }).flags;
const MENSAJES_FUNDACION = Object.values(FLAGS).map((f) => f.foundationMessage);
const textosInternos = (cuerpo: string) => MENSAJES_FUNDACION.filter((m) => cuerpo.includes(m.slice(0, 40)));
const ROJOS = '[class*="semaforo-rojo"], [class*="bg-rose-"], [class*="bg-red-"], [class*="text-error"]';

async function sinVozNativa(page: Page) {
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
  });
}

/** Acciones que la Ficha V2 ofrece: tipo → habilitada. */
async function accionesV2(page: Page): Promise<Record<string, boolean>> {
  const salida: Record<string, boolean> = {};
  for (const el of await page.locator("[data-accion] >> visible=true").all()) {
    const tipo = (await el.getAttribute("data-accion"))!;
    salida[tipo] = salida[tipo] === false ? false : await el.isEnabled();
  }
  return salida;
}

/** Porcentajes de afinidad de las tarjetas, en el orden en que aparecen. */
async function afinidades(page: Page): Promise<number[]> {
  const etiquetas = await page.locator('[data-prueba="tarjeta-animal"] [role="img"][aria-label$="de afinidad"]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  return etiquetas.map((e) => Number(/^(\d+)/.exec(e)![1]));
}

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · flujo de adopción (build demo con VITE_UI_V2=1)", () => {
  test.skip(!V2, "Sin V2_URL no hay build con la V2");
  test.use({ baseURL: V2 });

  test.beforeEach(async ({ page }) => avisoYaVisto(page));

  test("Guarda del test (spec 02 en la V2): /catalogo, /catalogo?modo=apadrinar y /mascota/:id piden el test y vuelven a la ruta pedida", async ({ page, journal }) => {
    void journal;
    for (const destino of ["/catalogo", "/catalogo?modo=apadrinar", `/mascota/${BRISA}`]) {
      await page.goto(destino);
      await expect(page).toHaveURL(/\/test$/);
      const aviso = page.locator('[data-prueba="aviso-guarda-test"]');
      await expect(aviso).toBeVisible();
      await expect(aviso).toContainText("Primero, conozcámonos");
      // Sin test no se pinta ningún animal.
      await expect(page.locator('a[href^="/mascota/"]')).toHaveCount(0);
      await expect(page.locator('[data-prueba="tarjeta-animal"]')).toHaveCount(0);
      await llenarAntesDeEmpezar(page, PERSONAS.compatible);
      await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
      await responderSituaciones(page, PERSONAS.compatible);
      await page.getByRole("button", { name: /Ver mis compatibles/ }).click();
      await expect(page).toHaveURL(new RegExp(destino.replace(/[?/]/g, "\\$&") + "$"));
      // Para la siguiente vuelta: se borra el test de este navegador.
      await page.evaluate(() => localStorage.clear());
    }
  });

  test("Test V2: «Antes de empezar» (no cuenta en N/7), ciudad única, progreso, «Elige una opción», sin cromado y axe", async ({ page, journal }, info) => {
    void journal;
    await page.goto("/test");
    await expect(page.getByRole("heading", { level: 1, name: "Descubre qué compañero encaja con tu vida" })).toBeVisible();
    // Sin barra de progreso ni cromado público en "Antes de empezar".
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.locator("header a[aria-label='Aleya, inicio']")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Principal" })).toHaveCount(0);
    // Ciudad: solo Riohacha y Armenia, nunca "Otro".
    await expect(page.getByRole("radio")).toHaveCount(2);
    await expect(page.getByText("Otro", { exact: true })).toHaveCount(0);
    // Vivienda: las 3 opciones de la V1.
    for (const [nombre, hint] of [["Apartamento", "Sin patio propio"], ["Casa", "Sin patio cerrado"], ["Casa con patio", "Patio o solar cerrado"]]) {
      await expect(page.getByRole("button", { name: new RegExp(`^${nombre} ${hint}`) })).toBeVisible();
    }
    const empezar = page.getByRole("button", { name: /Empezar las 7 situaciones/ });
    await expect(empezar).toBeDisabled();
    expect(await axeD3(page, info, "test-antes-de-empezar")).toEqual([]);
    await capturaD3(page, "test-antes-de-empezar");

    await llenarAntesDeEmpezar(page, PERSONAS.compatible);
    await expect(empezar).toBeEnabled();
    await empezar.click();

    // Situación 1: progreso, texto del JSON, botón deshabilitado hasta elegir.
    const barra = page.getByRole("progressbar", { name: "Avance del test" });
    await expect(barra).toHaveAttribute("aria-valuetext", "Situación 1 de 7");
    await expect(page.getByRole("heading", { level: 1, name: (TEST_DATA as unknown as { questions: Array<{ title: string }> }).questions[0]!.title })).toBeVisible();
    const continuar = page.getByRole("button", { name: "Elige una opción" });
    await expect(continuar).toBeDisabled();
    await expect(page.locator("fieldset label")).toHaveCount(4);
    expect(await axeD3(page, info, "test-situacion-1")).toEqual([]);
    await capturaD3(page, "test-situacion-1");
    await page.locator("label").filter({ hasText: optionText("q1_a").slice(0, 50) }).click();
    await expect(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
    expect(await axeD3(page, info, "test-situacion-1-elegida")).toEqual([]);

    // Resultado "Llegaste a casa." con el motor sin cambios.
    await page.getByRole("button", { name: "Continuar" }).click();
    for (let i = 1; i < 7; i++) await responderSituacion(page, i, PERSONAS.compatible.answers[i]!);
    await expect(page.getByRole("heading", { level: 1, name: "Llegaste a casa." })).toBeVisible();
    await expect(page.getByText("Test completo · 7 de 7")).toBeVisible();
    await expect(page.getByText("Tu hogar, en tres ideas")).toBeVisible();
    await expect(page.getByRole("button", { name: "Repetir el recorrido" })).toBeVisible();
    expect(await page.locator(ROJOS).count()).toBe(0);
    expect(textosInternos(await page.locator("body").innerText())).toEqual([]);
    expect(await axeD3(page, info, "test-resultado")).toEqual([]);
    await capturaD3(page, "test-resultado");
  });

  test("Test V2: ListenButton oculto sin speechSynthesis y visible con ella", async ({ page, browser, journal }, info) => {
    void journal;
    await page.goto("/test");
    await llenarAntesDeEmpezar(page, PERSONAS.compatible);
    await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
    await expect(page.getByRole("button", { name: "Escuchar" })).toBeVisible();
    // Sin speechSynthesis (navegador sin voz): no se ofrece algo que no funciona.
    const ctxSinVoz = await browser.newContext({ ...info.project.use, baseURL: new URL(page.url()).origin }); // contexto limpio: sin el borrador de la primera página
    const otra = await ctxSinVoz.newPage();
    await avisoYaVisto(otra);
    await sinVozNativa(otra);
    await otra.goto("/test");
    await llenarAntesDeEmpezar(otra, PERSONAS.compatible);
    await otra.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
    await expect(otra.getByText("Situación 1 de 7")).toBeVisible();
    await expect(otra.getByRole("button", { name: /Escuchar|Detener/ })).toHaveCount(0);
    await ctxSinVoz.close();
  });

  test("Test V2: atajos 1–4 y Enter solo en las situaciones y desde 1024 px", async ({ page, journal }) => {
    void journal;
    await page.goto("/test");
    // «Antes de empezar»: teclear en el campo de nombre no dispara nada.
    await page.getByLabel(/¿Cómo te llamamos\?/).focus();
    await page.keyboard.type("123");
    await expect(page.getByLabel(/¿Cómo te llamamos\?/)).toHaveValue("123");
    await page.getByLabel(/¿Cómo te llamamos\?/).fill("");
    await llenarAntesDeEmpezar(page, PERSONAS.compatible);
    await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
    await expect(page.getByText("Situación 1 de 7")).toBeVisible();

    const activas = () => page.locator('fieldset label[data-activa="si"]').count();
    // Menos de 1024 px: los atajos no hacen nada.
    await page.setViewportSize({ width: 1023, height: 800 });
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    await page.keyboard.press("2");
    expect(await activas()).toBe(0);
    // Desde 1024 px: 2 elige la segunda opción mostrada y Enter continúa.
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.keyboard.press("2");
    expect(await activas()).toBe(1);
    expect(await page.locator("fieldset label").nth(1).getAttribute("data-activa")).toBe("si");
    await page.keyboard.press("5"); // no existe la opción 5
    expect(await page.locator("fieldset label").nth(1).getAttribute("data-activa")).toBe("si");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Situación 2 de 7")).toBeVisible();
    // Con Enter y sin elegir no avanza.
    await page.keyboard.press("Enter");
    await expect(page.getByText("Situación 2 de 7")).toBeVisible();
    // Con un modificador no se interpreta (Ctrl+1 cambia de pestaña en el navegador).
    await page.keyboard.press("Control+1");
    expect(await activas()).toBe(0);
    // Fuera del test no hay atajos: en el Inicio, 1 y Enter no cambian nada.
    await page.goto("/privacidad");
    await page.keyboard.press("1");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/privacidad$/);
  });

  test("Pausa (perfil con bandera de bienestar): motivos reales, sin «rechazado», alternativa de apadrinar y axe", async ({ page, journal }, info) => {
    void journal;
    await completarTestV2(page, PERSONAS.riesgo);
    await expect(page.getByRole("heading", { level: 1, name: "Hoy tu mejor forma de ayudar es otra." })).toBeVisible();
    await expect(page.getByText("Gracias por tu honestidad. Esto es lo que vimos, sin rodeos.")).toBeVisible();
    await expect(page.getByText("Otra forma de ayudar")).toBeVisible();
    // Dentro del cromado público (con navegación).
    await expect(page.getByRole("navigation", { name: "Principal" }).first()).toBeAttached();
    const cuerpo = await page.locator("main").innerText();
    expect(textosInternos(cuerpo)).toEqual([]);
    expect(cuerpo.toLowerCase()).not.toContain("rechazad");
    // Motivos = adopterMessage de las banderas del perfil.
    const mensajes = Object.values(FLAGS).map((f) => f.adopterMessage);
    expect(mensajes.filter((m) => cuerpo.includes(m.slice(0, 30))).length).toBeGreaterThan(0);
    // Lo que el backend aún no tiene no se inventa (D-025).
    for (const ausente of ["Ya tengo el permiso", "Voluntariado un sábado", "Podrás postularte de nuevo", "30 días"]) expect(cuerpo).not.toContain(ausente);
    expect(await page.locator(ROJOS).count()).toBe(0);
    expect(await axeD3(page, info, "pausa")).toEqual([]);
    await capturaD3(page, "pausa");
    await page.getByRole("button", { name: /Ver casos que buscan padrino/ }).click();
    await expect(page).toHaveURL(/\/catalogo\?modo=apadrinar$/);
    // «Repetir el recorrido» devuelve a «Antes de empezar».
    await page.evaluate(() => localStorage.clear());
    await completarTestV2(page, PERSONAS.riesgo);
    await page.getByRole("button", { name: "Repetir el recorrido" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Descubre qué compañero encaja con tu vida" })).toBeVisible();
  });

  test("Catálogo V2: solo la ciudad elegida, orden por afinidad, filtros, sin textos internos ni rojo y axe", async ({ page, journal }, info) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.compatible); // Riohacha
    await expect(page.getByRole("heading", { level: 1, name: "Tus compatibles en Riohacha" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const tarjetas = page.locator('[data-prueba="tarjeta-animal"]');
    await expect(tarjetas.first()).toBeVisible();
    const ids = await tarjetas.evaluateAll((els) => els.map((e) => e.getAttribute("data-pet")!));
    const esperados = SEMILLA.filter((a) => a.city === "Riohacha" && (a.status === "DISPONIBLE_ADOPCION" || a.status === "URGENTE_HOGAR_PASO")).map((a) => a.id);
    expect([...ids].sort()).toEqual([...esperados].sort());
    const porcentajes = await afinidades(page);
    expect(porcentajes).toEqual([...porcentajes].sort((a, b) => b - a));
    await expect(page.getByText("Mayor afinidad").first()).toBeAttached();
    await expect(page.getByText("Solo ves animales de tu ciudad.")).toBeVisible();
    await expect(page.getByText("Catálogo abierto con tu test")).toBeVisible();
    await expect(page.getByText("Este celular recuerda tu test")).toBeVisible();
    // Barra de filtros con estado (aria-pressed) y conteo.
    const barra = page.getByRole("toolbar", { name: "Filtros del catálogo" });
    await expect(barra.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
    await barra.getByRole("button", { name: "Gatos" }).click();
    await expect(barra.getByRole("button", { name: "Gatos" })).toHaveAttribute("aria-pressed", "true");
    await barra.getByRole("button", { name: "Todos" }).click();
    // Sin foundationMessage, sin knock-outs y sin insignias rojas.
    const cuerpo = await page.locator("body").innerText();
    expect(textosInternos(cuerpo)).toEqual([]);
    expect(await page.locator(ROJOS).count()).toBe(0);
    expect(await axeD3(page, info, "catalogo")).toEqual([]);
    await capturaD3(page, "catalogo");
    await capturaD3(page, "catalogo-completo", true);

    // ?modo=apadrinar: sigue la ciudad elegida (Riohacha), nunca mezcla Armenia en la grilla.
    await barra.getByRole("button", { name: "Apadrinar u hogar de paso" }).click();
    await expect(page).toHaveURL(/\/catalogo\?modo=apadrinar$/);
    await page.waitForLoadState("networkidle");
    const apadrinables = SEMILLA.filter((a) => a.city === "Riohacha" && a.status !== "DISPONIBLE_ADOPCION" && a.status !== "ADOPTADO").map((a) => a.id);
    await expect
      .poll(async () => [...(await tarjetas.evaluateAll((els) => els.map((e) => e.getAttribute("data-pet")!)))].sort())
      .toEqual([...apadrinables].sort());
    // Cambiar la ciudad cambia la grilla (Armenia): solo animales de Armenia.
    await page.getByRole("button", { name: /Ciudad: Riohacha/ }).first().click();
    await page.getByRole("radio", { name: /Armenia/ }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1, name: "Tus compatibles en Armenia" })).toBeVisible();
    const idsArmenia = await tarjetas.evaluateAll((els) => els.map((e) => e.getAttribute("data-pet")!));
    expect(idsArmenia.every((id) => SEMILLA.find((a) => a.id === id)?.city === "Armenia")).toBe(true);
    expect(await axeD3(page, info, "catalogo-apadrinar")).toEqual([]);
    await capturaD3(page, "catalogo-apadrinar");
  });

  test("Ficha V2 (perfil compatible): secciones reales, sin datos inventados, acciones y axe", async ({ page, journal }, info) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.compatible);
    await page.goto(`/mascota/${BRISA}`);
    await expect(page.getByRole("heading", { level: 1, name: "Brisa" }).first()).toBeAttached();
    await page.waitForLoadState("networkidle");
    for (const s of ["Por qué encajan", "Su historia", "Salud", "Apadrinar", "Su fundación"]) await expect(page.getByRole("heading", { level: 2, name: s })).toBeVisible();
    const cuerpo = await page.locator("body").innerText();
    // Datos que el backend no tiene: se omiten, no se inventan.
    for (const inventado of ["Desparasitada", "Ver las 6 fotos", "Ver fundación", "$60.000", "Faltan $"]) expect(cuerpo).not.toContain(inventado);
    expect(textosInternos(cuerpo)).toEqual([]);
    expect(await page.locator(ROJOS).count()).toBe(0);
    expect(cuerpo).toContain("Vacunas al día");
    expect(cuerpo).toContain("Esterilizado(a)");
    const acciones = await accionesV2(page);
    expect(Object.keys(acciones).sort()).toEqual(["ADOPCION", "APADRINAMIENTO", "HOGAR_DE_PASO"]);
    expect(acciones.ADOPCION).toBe(true);
    const v = page.viewportSize()!;
    // Celular: barra fija de postulación y sin menú inferior (sin doble barra); escritorio: columna lateral.
    if (v.width < 1024) {
      await expect(page.locator('[data-prueba="barra-postular"]')).toBeVisible();
      await expect(page.locator('nav[data-variante="publico"]')).toHaveCount(0);
    }
    expect(await axeD3(page, info, "ficha-compatible")).toEqual([]);
    await capturaD3(page, "ficha-compatible");
    await capturaD3(page, "ficha-compatible-completa", true);
  });

  test("Ficha V2 (bandera de bienestar): solo «Apadrinar» y con ?postular=ADOPCION por URL también", async ({ page, journal }, info) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.riesgo); // Armenia, TENENCIA_AISLADA…
    await page.goto(`/mascota/${TINTO}`);
    await expect(page.getByRole("heading", { level: 1, name: "Tinto" }).first()).toBeAttached();
    await page.waitForLoadState("networkidle");
    expect(await accionesV2(page)).toEqual({ APADRINAMIENTO: true });
    await expect(page.locator('[data-prueba="solo-apadrinar"] >> visible=true')).toContainText("Tu forma de ayudar hoy: apadrinar");
    await expect(page.getByRole("button", { name: /Postularme para adoptar|Ser su hogar de paso/ })).toHaveCount(0);
    const cuerpo = await page.locator("body").innerText();
    expect(textosInternos(cuerpo)).toEqual([]);
    expect(await page.locator(ROJOS).count()).toBe(0);
    expect(await axeD3(page, info, "ficha-bienestar")).toEqual([]);
    await capturaD3(page, "ficha-bienestar");
    // Por la URL tampoco se abre adoptar ni hogar de paso (D-023, DOM-02).
    await page.goto(`/mascota/${TINTO}?postular=ADOPCION`);
    await expect(page.getByRole("heading", { level: 1, name: "Confirma tu hogar" })).toBeVisible();
    await expect(page.getByText("Apadrinar a", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByLabel(/Celular con WhatsApp/).fill("3001234567");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.locator("input[type=checkbox]")).toHaveCount(2); // en apadrinamiento solo las 2 legales
  });

  test("Ficha V2 (SIN_PERMISO_VIVIENDA, bandera de contexto): las mismas acciones que decide la V1", async ({ page, journal }) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.permiso); // Armenia
    await page.goto(`/mascota/${TINTO}`);
    await page.waitForLoadState("networkidle");
    const acciones = await accionesV2(page);
    expect(Object.keys(acciones).sort()).toEqual(["ADOPCION", "APADRINAMIENTO", "HOGAR_DE_PASO"]);
    expect(acciones.HOGAR_DE_PASO).toBe(true);
    expect(acciones.APADRINAMIENTO).toBe(true);
    // Si la adopción está bloqueada (FILTRO_ROJO), el aviso es neutro y no hay rojo ni «rechazado».
    if (!acciones.ADOPCION) {
      await expect(page.locator('[data-prueba="adopcion-bloqueada"] >> visible=true')).toContainText("no es segura para ninguno de los dos");
    }
    expect((await page.locator("body").innerText()).toLowerCase()).not.toContain("rechazad");
  });

  test("Postulación V2 (3 pasos): hogar del test, errores junto al campo, casillas desmarcadas, envío y Confirmación", async ({ page, journal }, info) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.compatible);
    await page.goto(`/mascota/${BRISA}`);
    await page.waitForLoadState("networkidle");
    await page.locator('[data-accion="ADOPCION"] >> visible=true').first().click();
    await expect(page).toHaveURL(/\?postular=ADOPCION$/);

    // Paso 1: Vivienda y Quiénes viven, tomados del test; sin patio, horario ni cédula.
    await expect(page.getByRole("heading", { level: 1, name: "Confirma tu hogar" })).toBeVisible();
    await expect(page.getByText("Paso 1 de 3")).toBeVisible();
    await expect(page.locator('[data-prueba="resumen-vivienda"]')).toContainText("Casa con patio");
    await expect(page.locator('[data-prueba="resumen-convivencia"]')).toContainText(optionText("q6_a").slice(0, 30));
    for (const ausente of [/patio o terraza cerrada/i, /Mejor horario/i, /Número de cédula/i]) await expect(page.getByText(ausente)).toHaveCount(0);
    // Sin cromado público en el formulario.
    await expect(page.getByRole("navigation", { name: "Principal" })).toHaveCount(0);
    expect(await axeD3(page, info, "postulacion-paso-1")).toEqual([]);
    await capturaD3(page, "postulacion-paso-1");
    await page.getByRole("button", { name: "Continuar" }).click();

    // Paso 2: error junto al campo (aria-invalid + aria-describedby) y único uso del rojo.
    await expect(page.getByRole("heading", { level: 1, name: "Tus datos" })).toBeVisible();
    const celular = page.getByLabel(/Celular con WhatsApp/);
    await page.getByRole("button", { name: "Continuar" }).click(); // vacío → error
    await expect(page.getByRole("heading", { level: 1, name: "Tus datos" })).toBeVisible();
    await expect(celular).toHaveAttribute("aria-invalid", "true");
    const describedby = (await celular.getAttribute("aria-describedby"))!;
    expect(describedby).toContain("-error");
    await expect(page.locator(`[id="${describedby.split(" ")[0]}"]`)).toContainText("Debe ser un celular colombiano de 10 dígitos que empiece por 3.");
    await expect(celular).toBeFocused();
    expect(await axeD3(page, info, "postulacion-paso-2-con-errores")).toEqual([]);
    await capturaD3(page, "postulacion-paso-2-error");
    await celular.fill("6012345678"); // fijo: inválido
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(celular).toHaveAttribute("aria-invalid", "true");
    await celular.fill("+57 300 123 4567");
    await expect(page.getByText("Se guardará como 300 123 4567")).toBeVisible();
    await expect(celular).not.toHaveAttribute("aria-invalid", "true");
    // Honeypot presente e invisible.
    await expect(page.locator('input[name="website"]')).toBeHidden();
    await page.getByRole("button", { name: "Continuar" }).click();

    // Paso 3: las 5 casillas de la V1, desmarcadas.
    await expect(page.getByRole("heading", { level: 1, name: "Antes de enviar" })).toBeVisible();
    const casillas = page.locator("input[type=checkbox]");
    await expect(casillas).toHaveCount(5);
    expect(await casillas.evaluateAll((els) => els.filter((e) => (e as HTMLInputElement).checked).length)).toBe(0);
    await expect(page.getByLabel(/Autorizo de forma previa/)).toBeVisible();
    await expect(page.getByRole("link", { name: "política de tratamiento de datos" })).toHaveAttribute("href", "/privacidad");
    const enviar = page.getByRole("button", { name: "Marca 5 casillas más" });
    await expect(enviar).toBeDisabled();
    expect(await axeD3(page, info, "postulacion-paso-3")).toEqual([]);
    await capturaD3(page, "postulacion-paso-3");
    for (let i = 0; i < 4; i++) await casillas.nth(i).check();
    await expect(page.getByRole("button", { name: "Marca 1 casilla más" })).toBeDisabled(); // falta el consentimiento Ley 1581
    await casillas.nth(4).check();
    await page.getByRole("button", { name: "Enviar postulación" }).click();

    // Confirmación: «Brisa ya sabe de ti.», mensaje real, WhatsApp, y recargar no reenvía.
    await expect(page.getByRole("heading", { level: 1, name: /Brisa ya sabe de/ })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/mascota/${BRISA}$`));
    await expect(page.locator('[data-prueba="mensaje-envio"]')).toContainText("Modo demo: tu solicitud aparece ya en el Semáforo");
    const wa = page.getByRole("link", { name: /Avisar a la fundación por WhatsApp/ });
    await expect(wa).toBeVisible();
    expect(decodeURIComponent((await wa.getAttribute("href")) ?? "")).toContain("Brisa");
    await expect(page.getByRole("link", { name: "Volver al inicio" })).toBeVisible();
    // Sin PREVIEW: nada de código, "Mi proceso" ni "Qué pasa ahora".
    for (const demo of ["Demostración", "Qué pasa ahora", "Ir a Mi proceso", "ALY-"]) await expect(page.getByText(demo)).toHaveCount(0);
    expect(await axeD3(page, info, "confirmacion")).toEqual([]);
    await capturaD3(page, "confirmacion");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Brisa" }).first()).toBeAttached();
    await expect(page.getByRole("heading", { level: 1, name: /ya sabe de/ })).toHaveCount(0);
    // La solicitud quedó en el almacén local y el WhatsApp no en el perfil guardado.
    const apps = await leerBoveda<Array<{ petId: string; type: string; applicantWhatsapp: string }>>(page, "demo-solicitudes");
    expect(apps?.[0]).toMatchObject({ petId: BRISA, type: "ADOPCION", applicantWhatsapp: "3001234567" });
    const perfil = await page.evaluate(() => JSON.parse(localStorage.getItem("aleya:perfil-adoptante-v2")!));
    expect(perfil.whatsapp).toBe("");
  });

  test("«Editar» en la postulación repite el test y vuelve a la postulación (sin el aviso de la guarda)", async ({ page, journal }) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.compatible);
    await page.goto(`/mascota/${BRISA}?postular=ADOPCION`);
    await page.getByRole("button", { name: /Editar vivienda/ }).click();
    await expect(page).toHaveURL(/\/test$/);
    await expect(page.locator('[data-prueba="aviso-guarda-test"]')).toHaveCount(0);
    await llenarAntesDeEmpezar(page, PERSONAS.mudanza);
    await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
    await responderSituaciones(page, PERSONAS.mudanza);
    await page.getByRole("button", { name: /Ver mis compatibles/ }).click();
    await expect(page).toHaveURL(new RegExp(`/mascota/${BRISA}\\?postular=ADOPCION$`));
  });

  test("Capturas a 390 × 844 de todo el flujo", async ({ page, journal }, info) => {
    void journal;
    test.skip(info.project.name !== "movil", "Las capturas de 390 × 844 se hacen una sola vez");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/test");
    await capturaD3(page, "test-antes-de-empezar");
    await completarYGuardarV2(page, PERSONAS.compatible);
    await capturaD3(page, "catalogo");
    await page.goto(`/mascota/${BRISA}`);
    await page.waitForLoadState("networkidle");
    await capturaD3(page, "ficha-compatible");
    await page.goto(`/mascota/${BRISA}?postular=ADOPCION`);
    await capturaD3(page, "postulacion-paso-1");
    await page.evaluate(() => localStorage.clear());
    await completarTestV2(page, PERSONAS.riesgo);
    await capturaD3(page, "pausa");
  });
});

// ════════════════════════════════════════════════════════════════════════════
test.describe("V2 · Confirmación con VITE_UI_V2_PREVIEW (demostración)", () => {
  test.skip(!PREVIA, "Sin V2_PREVIA_URL no hay build con PREVIEW");
  test.use({ baseURL: PREVIA });
  test.beforeEach(async ({ page }) => {
    await avisoYaVisto(page);
    await supabaseFalsoD3(page, []);
  });

  test("Con PREVIEW: el código, «Copiar», «Ir a Mi proceso» y «Qué pasa ahora» aparecen marcados como Demostración", async ({ page, journal }, info) => {
    void journal;
    await completarYGuardarV2(page, PERSONAS.compatible);
    await page.goto(`/mascota/${BRISA}?postular=ADOPCION`);
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByLabel(/Celular con WhatsApp/).fill("3001234567");
    await page.getByRole("button", { name: "Continuar" }).click();
    for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
    await page.getByRole("button", { name: "Enviar postulación" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /ya sabe de/ })).toBeVisible();
    const demo = page.locator('[data-prueba="demostracion"]');
    await expect(demo).toContainText("Demostración");
    await expect(demo).toContainText(/ALY-[A-Z0-9]{4}/);
    await expect(demo.getByRole("button", { name: "Copiar" })).toBeVisible();
    await expect(demo.getByRole("link", { name: "Ir a Mi proceso" })).toBeVisible();
    await expect(demo.getByRole("heading", { name: "Qué pasa ahora" })).toBeVisible();
    expect(await axeD3(page, info, "confirmacion-preview")).toEqual([]);
    await capturaD3(page, "confirmacion-preview");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Supabase FALSO (get_catalog y submit_application), interceptado: nada sale a la red.
const FALSO = "http://127.0.0.1:54399";
interface FilaCatalogo {
  id: string;
  name: string;
  species: "PERRO" | "GATO";
  sex: "HEMBRA" | "MACHO";
  size: "PEQUENO" | "MEDIANO" | "GRANDE";
  age_months: number;
  status: string;
  ciudad: "Riohacha" | "Armenia";
  vec: [number, number, number, number, number];
}
const FILAS: FilaCatalogo[] = [
  { id: BRISA, name: "Brisa", species: "PERRO", sex: "HEMBRA", size: "MEDIANO", age_months: 36, status: "DISPONIBLE_ADOPCION", ciudad: "Riohacha", vec: [2, 3, 1, 2, 5] },
  { id: ARENA, name: "Arena", species: "PERRO", sex: "HEMBRA", size: "PEQUENO", age_months: 10, status: "EN_RECUPERACION_APADRINABLE", ciudad: "Riohacha", vec: [2, 4, 3, 4, 4] },
  { id: TINTO, name: "Tinto", species: "PERRO", sex: "MACHO", size: "GRANDE", age_months: 60, status: "DISPONIBLE_ADOPCION", ciudad: "Armenia", vec: [3, 2, 2, 2, 4] },
  { id: "00000000-0000-4000-8000-000000000202", name: "Luna", species: "GATO", sex: "HEMBRA", size: "PEQUENO", age_months: 24, status: "DISPONIBLE_ADOPCION", ciudad: "Armenia", vec: [1, 1, 1, 2, 3] },
];
function filaRpc(f: FilaCatalogo) {
  return {
    id: f.id,
    name: f.name,
    species: f.species,
    sex: f.sex,
    size: f.size,
    age_months: f.age_months,
    status: f.status,
    ciudad: f.ciudad,
    org_id: "00000000-0000-4000-8000-0000000000a1",
    org_name: "Fundación Ficticia",
    org_verified: true,
    org_whatsapp: null,
    donation_channel: "Nequi de la fundación (ficticio)",
    is_sterilized: true,
    is_vaccinated: true,
    special_condition: null,
    story: `Historia ficticia de ${f.name} para la auditoría.`,
    photo_paths: [],
    lqip: null,
    requires_enclosed_yard: false,
    accepts_remote_sponsorship: true,
    vec_e: f.vec[0],
    vec_s: f.vec[1],
    vec_t: f.vec[2],
    vec_f: f.vec[3],
    vec_c: f.vec[4],
    created_at: "2026-12-01T00:00:00Z",
  };
}
/** Intercepta el Supabase falso. Devuelve la lista de cuerpos de submit_application. */
async function supabaseFalsoD3(page: Page, envios: unknown[]) {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await page.route(`${FALSO}/**`, async (route: Route) => {
    const req = route.request();
    const ruta = new URL(req.url()).pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (cuerpo: unknown) => route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    if (ruta.endsWith("/rpc/get_catalog")) return json(FILAS.map(filaRpc));
    if (ruta.endsWith("/rpc/submit_application")) {
      envios.push(req.postDataJSON());
      return json({ ok: true, id: (req.postDataJSON() as { p_payload: { id: string } }).p_payload.id });
    }
    return json([]);
  });
}

test.describe("V2 · con Supabase falso (visitante anónimo): catálogo y postulación por RPC", () => {
  test.skip(!ANON, "Sin V2_ANON_URL no hay build con Supabase falso");
  test.use({ baseURL: ANON });

  test("get_catalog → ciudad única y orden por afinidad; submit_application recibe el payload esperado", async ({ page, journal }, info) => {
    void journal;
    const envios: Array<{ p_payload: Record<string, unknown> }> = [];
    await avisoYaVisto(page);
    await supabaseFalsoD3(page, envios);
    await completarYGuardarV2(page, PERSONAS.compatible); // Riohacha
    await expect(page.locator('[data-prueba="tarjeta-animal"]').first()).toBeVisible(); // el catálogo llega por RPC
    await page.waitForLoadState("networkidle");
    const ids = await page.locator('[data-prueba="tarjeta-animal"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-pet")!));
    expect(ids).toEqual([BRISA]); // Arena es apadrinable (modo adoptar la oculta); Armenia no se mezcla
    expect(await axeD3(page, info, "catalogo-supabase-falso")).toEqual([]);
    await page.goto(`/mascota/${BRISA}?postular=ADOPCION`);
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByLabel(/Celular con WhatsApp/).fill("300 123 4567");
    await page.getByRole("button", { name: "Continuar" }).click();
    for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
    await page.getByRole("button", { name: "Enviar postulación" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /ya sabe de/ })).toBeVisible();
    await expect(page.locator('[data-prueba="mensaje-envio"]')).toContainText("Solicitud registrada. La fundación la verá en su semáforo de triaje.");
    expect(envios).toHaveLength(1);
    const p = envios[0]!.p_payload;
    expect(p).toMatchObject({ pet_id: BRISA, type: "ADOPCION", applicant_whatsapp: "3001234567", applicant_city: "Riohacha", housing_type: "CASA_CON_PATIO", website: "" });
    expect(Object.keys(p).sort()).toEqual(
      [
        "answers", "applicant_city", "applicant_name", "applicant_whatsapp", "client_score", "client_status", "consent_version", "has_landlord_permission",
        "has_safety_nets", "housing_type", "id", "is_rented", "pet_id", "test_version", "type", "website",
      ].sort(),
    );
    // Sin cédula ni datos que el backend no recibe.
    expect(JSON.stringify(p)).not.toMatch(/c[ée]dula|patio_cerrado|horario/i);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// VERIFICACIÓN EXTRA: con las mismas respuestas, el resultado del test, el perfil guardado, las acciones de la
// Ficha y la postulación guardada son IDÉNTICOS con la bandera apagada (V1) y encendida (V2).
interface Huella {
  perfil: Record<string, unknown>;
  acciones: { permitidas: string[]; adopcionBloqueada: boolean };
  afinidad: number;
  postulacion: Record<string, unknown> | null;
}
const IGNORAR_PERFIL = new Set(["completedAt", "whatsapp"]);

async function perfilGuardado(page: Page): Promise<Record<string, unknown>> {
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("aleya:perfil-adoptante-v2")!));
  for (const k of IGNORAR_PERFIL) delete p[k];
  return p;
}

/** V1 (bandera apagada): test → ficha → postulación con el tipo por defecto de la Ficha. */
async function huellaV1(page: Page, base: string, p: Persona, petId: string): Promise<Huella> {
  await page.goto(`${base}/`);
  await page.evaluate(() => localStorage.clear());
  await completeTest(page, p, base);
  await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
  await expect(page).toHaveURL(/\/catalogo/);
  const perfil = await perfilGuardado(page);
  await page.goto(`${base}/mascota/${petId}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const permitidas: string[] = [];
  for (const [tipo, etiqueta] of [["ADOPCION", /Adoptar/], ["HOGAR_DE_PASO", /Hogar de paso/], ["APADRINAMIENTO", /Apadrinar/]] as const) {
    if (await page.locator("button[aria-pressed]", { hasText: etiqueta }).count()) permitidas.push(tipo);
  }
  const bloqueada = (await page.getByText(/no es segura para ninguno de los dos/).count()) > 0;
  const afinidad = Number(/(\d+)% compatible/.exec(await page.locator("body").innerText())?.[1] ?? NaN);
  // Postulación: casillas, WhatsApp y envío.
  for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
  await page.getByPlaceholder("300 123 4567").fill("300 123 4567");
  const enviar = page.getByRole("button", { name: /Enviar solicitud pre-validada/ });
  let postulacion: Record<string, unknown> | null = null;
  if (await enviar.isEnabled()) {
    await enviar.click();
    await expect(page.getByText(/Modo demo: tu solicitud aparece/)).toBeVisible();
    const apps = await leerBoveda<Array<Record<string, unknown>>>(page, "demo-solicitudes");
    postulacion = apps?.[0] ? { ...apps[0], id: "·", createdAt: "·" } : null;
  }
  return { perfil, acciones: { permitidas, adopcionBloqueada: bloqueada }, afinidad, postulacion };
}

/** V2 (bandera encendida): el mismo recorrido con las pantallas V2. */
async function huellaV2(page: Page, base: string, p: Persona, petId: string): Promise<Huella> {
  await page.goto(`${base}/`);
  await page.evaluate(() => localStorage.clear());
  await completarYGuardarV2(page, p, base);
  const perfil = await perfilGuardado(page);
  await page.goto(`${base}/mascota/${petId}`);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
  await page.waitForLoadState("networkidle");
  const acciones = await accionesV2(page);
  const afinidad = Number(/^(\d+)/.exec((await page.locator('[role="img"][aria-label$="de afinidad"] >> visible=true').first().getAttribute("aria-label")) ?? "")?.[1] ?? NaN);
  const bloqueada = (await page.locator('[data-prueba="adopcion-bloqueada"] >> visible=true').count()) > 0;
  const permitidas = Object.keys(acciones).sort();
  // El mismo tipo que elige la V1 por defecto (el inicial del animal; con bienestar, apadrinar).
  const tipo = permitidas.includes("ADOPCION") && acciones.ADOPCION ? "ADOPCION" : permitidas.includes("ADOPCION") ? null : "APADRINAMIENTO";
  let postulacion: Record<string, unknown> | null = null;
  if (tipo) {
    await page.locator(`[data-accion="${tipo}"] >> visible=true`).first().click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByLabel(/Celular con WhatsApp/).fill("300 123 4567");
    await page.getByRole("button", { name: "Continuar" }).click();
    for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
    await page.getByRole("button", { name: "Enviar postulación" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /ya sabe de/ })).toBeVisible();
    const apps = await leerBoveda<Array<Record<string, unknown>>>(page, "demo-solicitudes");
    postulacion = apps?.[0] ? { ...apps[0], id: "·", createdAt: "·" } : null;
  }
  return { perfil, acciones: { permitidas, adopcionBloqueada: bloqueada }, afinidad, postulacion };
}

const PARIDAD: Array<{ clave: keyof typeof PERSONAS; pet: string; etiqueta: string }> = [
  { clave: "compatible", pet: BRISA, etiqueta: "compatible" },
  { clave: "riesgo", pet: TINTO, etiqueta: "bandera de bienestar" },
  { clave: "permiso", pet: TINTO, etiqueta: "SIN_PERMISO_VIVIENDA" },
  { clave: "mudanza", pet: TINTO, etiqueta: "mudanza" },
];

test.describe("VERIFICACIÓN EXTRA · paridad V1 (bandera apagada) ↔ V2 (bandera encendida)", () => {
  test.skip(!V2 || !V1, "Necesita BASE_URL (V1) y V2_URL");
  for (const caso of PARIDAD) {
    test(`Mismas respuestas, mismo resultado: ${caso.etiqueta}`, async ({ page, browser, journal }, info) => {
      void journal;
      const persona = PERSONAS[caso.clave];
      const ctxV1 = await browser.newContext(info.project.use);
      const pV1 = await ctxV1.newPage();
      const ctxV2 = await browser.newContext(info.project.use);
      const pV2 = await ctxV2.newPage();
      await avisoYaVisto(pV2);
      void page;
      const v1 = await huellaV1(pV1, V1!, persona, caso.pet);
      const v2 = await huellaV2(pV2, V2!, persona, caso.pet);
      mkdirSync(join(EVID_D3, "paridad"), { recursive: true });
      writeFileSync(join(EVID_D3, "paridad", `${caso.clave}-${info.project.name}.json`), JSON.stringify({ persona: persona.name, v1, v2 }, null, 2));
      // Perfil guardado (resultado del motor: vector, banderas, ruta recomendada, respuestas…) idéntico.
      expect(v2.perfil).toEqual(v1.perfil);
      // Qué acciones quedan habilitadas en la Ficha: las mismas.
      expect([...v2.acciones.permitidas].sort()).toEqual([...v1.acciones.permitidas].sort());
      expect(v2.acciones.adopcionBloqueada).toBe(v1.acciones.adopcionBloqueada);
      // Afinidad (puntaje del motor) idéntica.
      expect(v2.afinidad).toBe(v1.afinidad);
      // Postulación guardada idéntica (salvo id y fecha).
      expect(v2.postulacion).toEqual(v1.postulacion);
      await ctxV1.close();
      await ctxV2.close();
    });
  }

  test("Mismo orden barajado de las opciones con la misma semilla (V1 y V2)", async ({ browser, journal }, info) => {
    void journal;
    const borrador = (paso: number) => ({ step: paso, answers: {}, fullName: "", city: "Riohacha", housingType: "CASA", hasSafetyNets: false, seed: 987654321 });
    const orden = async (page: Page, base: string, v2: boolean) => {
      await page.addInitScript((k) => localStorage.setItem(k, "true"), "aleya:aviso-estafas-visto-v1");
      const salida: string[][] = [];
      await page.goto(`${base}/`);
      await page.evaluate((b) => localStorage.setItem("aleya:borrador-test-v2", JSON.stringify(b)), borrador(1));
      await page.goto(`${base}/test`);
      for (let i = 0; i < 7; i++) {
        await expect(page.getByText(`Situación ${i + 1} de 7`)).toBeVisible();
        const textos = v2 ? await page.locator("fieldset label").allInnerTexts() : await page.locator("div.space-y-2\\.5 > button").allInnerTexts();
        salida.push(textos.map((t) => t.replace(/^\d\s*/, "").trim()));
        if (v2) {
          await page.locator("fieldset label").first().click();
          await page.getByRole("button", { name: i === 6 ? "Ver mi resultado" : "Continuar" }).click();
        } else {
          // La V1 avanza sola (260 ms) al elegir una opción.
          await page.locator("div.space-y-2\\.5 > button").first().click();
        }
      }
      return salida;
    };
    const c1 = await browser.newContext(info.project.use);
    const c2 = await browser.newContext(info.project.use);
    const o1 = await orden(await c1.newPage(), V1!, false);
    const o2 = await orden(await c2.newPage(), V2!, true);
    saveEvidence(`d3-orden-barajado-${info.project.name}`, { v1: o1, v2: o2 });
    expect(o2).toEqual(o1);
    await c1.close();
    await c2.close();
  });
});

test.describe("VERIFICACIÓN EXTRA · paridad del payload RPC (V1 ↔ V2 con Supabase falso)", () => {
  test.skip(!V1_ANON || !ANON, "Necesita V1_ANON_URL y V2_ANON_URL");
  test("submit_application recibe exactamente el mismo payload (salvo id)", async ({ browser, journal }, info) => {
    void journal;
    const recoger = async (base: string, v2: boolean) => {
      const ctx = await browser.newContext(info.project.use);
      const page = await ctx.newPage();
      await avisoYaVisto(page);
      const envios: Array<{ p_payload: Record<string, unknown> }> = [];
      await supabaseFalsoD3(page, envios);
      if (v2) {
        await completarYGuardarV2(page, PERSONAS.compatible, base);
        await page.goto(`${base}/mascota/${BRISA}?postular=ADOPCION`);
        await page.getByRole("button", { name: "Continuar" }).click();
        await page.getByLabel(/Celular con WhatsApp/).fill("300 123 4567");
        await page.getByRole("button", { name: "Continuar" }).click();
        for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
        await page.getByRole("button", { name: "Enviar postulación" }).click();
        await expect(page.getByRole("heading", { level: 1, name: /ya sabe de/ })).toBeVisible();
      } else {
        await completeTest(page, PERSONAS.compatible, base);
        await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
        await page.goto(`${base}/mascota/${BRISA}`);
        await page.waitForLoadState("networkidle");
        for (const c of await page.locator("input[type=checkbox]").all()) await c.check();
        await page.getByPlaceholder("300 123 4567").fill("300 123 4567");
        await page.getByRole("button", { name: /Enviar solicitud pre-validada/ }).click();
        await expect(page.getByText(/Solicitud registrada/)).toBeVisible();
      }
      await ctx.close();
      expect(envios).toHaveLength(1);
      return { ...envios[0]!.p_payload, id: "·" };
    };
    const a = await recoger(V1_ANON!, false);
    const b = await recoger(ANON!, true);
    saveEvidence(`d3-paridad-rpc-${info.project.name}`, { v1: a, v2: b });
    expect(b).toEqual(a);
  });
});
