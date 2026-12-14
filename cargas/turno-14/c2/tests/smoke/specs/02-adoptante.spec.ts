/**
 * B1 · Rol ADOPTANTE (anónimo) en Modo Demo.
 * Flujo: test → catálogo → ficha → desbloqueo ético → postulación → WhatsApp
 * (abortado) → aparece en el Semáforo → borrado de datos del celular.
 */
import { test, expect, shot, saveEvidence, completeTest, completeTestAndSave, optionText, PERSONAS, appLocalStorage, vaultKeys, seen, findInPanel, TEST_DATA } from "./_helpers";

const BRISA = "00000000-0000-4000-8000-000000000101"; // Riohacha, DISPONIBLE_ADOPCION
const TINTO = "00000000-0000-4000-8000-000000000201"; // Armenia, DISPONIBLE_ADOPCION
// S4 · D-021: una insignia (span) con fondo rojo o rosa.
const INSIGNIA_ROJA = 'span[class*="bg-rose-"], span[class*="bg-red-"]';
// S4 · D-021: los textos del test escritos para la fundación (foundationMessage) que el adoptante nunca debe ver.
const FOUNDATION_MESSAGES = Object.values((TEST_DATA as unknown as { flags: Record<string, { foundationMessage: string }> }).flags).map((f) => f.foundationMessage);
const textosInternos = (body: string) => FOUNDATION_MESSAGES.filter((m) => body.includes(m.slice(0, 40)));

test.describe("Adoptante", () => {
  test("A · perfil compatible: test → catálogo → postulación → semáforo → borrado", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await completeTest(page, PERSONAS.compatible);
    ev.resultado = await page.locator(".tarjeta").first().innerText();
    await shot(page, info, "adoptante-A-01-resultado-test");
    ev.lsTrasTest = await appLocalStorage(page);

    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    await expect(page).toHaveURL(/\/catalogo/);
    await page.waitForLoadState("networkidle");
    ev.badges = await page.locator("text=/\\d+% compatible/").allInnerTexts();
    await shot(page, info, "adoptante-A-02-catalogo-con-match");
    ev.lsTrasCompletar = await appLocalStorage(page);

    await page.goto(`/mascota/${BRISA}`);
    await seen(page.getByRole("heading", { name: "Brisa" }));
    const submit = page.getByRole("button", { name: /Confirma los compromisos|Enviar solicitud/ });
    await expect(submit).toBeDisabled();
    const boxes = page.locator("input[type=checkbox]");
    ev.casillasInicialmenteMarcadas = await boxes.evaluateAll((els) => els.filter((e) => (e as HTMLInputElement).checked).length);
    ev.totalCasillas = await boxes.count();
    await shot(page, info, "adoptante-A-03-ficha-bloqueada");

    // Teléfonos: inválido, con +57 y válido.
    const phone = page.getByPlaceholder("300 123 4567");
    await phone.fill("6012345678");
    ev.errorFijo = await page.getByText(/celular colombiano de 10 dígitos/).isVisible();
    await phone.fill("+57 300 123 4567");
    ev.normalizaMas57 = await page.getByText("Se guardará como 300 123 4567").isVisible();

    // A2 · orden de casillas: 0-2 compromisos, 3 "Soy mayor de 18 años", 4 consentimiento Ley 1581.
    // 3 compromisos + mayor de 18 pero SIN consentimiento: debe seguir bloqueado.
    for (let i = 0; i < 3; i++) await boxes.nth(i).check();
    await page.getByLabel(/Soy mayor de 18 años/).check();
    ev.bloqueadoSinConsentimiento = await page.getByRole("button", { name: /Enviar solicitud/ }).isDisabled();
    // 3 compromisos + consentimiento pero SIN mayor de 18: debe seguir bloqueado (CUM-05).
    await page.getByLabel(/Soy mayor de 18 años/).uncheck();
    await page.getByLabel(/Autorizo de forma previa/).check();
    ev.bloqueadoSinMayorDeEdad = await page.getByRole("button", { name: /Enviar solicitud/ }).isDisabled();
    ev.textoConsentimiento = await page.getByLabel(/Autorizo de forma previa/).locator("xpath=..").innerText();
    await page.getByLabel(/Soy mayor de 18 años/).check();
    await expect(page.getByRole("button", { name: /Enviar solicitud pre-validada/ })).toBeEnabled();
    await page.getByRole("button", { name: /Enviar solicitud pre-validada/ }).click();
    await expect(page.getByText(/Modo demo: tu solicitud aparece/)).toBeVisible();
    const wa = page.getByRole("link", { name: /Avisar a la fundación por WhatsApp/ });
    ev.enlaceWhatsApp = decodeURIComponent((await wa.getAttribute("href")) ?? "");
    await shot(page, info, "adoptante-A-04-postulacion-enviada");
    ev.lsTrasPostular = await appLocalStorage(page);
    ev.bovedaTrasPostular = await vaultKeys(page);
    ev.whatsappEnPerfilTrasPostular = ((ev.lsTrasPostular as Record<string, { whatsapp?: string } | undefined>)["aleya:perfil-adoptante-v2"])?.whatsapp ?? null;

    // A2 · aviso "Este celular recuerda tu test" en el Catálogo.
    await page.goto("/catalogo");
    ev.avisoEnCatalogo = await seen(page.getByText(/Este celular recuerda tu test/));

    // La solicitud aparece en el Semáforo (demo = curaduría automática).
    ev.panelBandejaSolicitud = await findInPanel(page, "Riohacha", /Laura Prueba → Brisa/);
    ev.contadoresPanel = await page.locator("button.rounded-2xl.border-2 >> span.font-mono").allInnerTexts();
    await shot(page, info, "adoptante-A-05-panel-con-solicitud");

    // Borrado local (derecho de supresión en el dispositivo).
    await page.goto("/privacidad");
    await page.getByRole("button", { name: /Borrar todo de este celular/ }).click();
    await expect(page.getByText(/no queda ningún dato tuyo/)).toBeVisible();
    ev.lsTrasBorrar = await appLocalStorage(page);
    ev.bovedaTrasBorrar = await vaultKeys(page);
    await page.goto("/");
    ev.perfilPersisteTrasRecarga = await page.getByRole("link", { name: /Ver animales compatibles conmigo/ }).isVisible();

    // A2 · un perfil de hace 31 días se descarta al recargar (TTL de 30 días).
    // El perfil se guarda al pulsar "Ver animales compatibles conmigo" en el resultado.
    await completeTest(page, PERSONAS.compatible);
    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    await expect(page).toHaveURL(/\/catalogo/);
    await page.evaluate(() => {
      const k = "aleya:perfil-adoptante-v2";
      const p = JSON.parse(localStorage.getItem(k)!);
      p.completedAt = new Date(Date.now() - 31 * 86_400_000).toISOString();
      localStorage.setItem(k, JSON.stringify(p));
    });
    await page.goto("/");
    ev.perfilVencidoVisible = await seen(page.getByRole("link", { name: /Ver animales compatibles conmigo/ }), 1500);
    ev.perfilVencidoEnLocalStorage = "aleya:perfil-adoptante-v2" in (await appLocalStorage(page));

    // A2 · "Borrar" del aviso quita el test de este celular.
    await completeTest(page, PERSONAS.compatible);
    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    await expect(page).toHaveURL(/\/catalogo/);
    await page.goto("/");
    ev.avisoEnInicio = await seen(page.getByText(/Este celular recuerda tu test/));
    await page.getByRole("button", { name: /^Borrar$/ }).click();
    ev.perfilTrasBorrarAviso = "aleya:perfil-adoptante-v2" in (await appLocalStorage(page));
    ev.ctaTrasBorrarAviso = await page.getByRole("link", { name: /Quiero adoptar o apadrinar/ }).isVisible();
    saveEvidence(`b1-adoptante-A-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors, whatsappAbortados: journal.blockedWhatsApp });

    expect(ev.casillasInicialmenteMarcadas, "Casillas legales desmarcadas por defecto").toBe(0);
    expect(ev.totalCasillas, "3 compromisos + mayor de 18 + consentimiento").toBe(5);
    expect(ev.bloqueadoSinConsentimiento).toBe(true);
    expect(ev.bloqueadoSinMayorDeEdad, "Sin 'Soy mayor de 18 años' no se puede enviar").toBe(true);
    expect(ev.textoConsentimiento).toMatch(/reportes comprobados de maltrato/);
    expect(ev.whatsappEnPerfilTrasPostular, "El WhatsApp no queda guardado en el perfil").toBe("");
    expect(ev.avisoEnCatalogo).toBe(true);
    expect(ev.perfilVencidoVisible, "Perfil de más de 30 días se descarta").toBe(false);
    expect(ev.perfilVencidoEnLocalStorage).toBe(false);
    expect(ev.avisoEnInicio).toBe(true);
    expect(ev.perfilTrasBorrarAviso).toBe(false);
    expect(ev.ctaTrasBorrarAviso).toBe(true);
  });

  test("B · perfil de riesgo (banderas BLOQUEO de bienestar): solo Apadrinar (S2 · DOM-02)", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await completeTest(page, PERSONAS.riesgo);
    ev.resultado = await page.locator(".tarjeta").first().innerText();
    await shot(page, info, "adoptante-B-01-resultado-riesgo");
    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    await page.waitForLoadState("networkidle");
    ev.badges = await page.locator("text=/\\d+% compatible/").allInnerTexts();
    // S4 · D-021: ninguna insignia roja o rosa hacia el adoptante en el catálogo.
    ev.insigniasRojasCatalogo = await page.locator(INSIGNIA_ROJA).count();
    ev.textoInternoCatalogo = textosInternos(await page.locator("body").innerText());
    await shot(page, info, "adoptante-B-02-catalogo-riesgo");

    await page.goto(`/mascota/${TINTO}`);
    await seen(page.getByRole("heading", { name: "Tinto" }));
    // Antes de S2 aquí se ofrecían Adoptar (bloqueado) y Hogar de paso (habilitado): DOM-02.
    const tipos = page.getByRole("button", { name: /Adoptar|Hogar de paso|Apadrinar/ });
    ev.tiposOfrecidos = await tipos.allInnerTexts();
    ev.botonAdoptar = await page.getByRole("button", { name: /Adoptar/ }).count();
    ev.botonHogarDePaso = await page.getByRole("button", { name: /Hogar de paso/ }).count();
    const aviso = page.locator("[data-prueba=solo-apadrinar]");
    ev.avisoSoloApadrinar = await seen(aviso);
    ev.textoSoloApadrinar = await aviso.innerText().catch(() => null);
    ev.claseAviso = await aviso.getAttribute("class").catch(() => null);
    ev.mensajeBloqueoRojo = await seen(page.getByText(/no es segura para ninguno de los dos/), 1000);
    // Regla: nunca "rechazado/a" hacia el adoptante. (La lista de knock-outs ya mostraba, antes de S2,
    // el mensaje para la fundación "Rechaza la esterilización…": la persona rechaza, no es rechazada.)
    ev.textoPaginaRechazo = /rechazad[oa]/i.test(await page.locator("body").innerText());
    // S4 · D-021: la ficha no muestra textos para la fundación (foundationMessage) ni una insignia roja o rosa.
    ev.fichaTextoInterno = /Rechaza la esterilización/.test(await page.locator("body").innerText());
    ev.fichaTextosInternos = textosInternos(await page.locator("body").innerText());
    ev.insigniasRojasFicha = await page.locator(INSIGNIA_ROJA).count();
    ev.mensajeParaAdoptante = await seen(page.getByText(/Las fundaciones entregan animales esterilizados/), 1000);
    await shot(page, info, "adoptante-B-03-solo-apadrinar");

    // Apadrinar SÍ se puede enviar (sin los 3 compromisos de tenencia, como siempre en apadrinamiento).
    await page.getByPlaceholder("300 123 4567").fill("3009998877");
    await page.getByLabel(/Soy mayor de 18 años/).check();
    await page.getByLabel(/Autorizo de forma previa/).check();
    ev.apadrinarHabilitado = await page.getByRole("button", { name: /Enviar solicitud/ }).isEnabled();
    await page.getByRole("button", { name: /Enviar solicitud/ }).click();
    ev.apadrinarResultado = await page.locator("p.text-sm").filter({ hasText: /solicitud/i }).first().innerText();
    await shot(page, info, "adoptante-B-04-apadrinar-enviado");

    ev.bandejaEnPanel = await findInPanel(page, "Armenia", /Pedro Riesgo → Tinto/);
    // S4 · precisión (m): la fundación sigue viendo los knock-outs y su semáforo como antes.
    const tarjetaPanel = page.locator("article").filter({ hasText: /Pedro Riesgo → Tinto/ }).first();
    ev.panelMuestraKnockout = await seen(tarjetaPanel.getByText(/Rechaza la esterilización: riesgo de reproducción/));
    ev.panelInsigniaRoja = (await tarjetaPanel.locator('span[class*="bg-rose-600"]').count()) > 0;
    await shot(page, info, "adoptante-B-05-panel-riesgo");
    saveEvidence(`b1-adoptante-B-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });

    expect(ev.tiposOfrecidos, "Con bandera de bienestar solo se ofrece Apadrinar").toEqual(["💛 Apadrinar"]);
    expect(ev.botonAdoptar).toBe(0);
    expect(ev.botonHogarDePaso, "DOM-02: ni hogar de paso").toBe(0);
    expect(ev.avisoSoloApadrinar, "Texto cálido de solo apadrinar").toBe(true);
    expect(ev.textoSoloApadrinar).toMatch(/apadrinarlo/);
    expect(ev.claseAviso ?? "", "Sin rojo hacia el adoptante").not.toMatch(/rose|red/);
    expect(ev.mensajeBloqueoRojo, "No aparece el aviso rojo de adopción bloqueada").toBe(false);
    expect(ev.textoPaginaRechazo, "Nunca 'rechazado/a'").toBe(false);
    expect(ev.apadrinarHabilitado).toBe(true);
    expect(ev.apadrinarResultado).toMatch(/Modo demo: tu solicitud aparece/);
    expect(ev.bandejaEnPanel, "La solicitud de apadrinamiento llega al semáforo en Rojo").toBe("Rojo");
    expect(ev.fichaTextoInterno, "S4 · D-021: la ficha no muestra 'Rechaza la esterilización' (texto para la fundación)").toBe(false);
    expect(ev.insigniasRojasFicha, "S4 · D-021: ninguna insignia bg-rose-*/bg-red-* en la ficha").toBe(0);
    expect(ev.mensajeParaAdoptante, "S4 · D-021: el adoptante ve el mensaje escrito para él").toBe(true);
    expect(ev.insigniasRojasCatalogo, "S4 · D-021: ninguna insignia roja o rosa en el catálogo").toBe(0);
    expect(ev.textoInternoCatalogo, "S4 · D-021: la pista de la tarjeta no muestra textos para la fundación").toEqual([]);
    expect(ev.fichaTextosInternos, "S4 · D-021: la ficha no muestra ningún foundationMessage").toEqual([]);
    expect(ev.panelMuestraKnockout, "S4 · (m): el panel de la fundación sigue mostrando el knock-out").toBe(true);
    expect(ev.panelInsigniaRoja, "S4 · (m): el semáforo de la fundación sigue en rojo").toBe(true);
  });

  test("D · solo SIN_PERMISO_VIVIENDA (bandera de contexto): igual que antes de S2", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    await completeTestAndSave(page, PERSONAS.permiso);
    await page.goto(`/mascota/${TINTO}`);
    await seen(page.getByRole("heading", { name: "Tinto" }));
    ev.tiposOfrecidos = await page.getByRole("button", { name: /Adoptar|Hogar de paso|Apadrinar/ }).allInnerTexts();
    ev.avisoSoloApadrinar = await seen(page.locator("[data-prueba=solo-apadrinar]"), 1000);
    // Adoptar: bloqueado como antes (Rojo por arriendo sin permiso), con el mismo mensaje.
    ev.mensajeBloqueo = await seen(page.getByText(/no es segura para ninguno de los dos/));
    ev.claseMensajeBloqueo = await page.getByText(/no es segura para ninguno de los dos/).first().getAttribute("class").catch(() => null);
    await page.getByPlaceholder("300 123 4567").fill("3004445566");
    const boxes = page.locator("input[type=checkbox]");
    for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
    ev.adopcionBloqueada = await page.getByRole("button", { name: /Enviar solicitud/ }).isDisabled();
    // Hogar de paso: habilitado como antes.
    await page.getByRole("button", { name: /Hogar de paso/ }).click();
    const boxes2 = page.locator("input[type=checkbox]");
    for (let i = 0; i < (await boxes2.count()); i++) await boxes2.nth(i).check();
    ev.hogarDePasoHabilitado = await page.getByRole("button", { name: /Enviar solicitud/ }).isEnabled();
    await page.getByRole("button", { name: /Enviar solicitud/ }).click();
    ev.hogarDePasoResultado = await page.locator("p.text-sm").filter({ hasText: /solicitud/i }).first().innerText();
    await shot(page, info, "adoptante-D-hogar-de-paso-sin-permiso");
    saveEvidence(`s2-adoptante-D-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });

    expect(ev.tiposOfrecidos, "Los 3 tipos, como antes de S2").toEqual(["🏡 Adoptar", "🛟 Hogar de paso", "💛 Apadrinar"]);
    expect(ev.avisoSoloApadrinar).toBe(false);
    expect(ev.mensajeBloqueo).toBe(true);
    expect(ev.claseMensajeBloqueo ?? "", "S4 · D-021: el aviso de adopción no segura va en tono neutro").not.toMatch(/rose|red/);
    expect(ev.adopcionBloqueada).toBe(true);
    expect(ev.hogarDePasoHabilitado).toBe(true);
    expect(ev.hogarDePasoResultado).toMatch(/Modo demo: tu solicitud aparece/);
  });

  test("C · sin test, XSS en nombre y honeypot", async ({ page, journal }, info) => {
    const ev: Record<string, unknown> = {};
    let dialog = false;
    page.on("dialog", (d) => {
      dialog = true;
      void d.dismiss();
    });
    // S2 · Catálogo solo tras el test: sin test, la ficha (URL directa) lleva al test sin mostrar el animal.
    await page.goto(`/mascota/${BRISA}`);
    ev.sinTestUrl = await page.waitForURL(/\/test/, { timeout: 8000 }).then(() => new URL(page.url()).pathname, () => new URL(page.url()).pathname);
    ev.sinTestAviso = await seen(page.getByText(/Primero, conozcámonos/));
    ev.sinTestVeAnimal = await seen(page.getByRole("heading", { name: "Brisa" }), 1000);
    ev.sinTestHayFormulario = await seen(page.getByPlaceholder("300 123 4567"), 1000);
    await shot(page, info, "adoptante-C-00-guarda-ficha");
    // Por el menú: "Catálogo" también lleva al test.
    await page.goto("/");
    await page.getByRole("link", { name: /^Catálogo$/ }).first().click();
    ev.menuSinTestUrl = await page.waitForURL(/\/test/, { timeout: 8000 }).then(() => new URL(page.url()).pathname, () => new URL(page.url()).pathname);
    // Al terminar el test vuelve a la ficha que pidió.
    await page.goto(`/mascota/${BRISA}`);
    await page.waitForURL(/\/test/);
    await page.getByPlaceholder("Tu nombre o apodo").fill("Vuelve a Brisa");
    await page.getByRole("radio", { name: /Riohacha/ }).click();
    await page.locator("fieldset button").filter({ hasText: /^.{0,4}Casa con patio/ }).first().click();
    await page.getByRole("button", { name: /Empezar las 7 situaciones/ }).click();
    for (const id of PERSONAS.compatible.answers) await page.getByRole("button", { name: optionText(id).slice(0, 60) }).click();
    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    ev.trasTestVuelveA = await page.waitForURL(new RegExp(`/mascota/${BRISA}`), { timeout: 8000 }).then(() => new URL(page.url()).pathname, () => new URL(page.url()).pathname);
    ev.trasTestVeAnimal = await seen(page.getByRole("heading", { name: "Brisa" }));

    await completeTest(page, { ...PERSONAS.compatible, name: `<img src=x onerror=alert(1)>"'` });
    await page.getByRole("button", { name: /Ver animales compatibles conmigo/ }).click();
    await page.goto(`/mascota/${BRISA}`);
    await seen(page.getByPlaceholder("300 123 4567"));
    await page.getByPlaceholder("300 123 4567").fill("3001112233");
    // Honeypot lleno por un "bot".
    await page.locator("input[name=website]").evaluate((el: HTMLInputElement) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(el, "http://spam.example");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const boxes = page.locator("input[type=checkbox]");
    for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
    await page.getByRole("button", { name: /Enviar solicitud/ }).click();
    ev.honeypotResultadoDemo = await page.locator("p.text-sm").filter({ hasText: /solicitud/i }).first().innerText();
    ev.bandejaXss = await findInPanel(page, "Riohacha", /<img src=x onerror=alert\(1\)>/);
    ev.nombreXssRenderizadoComoTexto = ev.bandejaXss !== null;
    if (ev.bandejaXss) {
      const card = page.locator("article").filter({ hasText: /onerror=alert/ }).first();
      ev.enlaceWhatsAppFundacionXss = decodeURIComponent((await card.getByRole("link").first().getAttribute("href")) ?? "");
    }
    ev.dialogoAlertEjecutado = dialog;
    await shot(page, info, "adoptante-C-xss-honeypot-panel");
    saveEvidence(`b1-adoptante-C-${info.project.name}`, { ...ev, consola: journal.console, erroresPagina: journal.pageErrors });
    expect(dialog, "No debe ejecutarse JavaScript inyectado").toBe(false);
    expect(ev.sinTestUrl, "Sin test, la ficha por URL directa lleva al test").toBe("/test");
    expect(ev.sinTestAviso, "Texto cálido de la guarda").toBe(true);
    expect(ev.sinTestVeAnimal, "Sin test no se ve el animal").toBe(false);
    expect(ev.sinTestHayFormulario).toBe(false);
    expect(ev.menuSinTestUrl, "Sin test, el menú Catálogo lleva al test").toBe("/test");
    expect(ev.trasTestVuelveA, "Al terminar el test vuelve a la ficha pedida").toBe(`/mascota/${BRISA}`);
    expect(ev.trasTestVeAnimal).toBe(true);
  });
});
