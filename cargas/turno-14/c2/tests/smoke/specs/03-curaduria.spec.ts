/**
 * B1 · Rol CURADURÍA (Modo Demo: entrada automática como CURADOR).
 * Semáforo, manipulación de estado, acta con firma, publicar (online/offline),
 * Escudo y acompañamiento 3-3-3.
 */
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect, shot, saveEvidence, seen, findInPanel, ROOT, vaultKeys, completeTestAndSave } from "./_helpers";

/** Inserta solicitudes "manipuladas" directamente en la bóveda demo (simula un cliente alterado). */
async function injectDemoApps(page: Page, apps: unknown[]) {
  await page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("aleya-boveda", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("bandeja_salida")) db.createObjectStore("bandeja_salida", { keyPath: "id" });
          if (!db.objectStoreNames.contains("clave_valor")) db.createObjectStore("clave_valor");
        };
        req.onsuccess = () => {
          const tx = req.result.transaction("clave_valor", "readwrite");
          tx.objectStore("clave_valor").put(list, "demo-solicitudes");
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    apps,
  );
}

const BASE_APP = {
  createdAt: "2026-12-01T15:00:00.000Z",
  type: "ADOPCION",
  petId: "00000000-0000-4000-8000-000000000101",
  petName: "Brisa",
  petCity: "Riohacha",
  petPhoto: null,
  petVector: { E: 2, S: 3, T: 1, F: 2, C: 5 },
  petRequiresYard: false,
  petSpecies: "PERRO",
  petSpecialCondition: null,
  applicantCity: "Riohacha",
  shieldFlag: false,
  shieldSeverity: null,
  notes: null,
  source: "DEMO",
};

test.describe("Curaduría", () => {
  test("A · Semáforo: estado manipulado y test incompleto", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await page.goto("/");
    await injectDemoApps(page, [
      {
        ...BASE_APP,
        id: "aaaaaaaa-0000-4000-8000-000000000001",
        status: "FILTRO_VERDE", // el "navegador" dice verde…
        applicantName: "Manipulado Verde",
        applicantWhatsapp: "3005550001",
        housing: { housingType: "APARTAMENTO", isRented: false, hasLandlordPermission: true, hasSafetyNets: false },
        // …pero las respuestas incluyen RECHAZA_ESTERILIZACION (BLOQUEO).
        answers: { q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_a", q3_imprevisto_veterinario: "q3_a", q4_vivienda_dos_anos: "q4_a", q5_ritmo_de_vida: "q5_c", q6_hogar_convivencia: "q6_a", q7_compromiso_etico: "q7_d" },
      },
      {
        ...BASE_APP,
        id: "aaaaaaaa-0000-4000-8000-000000000002",
        status: "FILTRO_VERDE",
        applicantName: "Test Vacio",
        applicantWhatsapp: "3005550002",
        housing: { housingType: "CASA_CON_PATIO", isRented: false, hasLandlordPermission: true, hasSafetyNets: true },
        answers: {}, // 0 de 7 respuestas: el servidor lo acepta (no exige mínimo)
      },
      {
        ...BASE_APP,
        id: "aaaaaaaa-0000-4000-8000-000000000003",
        status: "FILTRO_VERDE",
        applicantName: "Arriendo Omitido",
        applicantWhatsapp: "3005550003",
        // Omite q4 (vivienda) y declara is_rented=false: evita el knockout SIN_PERMISO_VIVIENDA.
        housing: { housingType: "APARTAMENTO", isRented: false, hasLandlordPermission: true, hasSafetyNets: true },
        answers: { q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_a", q3_imprevisto_veterinario: "q3_a", q5_ritmo_de_vida: "q5_c", q6_hogar_convivencia: "q6_a", q7_compromiso_etico: "q7_a" },
      },
    ]);
    for (const [name, key] of [
      ["Manipulado Verde", "manipulado"],
      ["Test Vacio", "vacio"],
      ["Arriendo Omitido", "arriendoOmitido"],
    ] as const) {
      const bucket = await findInPanel(page, "Riohacha", new RegExp(`${name} → Brisa`));
      const card = page.locator("article").filter({ hasText: name }).first();
      ev[key] = {
        bandeja: bucket,
        avisoManipulacion: await seen(card.getByText(/no coincide con el recalculado/), 800),
        puntaje: await card.locator("span.rounded-full").last().innerText().catch(() => null),
        botonWhatsApp: await card.getByRole("link").first().innerText().catch(() => null),
        mensajeWhatsApp: decodeURIComponent((await card.getByRole("link").first().getAttribute("href").catch(() => null)) ?? "").slice(0, 260),
        puedeAprobar: await seen(card.getByRole("button", { name: /Abrir acta/ }), 800),
      };
      await shot(page, info, `curaduria-A-${key}`);
    }
    saveEvidence(`b1-curaduria-A-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });
  });

  test("B · Aprobar → acta con firma y sello; aprobar sin firmar", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    expect(await findInPanel(page, "Riohacha", /Persona de ejemplo 1 → Brisa/)).toBe("Verde");
    await page.getByRole("button", { name: /Abrir acta/ }).first().click();
    await expect(page).toHaveURL(/\/contrato\?solicitud=/);
    await seen(page.getByRole("heading", { name: /Acta de adopción/ }));
    ev.casillasMarcadasAlInicio = await page.locator("input[type=checkbox]:checked").count();
    ev.cedulaInicial = await page.getByPlaceholder("Solo números").inputValue();
    // ¿La app ya quedó APROBADA antes de firmar?
    await page.goto("/panel");
    ev.bandejaTrasAprobarSinFirmar = await findInPanel(page, "Riohacha", /Persona de ejemplo 1 → Brisa/);
    await shot(page, info, "curaduria-B-01-aprobada-sin-acta");

    // A1 · QA-04: "Abrir acta" ya no aprueba, así que /contrato sin parámetro no encuentra una APROBADA: se pasa el id.
    await page.goto("/contrato?solicitud=00000000-0000-4000-8000-000000000301");
    await seen(page.getByRole("heading", { name: /Acta de adopción/ }));
    ev.contratoSinParametroAbre = await page.getByText(/Persona de ejemplo 1/).first().isVisible();
    await page.getByLabel(/Nombre completo del adoptante/).fill("Persona de ejemplo Uno");
    await page.getByPlaceholder("Solo números").fill("1234567890");
    await page.getByLabel(/Dirección donde vivirá/).fill("Calle 1 # 2-3, Riohacha");
    await page.getByPlaceholder("Nombre y cargo").fill("Coordinadora demo");
    const canvas = page.locator("canvas").first();
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 30);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 20 + i * 15, box.y + 30 + (i % 2 ? 25 : -5));
    await page.mouse.up();
    for (const cb of await page.locator("fieldset input[type=checkbox]").all()) await cb.check();
    const sealBtn = page.getByRole("button", { name: /Firmar y sellar el acta/ });
    ev.sellarHabilitado = await sealBtn.isEnabled();
    if (ev.sellarHabilitado) {
      await sealBtn.click();
      await seen(page.getByText(/huella del acta guardada/));
      ev.sello = await page.locator("footer").filter({ hasText: "SELLO SHA-256" }).innerText();
      ev.mensajeServidor = await page.getByText(/Modo demo: huella/).innerText().catch(() => null);
      ev.camposBloqueados = await page.getByPlaceholder("Solo números").isDisabled();
      ev.enlaceConfirmacion = decodeURIComponent((await page.getByRole("link", { name: /Confirmar firma por WhatsApp/ }).getAttribute("href")) ?? "").slice(0, 300);
    }
    ev.radicado = await page.getByText(/Radicado ACTA-/).first().innerText().catch(() => null);
    await shot(page, info, "curaduria-B-02-acta-sellada");
    // Recargar: ¿se conserva el acta sellada o se pierde el estado?
    // A2 · tras sellar sin guardar el PDF hay aviso "beforeunload": se acepta y se registra.
    ev.avisoAntesDeSalir = null;
    page.once("dialog", (d) => {
      ev.avisoAntesDeSalir = d.type();
      void d.accept();
    });
    await page.reload();
    await seen(page.getByRole("heading", { name: /Acta de adopción/ }));
    await seen(page.getByText(/Acta reabierta desde este celular/), 5000);
    ev.tras_recargar_sello = await page.locator("footer").filter({ hasText: "SELLO SHA-256" }).innerText().catch(() => null);
    ev.tras_recargar_radicado = await page.getByText(/Radicado ACTA-/).first().innerText().catch(() => null);
    ev.tras_recargar_radicadoCambia = ev.tras_recargar_radicado !== ev.radicado;
    ev.tras_recargar_huellaVerificada = await seen(page.getByText(/Huella verificada/), 3000);
    await shot(page, info, "curaduria-B-03-acta-reabierta");
    // ¿La mascota adoptada sigue en el catálogo? (en demo register_contract no cambia el estado)
    // S2 · catálogo solo tras el test: primero el test en este navegador.
    await completeTestAndSave(page);
    await page.goto("/catalogo");
    ev.brisaSigueEnCatalogo = await seen(page.getByRole("heading", { name: "Brisa" }));
    saveEvidence(`b1-curaduria-B-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });

    // A2 · QA-05: la misma acta (mismo sello y radicado) se reabre tras recargar.
    expect(ev.sellarHabilitado).toBe(true);
    expect(ev.tras_recargar_sello, "Mismo sello SHA-256 tras recargar").toBe(ev.sello);
    expect(ev.tras_recargar_radicadoCambia, "Mismo radicado tras recargar").toBe(false);
    expect(ev.tras_recargar_huellaVerificada).toBe(true);
  });

  test("C · Publicar rescatado con foto, online y sin señal", async ({ page, context, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await page.goto("/publicar");
    await seen(page.getByRole("heading", { name: /Publicar un rescatado/ }));
    await page.getByRole("button", { name: /Fundación Ejemplo Riohacha/ }).click();
    await page.locator("input[type=file]").setInputFiles(join(ROOT, "public", "icons", "icon-512.png"));
    ev.compresion = await seen(page.getByText(/KB · −/), 15000) ? await page.getByText(/KB · −/).first().innerText() : "sin dato";
    await page.getByPlaceholder("Ej: Canela").fill("Canela Auditoria");
    await shot(page, info, "curaduria-C-01-formulario");
    await page.getByRole("button", { name: /Guardar y publicar/ }).click();
    ev.confirmacion = await seen(page.getByText(/quedó guardado en este celular/));
    await page.waitForTimeout(2500);
    ev.bovedaTrasGuardar = await vaultKeys(page);
    // S2 · catálogo solo tras el test: primero el test en este navegador.
    await completeTestAndSave(page);
    await page.goto("/catalogo");
    await page.getByRole("radio", { name: /Riohacha/ }).first().click();
    ev.apareceEnCatalogo = await seen(page.getByRole("heading", { name: "Canela Auditoria" }));
    await shot(page, info, "curaduria-C-02-catalogo-con-publicada");

    // Sin señal
    await page.goto("/publicar");
    await seen(page.getByRole("heading", { name: /Publicar un rescatado/ }));
    await context.setOffline(true);
    ev.bannerSinSenal = await seen(page.getByText(/Sin señal: puedes seguir usando la app/));
    await page.getByRole("button", { name: /Fundación Ejemplo Riohacha/ }).click();
    await page.getByPlaceholder("Ej: Canela").fill("Offline Auditoria");
    await page.getByRole("button", { name: /Guardar y publicar/ }).click();
    ev.confirmacionOffline = await seen(page.getByText(/quedó guardado en este celular/));
    await page.waitForTimeout(2500);
    ev.bovedaOffline = await vaultKeys(page);
    ev.contadorPorSubir = await page.getByText(/por subir/).first().innerText().catch(() => "no visible");
    await shot(page, info, "curaduria-C-03-offline");
    await context.setOffline(false);
    saveEvidence(`b1-curaduria-C-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });
  });

  test("D · Escudo y 3-3-3", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await page.goto("/escudo");
    await seen(page.getByRole("heading", { name: /Escudo comunitario/ }));
    const input = page.getByPlaceholder("300 123 4567");
    for (const [label, val] of [
      ["marcado", "300 000 0001"],
      ["limpio", "3001234567"],
      ["invalido", "12345"],
    ] as const) {
      await input.fill(val);
      await page.getByRole("button", { name: /Verificar/ }).click();
      await page.waitForTimeout(400);
      ev[label] = await page.locator("section").first().innerText();
    }
    await shot(page, info, "curaduria-D-01-escudo");
    // Reporte sin vínculo a solicitud ni evidencia adjunta (solo casilla).
    await page.getByPlaceholder("Número a registrar").fill("3007778899");
    ev.reporteHabilitadoSinCasilla = await page.getByRole("button", { name: /Registrar huella/ }).isEnabled();
    await page.getByText(/Mi organización conserva evidencia/).click();
    await page.getByRole("button", { name: /Registrar huella/ }).click();
    ev.reporte = await page.locator("section").nth(1).innerText();
    await input.fill("3007778899");
    await page.getByRole("button", { name: /Verificar/ }).click();
    await page.waitForTimeout(300);
    ev.reportadoAhoraMarcado = await page.locator("section").first().innerText();

    await page.goto("/seguimiento");
    await seen(page.getByRole("heading", { name: /Acompañamiento 3-3-3/ }));
    ev.seguimientoPideCiudad = await seen(page.getByRole("radio", { name: /Riohacha/ }), 1000);
    await page.getByRole("button", { name: /Día 15/ }).click();
    await page.getByRole("button", { name: /Necesito orientación/ }).click();
    await page.getByPlaceholder(/Cómo come/).fill("Come bien, duerme poco.");
    ev.enlace333 = decodeURIComponent((await page.getByRole("link", { name: /orientación por WhatsApp/ }).getAttribute("href")) ?? "");
    await shot(page, info, "curaduria-D-02-seguimiento");
    saveEvidence(`b1-curaduria-D-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });
  });
});
