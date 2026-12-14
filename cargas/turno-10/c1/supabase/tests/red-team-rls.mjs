// RED TEAM DEL ESQUEMA SQL: ataca TODAS las migraciones (0001, 0002, …) aplicadas en orden
// sobre PostgreSQL real (PGlite/WASM) con stubs mínimos de Supabase (auth, storage, roles anon/authenticated).
// Uso: npm run test:sql   ·   Debe terminar con "N/N verificaciones superadas".
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MIG_DIR = fileURLToPath(new URL("../migrations/", import.meta.url));
const MIGRATION_FILES = readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort();
const MIGRATION = MIGRATION_FILES.map((f) => readFileSync(MIG_DIR + f, "utf8")).join("\n;\n");
const TEST = JSON.parse(readFileSync(fileURLToPath(new URL("../../src/data/psychometric-test.json", import.meta.url)), "utf8"));
const db = new PGlite({ extensions: { pgcrypto } });
const results = [];
const check = (name, cond, extra = "") => results.push(`${cond ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);

const STUBS = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema extensions; create schema storage;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema storage to anon, authenticated; grant all on storage.objects to authenticated; grant execute on function storage.foldername(text) to authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
`;

const U = {
  admin: "11111111-1111-4111-8111-111111111111",
  curadora: "22222222-2222-4222-8222-222222222222",
  rio: "33333333-3333-4333-8333-333333333333",
  arm: "44444444-4444-4444-8444-444444444444",
};
const ORG_RIO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORG_ARM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PET_RIO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PET_ARM = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

async function as(role, uid, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false); set role ${role};`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}
async function expectError(name, pattern, fn) {
  try {
    await fn();
    check(name, false, "no lanzó error");
  } catch (e) {
    check(name, pattern.test(e.message), e.message.split("\n")[0]);
  }
}
// Test completo (7/7) sin banderas BLOQUEO. Antes de la 0002 el harness postulaba con 2 de 7 (SEG-01).
const answers = {
  q1_frustracion_adaptacion: "q1_a", q2_presencia_diaria: "q2_a", q3_imprevisto_veterinario: "q3_a", q4_vivienda_dos_anos: "q4_a",
  q5_ritmo_de_vida: "q5_b", q6_hogar_convivencia: "q6_a", q7_compromiso_etico: "q7_a",
};
let nextTel = 3110000000;
const tel = () => String(++nextTel);
const payload = (over = {}) => ({
  id: crypto.randomUUID(), pet_id: PET_RIO, type: "ADOPCION", applicant_name: "Persona Prueba", applicant_whatsapp: "300 555 1234",
  applicant_city: "Riohacha", housing_type: "CASA", is_rented: false, has_landlord_permission: true, has_safety_nets: false,
  answers, test_version: "2.0.0", client_score: 90, client_status: "FILTRO_VERDE", consent_version: "v1", website: "", ...over,
});
const submit = (p) => db.query("select public.submit_application($1::jsonb) as r", [JSON.stringify(p)]);

try {
  await db.exec(STUBS);
  await db.exec(MIGRATION);
  check(`Las migraciones se aplican completas sin errores (${MIGRATION_FILES.join(", ")})`, true);

  // Datos base (como postgres / dashboard)
  await db.exec(`
    insert into auth.users values ('${U.admin}','admin@x.co'),('${U.curadora}','psi@x.co'),('${U.rio}','rio@x.co'),('${U.arm}','arm@x.co');
    insert into public.organizations (id,name,type,tier,ciudad,whatsapp,donation_channel) values
      ('${ORG_RIO}','Fundación Prueba Rio','FUNDACION','VERIFICADO_BASICO','Riohacha','3001112233','Nequi 300'),
      ('${ORG_ARM}','Hogar Prueba Arm','HOGAR_DE_PASO','PENDIENTE','Armenia','3104445566','Daviplata 310');
    insert into public.members values ('${U.admin}','ADMIN',null),('${U.curadora}','CURADOR',null),('${U.rio}','ORG_EDITOR','${ORG_RIO}'),('${U.arm}','ORG_EDITOR','${ORG_ARM}');
  `);

  await expectError("CHECK territorial: rechaza una organización en otra ciudad", /check constraint/, () =>
    db.exec(`insert into public.organizations (name,type,ciudad,whatsapp) values ('Otra','FUNDACION','Bogotá','3000000000')`));

  // Publicación de mascotas por rol
  await as("authenticated", U.rio, () =>
    db.exec(`insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
             values ('${PET_RIO}','${ORG_RIO}','Brisa','PERRO','HEMBRA','MEDIANO',36,'Armenia','Historia suficientemente larga',2,3,1,2,5)`));
  const city = await db.query(`select ciudad from public.pets where id='${PET_RIO}'`);
  check("Trigger fuerza ciudad de la mascota = ciudad de su organización", city.rows[0].ciudad === "Riohacha");

  await expectError("RLS: fundación de Riohacha NO puede publicar en la organización de Armenia", /row-level security/, () =>
    as("authenticated", U.rio, () =>
      db.exec(`insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
               values ('${crypto.randomUUID()}','${ORG_ARM}','Intruso','PERRO','MACHO','MEDIANO',12,'Armenia','Historia suficientemente larga',3,3,3,3,3)`)));

  await as("authenticated", U.curadora, () =>
    db.exec(`insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
             values ('${PET_ARM}','${ORG_ARM}','Niebla','GATO','HEMBRA','PEQUENO',48,'Armenia','Historia suficientemente larga',1,2,2,2,1)`));
  check("Curadora (Psicóloga) puede publicar en cualquier organización", true);

  // Lecturas anónimas
  await expectError("anon NO puede leer la tabla pets directamente", /permission denied/, () => as("anon", null, () => db.query("select * from public.pets")));
  await expectError("anon NO puede leer applications (PII)", /permission denied/, () => as("anon", null, () => db.query("select * from public.applications")));
  await expectError("anon NO puede leer organizations", /permission denied/, () => as("anon", null, () => db.query("select * from public.organizations")));
  await expectError("anon NO puede enumerar private.security_hash_alerts", /permission denied/, () =>
    as("anon", null, () => db.query("select * from private.security_hash_alerts")));
  await expectError("authenticated tampoco puede enumerar el Escudo", /permission denied/, () =>
    as("authenticated", U.rio, () => db.query("select * from private.security_hash_alerts")));
  await expectError("Nadie (anon) lee los secretos HMAC", /permission denied/, () => as("anon", null, () => db.query("select * from private.app_secrets")));

  const cat = await as("anon", null, () => db.query("select public.get_catalog() as c"));
  const pets = cat.rows[0].c;
  check("Catálogo público solo muestra organizaciones verificadas", pets.length === 1 && pets[0].name === "Brisa", `${pets.length} mascota(s)`);
  check("Catálogo no expone columnas internas (created_by, quick_tags)", !("created_by" in pets[0]) && !("quick_tags" in pets[0]));

  // Solicitudes anónimas + rate limit
  const r1 = await as("anon", null, () => submit(payload()));
  check("anon puede postularse vía RPC", r1.rows[0].r.ok === true);
  await as("anon", null, () => submit(payload()));
  await as("anon", null, () => submit(payload()));
  await expectError("Rate limit: 4ª solicitud del mismo WhatsApp en 24 h se bloquea", /RATE_LIMIT/, () => as("anon", null, () => submit(payload())));

  const hp = await as("anon", null, () => submit(payload({ website: "http://spam", applicant_whatsapp: "3009990000" })));
  const hpCount = await db.query("select count(*)::int n from public.applications where applicant_whatsapp='3009990000'");
  check("Honeypot: el bot recibe ok pero no se guarda nada", hp.rows[0].r.ok === true && hpCount.rows[0].n === 0);

  await expectError("Respuestas inválidas (inyección en answers) se rechazan", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: "3001231234", answers: { q1_frustracion_adaptacion: "'; drop table pets; --" } }))));
  await expectError("Postularse a mascota de organización NO verificada se rechaza", /PET_NOT_AVAILABLE/, () =>
    as("anon", null, () => submit(payload({ pet_id: PET_ARM, applicant_whatsapp: "3001231235" }))));
  await expectError("Teléfono no colombiano se rechaza", /INVALID_PHONE/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: "12345" }))));

  // ---- A1 · Integridad del triaje (SEG-01, QA-01, QA-02) · migración 0002 ----
  const row = async (id) => (await db.query("select * from public.applications where id=$1", [id])).rows[0];
  const sixAnswers = { ...answers };
  delete sixAnswers.q4_vivienda_dos_anos;
  await expectError("A1 · Test vacío (answers = {}) se rechaza con INVALID_ANSWERS", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: {} }))));
  await expectError("A1 · 6 de 7 respuestas (sin la de vivienda) se rechaza con INVALID_ANSWERS", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: sixAnswers }))));
  await expectError("A1 · Respuesta de otra pregunta (q1 = \"q7_d\") se rechaza con INVALID_ANSWERS", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: { ...answers, q1_frustracion_adaptacion: "q7_d" } }))));
  await expectError("A1 · Clave que no es una pregunta vigente se rechaza con INVALID_ANSWERS", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: { ...sixAnswers, q4_inventada: "q4_a" } }))));
  await expectError("A1 · Opción inexistente con formato válido (q1 = \"q1_e\") se rechaza", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: { ...answers, q1_frustracion_adaptacion: "q1_e" } }))));
  await expectError("A1 · answers ausente o que no es objeto se rechaza", /INVALID_ANSWERS/, () =>
    as("anon", null, () => submit(payload({ applicant_whatsapp: tel(), answers: null }))));

  {
    const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, q4_vivienda_dos_anos: "q4_c" }, is_rented: false, has_landlord_permission: true });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · q4_c con is_rented=false en el payload → se guarda is_rented=true, has_landlord_permission=false",
      r?.is_rented === true && r?.has_landlord_permission === false, `is_rented=${r?.is_rented} permiso=${r?.has_landlord_permission}`);
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers, is_rented: true, has_landlord_permission: false });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · Los booleanos de vivienda del payload se ignoran (q4_a → is_rented=false, permiso=true)",
      r?.is_rented === false && r?.has_landlord_permission === true, `is_rented=${r?.is_rented} permiso=${r?.has_landlord_permission}`);
  }
  {
    // S2: q7_d (bienestar) con ADOPCION ya no entra (0006); el caso A1 usa q7_c, otra opción BLOQUEO.
    const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, q7_compromiso_etico: "q7_c" }, client_status: "FILTRO_VERDE", client_score: 100 });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · q7_c (BLOQUEO) con client_status=FILTRO_VERDE → se guarda FILTRO_ROJO", r?.status === "FILTRO_ROJO", `status=${r?.status}`);
    check("A1 · client_score se guarda solo como referencia (no decide el estado)", r?.client_score === 100 && r?.status === "FILTRO_ROJO");
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers, client_status: "FILTRO_ROJO" });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · Sin BLOQUEO, un FILTRO_ROJO del cliente se respeta (puede endurecer, nunca suavizar)", r?.status === "FILTRO_ROJO", `status=${r?.status}`);
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers, client_status: "APROBADO" });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · Un client_status fuera del semáforo (APROBADO) se guarda como FILTRO_AMARILLO", r?.status === "FILTRO_AMARILLO", `status=${r?.status}`);
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, q2_presencia_diaria: "q2_d" }, client_status: "FILTRO_VERDE" });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · q2_d (REDIRECCION) con client_status=FILTRO_VERDE → se guarda FILTRO_AMARILLO", r?.status === "FILTRO_AMARILLO", `status=${r?.status}`);
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, q2_presencia_diaria: "q2_d" }, client_status: "FILTRO_ROJO" });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · REDIRECCION es un tope, no un piso: q2_d con FILTRO_ROJO del cliente sigue FILTRO_ROJO", r?.status === "FILTRO_ROJO", `status=${r?.status}`);
  }
  {
    const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, q2_presencia_diaria: "q2_d", q7_compromiso_etico: "q7_c" }, client_status: "FILTRO_VERDE" });
    await as("anon", null, () => submit(p));
    const r = await row(p.id);
    check("A1 · REDIRECCION + BLOQUEO (q2_d + q7_c) con FILTRO_VERDE → BLOQUEO gana: FILTRO_ROJO", r?.status === "FILTRO_ROJO", `status=${r?.status}`);
  }

  // Consistencia JSON ↔ migración: si la Psicóloga cambia psychometric-test.json, esto falla hasta crear una migración nueva.
  {
    const jsonQuestions = TEST.questions.map((q) => q.id).sort();
    const jsonOptions = TEST.questions.flatMap((q) => q.options.map((o) => o.id)).sort();
    const jsonBlocking = TEST.questions
      .flatMap((q) => q.options)
      .filter((o) => o.flags.some((f) => TEST.flags[f]?.severity === "BLOQUEO"))
      .map((o) => o.id)
      .sort();
    const jsonRedirect = TEST.questions
      .flatMap((q) => q.options)
      .filter((o) => o.flags.some((f) => TEST.flags[f]?.severity === "REDIRECCION"))
      .map((o) => o.id)
      .sort();
    const sql = await db
      .query("select private.triage_questions() q, private.triage_options() o, private.triage_blocking_options() b")
      .then((r) => r.rows[0])
      .catch(() => null);
    const sqlRedirect = await db
      .query("select private.triage_redirect_options() r")
      .then((r) => r.rows[0].r)
      .catch(() => null);
    const same = (a, b) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify(b);
    check("A1 · Consistencia: opciones REDIRECCION del JSON = private.triage_redirect_options()", same(sqlRedirect, jsonRedirect), `JSON=${jsonRedirect.join(",")} SQL=${sqlRedirect?.join(",") ?? "sin función"}`);
    check("A1 · Consistencia: preguntas vigentes del JSON = private.triage_questions()", same(sql?.q, jsonQuestions), `JSON=${jsonQuestions.length} SQL=${sql?.q?.length ?? "sin función"}`);
    check("A1 · Consistencia: opciones del JSON = private.triage_options()", same(sql?.o, jsonOptions), `JSON=${jsonOptions.length} SQL=${sql?.o?.length ?? "sin función"}`);
    check("A1 · Consistencia: opciones BLOQUEO del JSON = private.triage_blocking_options()", same(sql?.b, jsonBlocking), `JSON=${jsonBlocking.join(",")} SQL=${sql?.b?.join(",") ?? "sin función"}`);

    // La vivienda derivada en SQL coincide con la del JSON para cada opción de la pregunta de vivienda.
    const housingQ = TEST.questions.find((q) => q.options.some((o) => o.housing));
    const mismatches = [];
    for (const o of housingQ?.options ?? []) {
      const expected = o.housing ?? { isRented: false, hasLandlordPermission: true };
      const p = payload({ applicant_whatsapp: tel(), answers: { ...answers, [housingQ.id]: o.id }, is_rented: !expected.isRented, has_landlord_permission: !expected.hasLandlordPermission });
      await as("anon", null, () => submit(p));
      const r = await row(p.id);
      if (r?.is_rented !== expected.isRented || r?.has_landlord_permission !== expected.hasLandlordPermission) mismatches.push(o.id);
    }
    check("A1 · Consistencia: vivienda derivada en SQL = vivienda del JSON para cada opción de q4", housingQ && mismatches.length === 0, mismatches.join(",") || `${housingQ?.options.length} opciones`);
  }
  await expectError("A1 · anon NO puede ejecutar las listas privadas del triaje", /permission denied/, () =>
    as("anon", null, () => db.query("select private.triage_blocking_options()")));
  await expectError("A1 · anon NO puede ejecutar la lista privada REDIRECCION", /permission denied/, () =>
    as("anon", null, () => db.query("select private.triage_redirect_options()")));

  // ---- S2 · DOM-02: con una bandera BLOQUEO de BIENESTAR solo se puede apadrinar · migración 0006 ----
  {
    // La clasificación vive en src/lib/tipos-solicitud.ts (BANDERAS_BIENESTAR): aquí se lee del archivo.
    const TS = readFileSync(fileURLToPath(new URL("../../src/lib/tipos-solicitud.ts", import.meta.url)), "utf8");
    const bienestar = JSON.parse((TS.match(/BANDERAS_BIENESTAR\s*=\s*(\[[^\]]*\])/)?.[1] ?? "[]").replace(/'/g, '"'));
    const jsonWelfare = TEST.questions.flatMap((q) => q.options).filter((o) => o.flags.some((f) => bienestar.includes(f))).map((o) => o.id).sort();
    const sqlWelfare = await db.query("select private.triage_welfare_options() w").then((r) => [...r.rows[0].w].sort()).catch(() => null);
    check("S2 · Clasificación DOM-02 en el código: bienestar = RECHAZA_ESTERILIZACION y TENENCIA_AISLADA", JSON.stringify([...bienestar].sort()) === '["RECHAZA_ESTERILIZACION","TENENCIA_AISLADA"]', JSON.stringify(bienestar));
    check("S2 · Consistencia: opciones de bienestar del JSON = private.triage_welfare_options() (q5_d, q7_d)",
      JSON.stringify(sqlWelfare) === JSON.stringify(jsonWelfare) && JSON.stringify(jsonWelfare) === '["q5_d","q7_d"]', `JSON=${jsonWelfare.join(",")} SQL=${sqlWelfare?.join(",") ?? "sin función"}`);
    await expectError("S2 · anon NO puede ejecutar la lista privada de bienestar", /permission denied/, () =>
      as("anon", null, () => db.query("select private.triage_welfare_options()")));
    await expectError("S2 · authenticated NO puede ejecutar la lista privada de bienestar", /permission denied/, () =>
      as("authenticated", U.rio, () => db.query("select private.triage_welfare_options()")));

    const count = async (t) => (await db.query("select count(*)::int n from public.applications where applicant_whatsapp=$1", [t])).rows[0].n;
    const t1 = tel();
    await expectError("S2 · ADOPCION con q7_d (RECHAZA_ESTERILIZACION) → SOLO_APADRINAMIENTO", /SOLO_APADRINAMIENTO/, () =>
      as("anon", null, () => submit(payload({ applicant_whatsapp: t1, answers: { ...answers, q7_compromiso_etico: "q7_d" } }))));
    await expectError("S2 · HOGAR_DE_PASO con q5_d (TENENCIA_AISLADA) → SOLO_APADRINAMIENTO", /SOLO_APADRINAMIENTO/, () =>
      as("anon", null, () => submit(payload({ type: "HOGAR_DE_PASO", applicant_whatsapp: t1, answers: { ...answers, q5_ritmo_de_vida: "q5_d" } }))));
    await expectError("S2 · HOGAR_DE_PASO con el perfil de Pedro (q4_c + q5_d + q7_d …) → SOLO_APADRINAMIENTO", /SOLO_APADRINAMIENTO/, () =>
      as("anon", null, () => submit(payload({ type: "HOGAR_DE_PASO", applicant_whatsapp: t1, client_status: "FILTRO_ROJO",
        answers: { q1_frustracion_adaptacion: "q1_d", q2_presencia_diaria: "q2_d", q3_imprevisto_veterinario: "q3_d", q4_vivienda_dos_anos: "q4_c", q5_ritmo_de_vida: "q5_d", q6_hogar_convivencia: "q6_d", q7_compromiso_etico: "q7_d" } }))));
    check("S2 · Lo rechazado por DOM-02 no se guarda", (await count(t1)) === 0, `guardadas=${await count(t1)}`);
    // El rechazo ocurre ANTES de los límites de tasa: 3 intentos rechazados no le quitan su cupo de 3 al teléfono.
    const ok1 = await as("anon", null, () => submit(payload({ type: "APADRINAMIENTO", applicant_whatsapp: t1, answers: { ...answers, q7_compromiso_etico: "q7_d" }, client_status: "FILTRO_VERDE" })));
    const r1s = await row(ok1.rows[0].r.id);
    check("S2 · APADRINAMIENTO con q7_d SÍ entra (y los intentos rechazados no gastaron el cupo del teléfono)", ok1.rows[0].r.ok === true && r1s?.type === "APADRINAMIENTO", JSON.stringify(r1s?.type ?? null));
    check("S2 · APADRINAMIENTO con q7_d sigue en FILTRO_ROJO aunque el cliente diga Verde (A1 intacto)", r1s?.status === "FILTRO_ROJO", `status=${r1s?.status}`);
    const ok2 = await as("anon", null, () => submit(payload({ type: "APADRINAMIENTO", applicant_whatsapp: tel(), answers: { ...answers, q5_ritmo_de_vida: "q5_d" } })));
    check("S2 · APADRINAMIENTO con q5_d SÍ entra", ok2.rows[0].r.ok === true && (await row(ok2.rows[0].r.id))?.type === "APADRINAMIENTO");

    // NO REGRESIÓN: SIN_PERMISO_VIVIENDA (contexto) se comporta igual que antes de la 0006.
    for (const type of ["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"]) {
      const p = payload({ type, applicant_whatsapp: tel(), answers: { ...answers, q4_vivienda_dos_anos: "q4_c" }, client_status: "FILTRO_VERDE" });
      const res = await as("anon", null, () => submit(p)).then(() => null, (e) => e.message.split("\n")[0]);
      const r = await row(p.id);
      check(`S2 · No regresión: ${type} con solo q4_c (SIN_PERMISO_VIVIENDA) entra en FILTRO_ROJO, como antes`,
        res === null && r?.type === type && r?.status === "FILTRO_ROJO" && r?.is_rented === true && r?.has_landlord_permission === false, res ?? `status=${r?.status}`);
    }
    // PENDIENTE PSICÓLOGA: RECHAZA_SEGUIMIENTO (q7_c) es BLOQUEO pero no está clasificado: queda como hoy.
    {
      const p = payload({ type: "HOGAR_DE_PASO", applicant_whatsapp: tel(), answers: { ...answers, q7_compromiso_etico: "q7_c" } });
      const res = await as("anon", null, () => submit(p)).then(() => null, (e) => e.message.split("\n")[0]);
      check("S2 · PENDIENTE PSICÓLOGA: HOGAR_DE_PASO con q7_c (RECHAZA_SEGUIMIENTO) entra como hoy, en FILTRO_ROJO", res === null && (await row(p.id))?.status === "FILTRO_ROJO", res ?? "");
    }
    // Honeypot: el bot sigue recibiendo "ok" sin guardar nada (sin revelar la regla).
    const tb = tel();
    const hpw = await as("anon", null, () => submit(payload({ website: "http://spam", applicant_whatsapp: tb, answers: { ...answers, q7_compromiso_etico: "q7_d" } })));
    check("S2 · Honeypot con bandera de bienestar: ok falso y nada guardado (sin cambios)", hpw.rows[0].r.ok === true && (await count(tb)) === 0);
    const fnS2 = (await db.query(`select p.prosecdef, p.proconfig, pg_get_functiondef(p.oid) def from pg_proc p where p.oid = 'public.submit_application(jsonb)'::regprocedure`)).rows[0];
    check("S2 · submit_application sigue SECURITY DEFINER con search_path vacío y usa private.triage_welfare_options()",
      fnS2?.prosecdef === true && (fnS2?.proconfig ?? []).includes('search_path=""') && /private\.triage_welfare_options\(\)/.test(fnS2?.def ?? ""), JSON.stringify(fnS2?.proconfig ?? null));
    const grants = (await db.query(`select has_function_privilege('anon','public.submit_application(jsonb)','execute') a,
      has_function_privilege('authenticated','public.submit_application(jsonb)','execute') b`)).rows[0];
    check("S2 · anon y authenticated siguen pudiendo postularse por la RPC", grants.a === true && grants.b === true, JSON.stringify(grants));
  }

  // Escudo
  await expectError("Organización PENDIENTE no puede consultar el Escudo", /NOT_AUTHORIZED/, () =>
    as("authenticated", U.arm, () => db.query("select public.verify_adopter_hash_secure('3007778888','TEL')")));
  await expectError("anon no puede consultar el Escudo", /permission denied|NOT_AUTHORIZED/, () =>
    as("anon", null, () => db.query("select public.verify_adopter_hash_secure('3007778888','TEL')")));

  await as("authenticated", U.rio, () => db.query("select public.report_security_alert('+57 300 777 8888','TEL','INTENTO_REPRODUCCION_COMERCIAL')"));
  const stored = await db.query("select identifier_hmac from private.security_hash_alerts");
  check("El Escudo guarda HMAC (64 hex), nunca el número", stored.rows.length === 1 && /^[0-9a-f]{64}$/.test(stored.rows[0].identifier_hmac) && !stored.rows[0].identifier_hmac.includes("3007778888"));

  const naive = await db.query("select encode(extensions.digest('3007778888','sha256'),'hex') h");
  check("El HMAC no coincide con un SHA-256 ingenuo (no reversible por diccionario sin el secreto)", naive.rows[0].h !== stored.rows[0].identifier_hmac);

  const v = await as("authenticated", U.rio, () => db.query("select public.verify_adopter_hash_secure('300-777-8888','TEL') r"));
  check("Verificación encuentra el reporte normalizando el formato", v.rows[0].r.flagged === true && v.rows[0].r.severity === "INTENTO_REPRODUCCION_COMERCIAL");
  check("La verificación no devuelve hash ni datos personales", !JSON.stringify(v.rows[0].r).match(/[0-9a-f]{64}|3007778888/));

  const flagged = await as("anon", null, () => submit(payload({ applicant_whatsapp: "3007778888" })));
  const fr = await db.query("select status, shield_flag from public.applications where id=$1", [flagged.rows[0].r.id]);
  check("Solicitud de un número reportado entra silenciosamente en ROJO con alerta", fr.rows[0].status === "FILTRO_ROJO" && fr.rows[0].shield_flag === true);

  let limited = false;
  for (let i = 0; i < 25 && !limited; i++) {
    try {
      await as("authenticated", U.rio, () => db.query(`select public.verify_adopter_hash_secure('30000000${String(i).padStart(2, "0")}','TEL')`));
    } catch (e) {
      limited = /RATE_LIMIT/.test(e.message);
    }
  }
  check("Anti-enumeración: el Escudo corta tras 20 consultas por hora", limited);

  // Aislamiento entre organizaciones
  const seenRio = await as("authenticated", U.rio, () => db.query("select count(*)::int n from public.applications"));
  const seenArm = await as("authenticated", U.arm, () => db.query("select count(*)::int n from public.applications"));
  check("Cada organización ve solo solicitudes de sus animales", seenRio.rows[0].n >= 4 && seenArm.rows[0].n === 0, `rio=${seenRio.rows[0].n} arm=${seenArm.rows[0].n}`);

  await expectError("authenticated NO puede modificar solicitudes directamente (solo RPC)", /permission denied/, () =>
    as("authenticated", U.rio, () => db.query("update public.applications set status='APROBADO'")));
  await expectError("Otra organización NO puede cambiar el estado de solicitudes ajenas", /NOT_AUTHORIZED/, () =>
    as("authenticated", U.arm, () => db.query("select public.set_application_status($1,'APROBADO')", [r1.rows[0].r.id])));
  await as("authenticated", U.rio, () => db.query("select public.set_application_status($1,'APROBADO')", [r1.rows[0].r.id]));
  check("La organización dueña sí cambia el estado", (await db.query("select status from public.applications where id=$1", [r1.rows[0].r.id])).rows[0].status === "APROBADO");

  // Acta
  await as("authenticated", U.rio, () =>
    db.query("select public.register_contract($1,$2,'ACTA-RIO-20261019-7F3A',$3,'Persona Prueba')", [r1.rows[0].r.id, PET_RIO, "a".repeat(64)]));
  const after = await as("anon", null, () => db.query("select public.get_catalog() c"));
  check("Acta registrada marca la mascota ADOPTADO y sale del catálogo", after.rows[0].c.length === 0);
  await expectError("Huella de acta inválida se rechaza", /check constraint/, () =>
    as("authenticated", U.rio, () => db.query("select public.register_contract(null,$1,'ACTA-RIO-20261019-0000','zz','X Y')", [PET_RIO])));

  await as("authenticated", U.rio, () => db.query("select public.record_followup($1,'DIA_3')", [r1.rows[0].r.id]));
  await as("authenticated", U.rio, () => db.query("select public.record_followup($1,'DIA_3')", [r1.rows[0].r.id]));
  check("Seguimiento 3-3-3 idempotente", (await db.query("select count(*)::int n from public.followups")).rows[0].n === 1);

  // ---- A2 · Evidencia del acta (SEG-03) · migración 0003 ----
  {
    const ORG_X = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    const P = {
      libre: "a2a2a2a2-0001-4000-8000-000000000001", // sin actas ni seguimientos
      acta: "a2a2a2a2-0002-4000-8000-000000000002", // con acta (y luego solicitud + seguimiento)
      seguimiento: "a2a2a2a2-0003-4000-8000-000000000003", // solicitud con seguimiento, sin acta
      purga: "a2a2a2a2-0004-4000-8000-000000000004", // solicitud DESCARTADA vieja con seguimiento
      orgX: "a2a2a2a2-0005-4000-8000-000000000005", // mascota con acta de otra organización
    };
    const petSql = (id, org, name) =>
      `insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
       values ('${id}','${org}','${name}','PERRO','HEMBRA','MEDIANO',24,'Riohacha','Historia suficientemente larga',3,3,3,3,3)`;
    const appSql = (id, pet, status, ageDays = 0) =>
      `insert into public.applications (id,pet_id,type,status,applicant_name,applicant_whatsapp,whatsapp_hmac,applicant_city,housing_type,
         is_rented,has_landlord_permission,has_safety_nets,answers,test_version,consent_version,created_at,updated_at)
       values ('${id}','${pet}','ADOPCION','${status}','Persona A2','3120000000','x','Riohacha','CASA',false,true,false,'${JSON.stringify(answers)}',
         '2.0.0','habeas-data-v2-2026-12', now() - interval '${ageDays} days', now() - interval '${ageDays} days')`;
    const contractSql = (pet, org, n) =>
      `insert into public.adoption_contracts (pet_id,org_id,contract_number,document_sha256,signer_name)
       values ('${pet}','${org}','ACTA-RIO-20261212-${n}','${"b".repeat(64)}','Persona A2')`;
    const A_ACTA = crypto.randomUUID(), A_SEG = crypto.randomUUID(), A_PURGA = crypto.randomUUID();
    await db.exec(`
      insert into public.organizations (id,name,type,tier,ciudad,whatsapp) values ('${ORG_X}','Org A2','FUNDACION','VERIFICADO_BASICO','Riohacha','3001119999');
      ${petSql(P.libre, ORG_RIO, "Libre")}; ${petSql(P.acta, ORG_RIO, "ConActa")}; ${petSql(P.seguimiento, ORG_RIO, "ConSeguimiento")};
      ${petSql(P.purga, ORG_RIO, "Purga")}; ${petSql(P.orgX, ORG_X, "DeOrgX")};
      ${contractSql(P.acta, ORG_RIO, "A201")}; ${contractSql(P.orgX, ORG_X, "A202")};
      ${appSql(A_ACTA, P.acta, "APROBADO")}; ${appSql(A_SEG, P.seguimiento, "APROBADO")}; ${appSql(A_PURGA, P.purga, "DESCARTADO", 200)};
      insert into public.followups (application_id, milestone) values ('${A_ACTA}','DIA_3'), ('${A_SEG}','DIA_3'), ('${A_PURGA}','DIA_15');
    `);
    const exists = async (table, id) => (await db.query(`select count(*)::int n from public.${table} where id=$1`, [id])).rows[0].n === 1;
    const contractsOf = async (pet) => (await db.query("select count(*)::int n from public.adoption_contracts where pet_id=$1", [pet])).rows[0].n;

    const d1 = await as("authenticated", U.rio, () => db.query("delete from public.pets where id=$1 returning id", [P.libre]));
    check("A2 · ORG_EDITOR NO puede borrar una mascota (sin actas): 0 filas y la mascota sigue", d1.rows.length === 0 && (await exists("pets", P.libre)), `borradas=${d1.rows.length}`);
    const d2 = await as("authenticated", U.rio, () => db.query("delete from public.pets where id=$1 returning id", [P.acta]));
    check("A2 · ORG_EDITOR NO puede borrar una mascota con acta: 0 filas y el acta sigue", d2.rows.length === 0 && (await contractsOf(P.acta)) === 1, `borradas=${d2.rows.length} actas=${await contractsOf(P.acta)}`);
    await expectError("A2 · Curaduría NO puede borrar una mascota con acta (on delete restrict)", /foreign key/, () =>
      as("authenticated", U.curadora, () => db.query("delete from public.pets where id=$1 returning id", [P.acta])));
    // organizations no tiene política DELETE: por la API nadie la borra; el único camino es el SQL Editor (postgres).
    const dOrg = await as("authenticated", U.curadora, () => db.query("delete from public.organizations where id=$1 returning id", [ORG_X]));
    check("A2 · Por la API nadie borra organizaciones (sin política DELETE): 0 filas", dOrg.rows.length === 0, `borradas=${dOrg.rows.length}`);
    await expectError("A2 · Ni desde el SQL Editor (postgres) se borra una organización con actas (on delete restrict)", /foreign key/, () =>
      db.query("delete from public.organizations where id=$1", [ORG_X]));
    await expectError("A2 · Curaduría NO puede borrar una mascota cuya solicitud tiene seguimiento 3-3-3", /foreign key/, () =>
      as("authenticated", U.curadora, () => db.query("delete from public.pets where id=$1 returning id", [P.seguimiento])));
    const d6 = await as("authenticated", U.curadora, () => db.query("delete from public.pets where id=$1 returning id", [P.libre]));
    check("A2 · Curaduría SÍ puede borrar una mascota sin actas ni seguimientos", d6.rows.length === 1, `borradas=${d6.rows.length}`);

    let purgeError = null;
    try {
      await db.query("select private.purge_expired_data()");
    } catch (e) {
      purgeError = e.message.split("\n")[0];
    }
    const purgeKept = (await exists("applications", A_PURGA)) && (await db.query("select count(*)::int n from public.followups where application_id=$1", [A_PURGA])).rows[0].n === 1;
    check("A2 · La purga no falla con una DESCARTADA vieja con seguimiento y la conserva (con su seguimiento)", purgeError === null && purgeKept, purgeError ?? `conservada=${purgeKept}`);

    const fk = await db.query(`
      select c.conrelid::regclass::text t, a.attname col, c.confdeltype d
        from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
       where c.contype = 'f' and ((c.conrelid = 'public.adoption_contracts'::regclass and a.attname in ('pet_id','org_id'))
          or (c.conrelid = 'public.followups'::regclass and a.attname = 'application_id'))`);
    check("A2 · FK adoption_contracts.pet_id, adoption_contracts.org_id y followups.application_id son ON DELETE RESTRICT",
      fk.rows.length === 3 && fk.rows.every((r) => r.d === "r"), fk.rows.map((r) => `${r.t}.${r.col}=${r.d}`).join(" "));

    // Archivar (published=false) reemplaza el borrado.
    const inCatalog = async (name) => (await as("anon", null, () => db.query("select public.get_catalog() c"))).rows[0].c.some((p) => p.name === name);
    await as("authenticated", U.rio, () => db.query("update public.pets set published=false where id=$1", [P.acta]));
    check("A2 · Mascota archivada (published=false) NO sale en get_catalog", !(await inCatalog("ConActa")));
    const seen = await as("authenticated", U.rio, () => db.query(`
      select (select count(*)::int from public.pets where id=$1) pets,
             (select count(*)::int from public.applications a join public.pets p on p.id=a.pet_id where a.pet_id=$1) apps,
             (select count(*)::int from public.adoption_contracts where pet_id=$1) actas,
             (select count(*)::int from public.followups f join public.applications a on a.id=f.application_id where a.pet_id=$1) segs`, [P.acta]));
    const s = seen.rows[0];
    check("A2 · La fundación sigue viendo la mascota archivada con su solicitud, su acta y sus seguimientos",
      s.pets === 1 && s.apps === 1 && s.actas === 1 && s.segs === 1, `pets=${s.pets} apps=${s.apps} actas=${s.actas} segs=${s.segs}`);
    await as("authenticated", U.rio, () => db.query("update public.pets set published=true where id=$1", [P.acta]));
    check("A2 · La mascota archivada se puede volver a publicar y reaparece en el catálogo", await inCatalog("ConActa"));
  }

  const me = await as("authenticated", U.rio, () => db.query("select public.my_membership() m"));
  check("my_membership devuelve rol y organización verificada", me.rows[0].m.role === "ORG_EDITOR" && me.rows[0].m.org_verified === true);

  // Storage
  await expectError("Storage: anon no puede subir fotos", /permission denied|row-level security/, () =>
    as("anon", null, () => db.query("insert into storage.objects (bucket_id,name) values ('pet-photos','riohacha/x/0.webp')")));
  await expectError("Storage: subida fuera de las carpetas de ciudad se rechaza", /row-level security/, () =>
    as("authenticated", U.rio, () => db.query("insert into storage.objects (bucket_id,name) values ('pet-photos','bogota/x/0.webp')")));
  await as("authenticated", U.rio, () => db.query("insert into storage.objects (bucket_id,name,owner) values ('pet-photos','riohacha/x/0.webp',$1)", [U.rio]));
  check("Storage: miembro sube a riohacha/<id>/0.webp", true);
  const bucket = await db.query("select file_size_limit, allowed_mime_types from storage.buckets where id='pet-photos'");
  check("Bucket limitado a 64 KB y solo WebP/JPEG", Number(bucket.rows[0].file_size_limit) === 65536 && bucket.rows[0].allowed_mime_types.length === 2);

  // ---- A3 · Rate limits que MARCAN en vez de bloquear (SEG-02) · migración 0004 ----
  {
    const PET_DOS = "a3a3a3a3-0001-4000-8000-000000000001";
    const PET_GLOBAL = "a3a3a3a3-0002-4000-8000-000000000002";
    const PET_IP = "a3a3a3a3-0003-4000-8000-000000000003";
    for (const [id, name] of [[PET_DOS, "Objetivo"], [PET_GLOBAL, "Global"], [PET_IP, "PorIP"]]) {
      await db.exec(`insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
                     values ('${id}','${ORG_RIO}','${name}','PERRO','MACHO','MEDIANO',24,'Riohacha','Historia suficientemente larga',3,3,3,3,3)`);
    }
    const tryq = async (fn) => {
      try {
        return { ok: true, r: await fn() };
      } catch (e) {
        return { ok: false, e: e.message.split("\n")[0] };
      }
    };
    const spamOf = async (id) => (await db.query("select spam_suspect from public.applications where id=$1", [id])).rows[0]?.spam_suspect;

    // 45 solicitudes falsas a la misma mascota con números rotados (sin IP: PGlite no trae cabeceras).
    const fakes = [];
    let firstError = null;
    for (let i = 0; i < 45; i++) {
      const p = payload({ pet_id: PET_DOS, applicant_whatsapp: tel() });
      const r = await tryq(() => as("anon", null, () => submit(p)));
      if (r.ok) fakes.push(p.id);
      else firstError ??= r.e;
    }
    check("A3 · 45 solicitudes a la misma mascota NO bloquean la mascota (APP_PET marca)", fakes.length === 45, firstError ?? `aceptadas=${fakes.length}`);
    const legit = payload({ pet_id: PET_DOS, applicant_whatsapp: tel(), applicant_name: "Persona Legítima" });
    const rl = await tryq(() => as("anon", null, () => submit(legit)));
    check("A3 · La n.º 46 (legítima) se ACEPTA", rl.ok && rl.r.rows[0].r.ok === true, rl.ok ? "" : rl.e);
    let firstFlags = [];
    let lastFlags = [];
    if (fakes.length === 45) {
      firstFlags = await Promise.all(fakes.slice(0, 40).map(spamOf));
      lastFlags = await Promise.all(fakes.slice(40).map(spamOf));
    }
    check("A3 · Las primeras 40 quedan SIN marca (spam_suspect = false)", firstFlags.length === 40 && firstFlags.every((f) => f === false), JSON.stringify([...new Set(firstFlags)]));
    check("A3 · De la 41.ª en adelante quedan marcadas (spam_suspect = true)", lastFlags.length === 5 && lastFlags.every((f) => f === true), JSON.stringify(lastFlags));
    check("A3 · La n.º 46 queda marcada para revisión, no rechazada", rl.ok && (await spamOf(legit.id)) === true);

    // Límite global: con 600 eventos sembrados, la siguiente se acepta marcada.
    await db.exec(`insert into private.rate_limit_events (bucket, key_hash) select 'APP_GLOBAL', 'all' from generate_series(1, 600)`);
    const g = payload({ pet_id: PET_GLOBAL, applicant_whatsapp: tel() });
    const rg = await tryq(() => as("anon", null, () => submit(g)));
    check("A3 · Superado APP_GLOBAL (600/24 h) la plataforma NO se bloquea: se acepta y queda marcada", rg.ok && (await spamOf(g.id)) === true, rg.ok ? "" : rg.e);
    await db.exec(`delete from private.rate_limit_events where bucket = 'APP_GLOBAL'`);

    // Los bloqueos duros se mantienen: teléfono (3/24 h) e IP (10/h).
    const sameTel = tel();
    for (let i = 0; i < 3; i++) await as("anon", null, () => submit(payload({ pet_id: PET_GLOBAL, applicant_whatsapp: sameTel })));
    await expectError("A3 · APP_TEL sigue bloqueando: 4.ª del mismo WhatsApp → RATE_LIMIT", /RATE_LIMIT/, () =>
      as("anon", null, () => submit(payload({ pet_id: PET_GLOBAL, applicant_whatsapp: sameTel }))));
    await db.exec(`select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.7"}', false)`);
    let ipOk = 0;
    let ipErr = null;
    for (let i = 0; i < 11; i++) {
      const r = await tryq(() => as("anon", null, () => submit(payload({ pet_id: PET_IP, applicant_whatsapp: tel() }))));
      if (r.ok) ipOk++;
      else ipErr = r.e;
    }
    await db.exec(`select set_config('request.headers', '', false)`);
    check("A3 · APP_IP sigue bloqueando: 10 pasan y la 11.ª de la misma IP → RATE_LIMIT", ipOk === 10 && /RATE_LIMIT/.test(ipErr ?? ""), `aceptadas=${ipOk} error=${ipErr}`);

    // La fundación dueña ve la marca; anon nunca lee la tabla.
    const seen = await tryq(() => as("authenticated", U.rio, () => db.query("select spam_suspect from public.applications where id=$1", [legit.id])));
    check("A3 · La fundación dueña lee spam_suspect de sus solicitudes", seen.ok && seen.r.rows[0]?.spam_suspect === true, seen.ok ? "" : seen.e);
    const col = await db.query(`select is_nullable, column_default from information_schema.columns where table_schema='public' and table_name='applications' and column_name='spam_suspect'`);
    check("A3 · Columna spam_suspect boolean NOT NULL DEFAULT false", col.rows[0]?.is_nullable === "NO" && /false/.test(col.rows[0]?.column_default ?? ""), JSON.stringify(col.rows[0] ?? null));
    const fn = await db.query(`select p.prosecdef, p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='rate_limit_exceeded'`);
    check("A3 · private.rate_limit_exceeded es SECURITY DEFINER con search_path vacío", fn.rows[0]?.prosecdef === true && (fn.rows[0]?.proconfig ?? []).includes('search_path=""'), JSON.stringify(fn.rows[0] ?? null));
    await expectError("A3 · anon NO puede ejecutar private.rate_limit_exceeded", /permission denied/, () =>
      as("anon", null, () => db.query("select private.rate_limit_exceeded('X','y',1,interval '1 hour')")));
  }

  // Keep-alive
  const hb =await as("anon", null, () => db.query("select public.heartbeat() h"));
  check("heartbeat() ejecutable por anon (GitHub Action keep-alive)", hb.rows[0].h.ok === true);

  // Funciones privadas no ejecutables
  await expectError("anon no puede ejecutar private.hmac_identifier (oráculo de hashes)", /permission denied/, () =>
    as("anon", null, () => db.query("select private.hmac_identifier('TEL','3007778888')")));
  await expectError("authenticated tampoco puede usar el oráculo HMAC", /permission denied/, () =>
    as("authenticated", U.rio, () => db.query("select private.hmac_identifier('TEL','3007778888')")));

  // Idempotencia de la migración
  await db.exec(MIGRATION);
  check("La migración es re-ejecutable (idempotente)", true);
} catch (e) {
  results.push("FAIL · Excepción no controlada: " + e.message);
}

// ---- A3 · supabase/snippets/02_demo_datos_ficticios.sql (proyecto de demo) ----
async function freshDb() {
  const d = new PGlite({ extensions: { pgcrypto } });
  await d.exec(STUBS);
  await d.exec(MIGRATION);
  return d;
}
try {
  const SNIPPET = readFileSync(fileURLToPath(new URL("../snippets/02_demo_datos_ficticios.sql", import.meta.url)), "utf8");
  const emails = ["curaduria.demo@ejemplo.com", "fundacion.verificada.demo@ejemplo.com", "fundacion.pendiente.demo@ejemplo.com"];
  const seedUsers = (d) => d.exec(`insert into auth.users values ${emails.map((e) => `('${crypto.randomUUID()}','${e}')`).join(",")}`);

  // (a) Base vacía con las cuentas invitadas: se aplica, y es re-ejecutable.
  const demo = await freshDb();
  await seedUsers(demo);
  await demo.exec(SNIPPET);
  await demo.exec(SNIPPET);
  const roles = (await demo.query(`select m.role, o.tier from public.members m left join public.organizations o on o.id = m.org_id order by 1, 2`)).rows;
  check("A3 · Snippet demo: 3 cuentas (CURADOR, ORG_EDITOR verificada, ORG_EDITOR pendiente)",
    JSON.stringify(roles) === JSON.stringify([{ role: "CURADOR", tier: null }, { role: "ORG_EDITOR", tier: "PENDIENTE" }, { role: "ORG_EDITOR", tier: "VERIFICADO_BASICO" }]), JSON.stringify(roles));
  const cat = (await demo.query("select public.get_catalog() c")).rows[0].c;
  check("A3 · Snippet demo: 8 animales en el catálogo, ninguno de la organización PENDIENTE", cat.length === 8 && !cat.some((p) => p.name === "Chispa"), `n=${cat.length}`);
  const apps = (await demo.query(`select applicant_name, status from public.applications where consent_version='demo-ficticio' order by 1`)).rows;
  check("A3 · Snippet demo: 3 solicitudes por la RPC (Ana → AMARILLO, Laura → VERDE, Pedro → ROJO)",
    apps.map((a) => a.status).join(",") === "FILTRO_AMARILLO,FILTRO_VERDE,FILTRO_ROJO", JSON.stringify(apps));
  const tels = (await demo.query(`select whatsapp as t from public.organizations union all select applicant_whatsapp from public.applications`)).rows;
  check("A3 · Snippet demo: todos los WhatsApp son ficticios (prefijo 399)", tels.every((r) => r.t.startsWith("399")), tels.map((r) => r.t).join(","));
  const orgs = (await demo.query(`select count(*)::int n from public.organizations where name not like '[DEMO]%'`)).rows[0].n;
  check("A3 · Snippet demo: todas las organizaciones llevan el prefijo [DEMO]", orgs === 0);
  await demo.close();

  // (b) Base con una organización real: se detiene y no escribe nada.
  const prod = await freshDb();
  await seedUsers(prod);
  await prod.exec(`insert into public.organizations (name,type,tier,ciudad,whatsapp) values ('Fundación Real','FUNDACION','VERIFICADO_BASICO','Riohacha','3001234567')`);
  let guardErr = null;
  try {
    await prod.exec(SNIPPET);
  } catch (e) {
    guardErr = e.message.split("\n")[0];
  }
  const after = (await prod.query(`select (select count(*)::int from public.organizations) o, (select count(*)::int from public.pets) p, (select count(*)::int from public.members) m`)).rows[0];
  check("A3 · Snippet demo: en una base con organizaciones reales se detiene (NO_ES_PROYECTO_DEMO) sin escribir nada",
    /NO_ES_PROYECTO_DEMO/.test(guardErr ?? "") && after.o === 1 && after.p === 0 && after.m === 0, `${guardErr} · ${JSON.stringify(after)}`);
  await prod.close();

  // (c) Cuentas sin invitar: se detiene y dice cuáles faltan.
  const sinCuentas = await freshDb();
  let missErr = null;
  try {
    await sinCuentas.exec(SNIPPET);
  } catch (e) {
    missErr = e.message.split("\n")[0];
  }
  check("A3 · Snippet demo: sin las cuentas invitadas se detiene con FALTAN_CUENTAS", /FALTAN_CUENTAS/.test(missErr ?? ""), missErr ?? "no lanzó error");
  await sinCuentas.close();
} catch (e) {
  results.push("FAIL · A3 · Snippet demo: excepción no controlada: " + e.message.split("\n")[0]);
}

// ---- A4 · Escudo por organización (CUM-02) · migración 0005 ----
// Base nueva: usuarios frescos (U.rio ya agotó sus 20 consultas por hora) y libertad para
// renombrar TODAS las organizaciones a [DEMO] sin afectar las demás pruebas.
try {
  const d = await freshDb();
  const on = async (role, uid, fn) => {
    await d.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false); set role ${role};`);
    try {
      return await fn();
    } finally {
      await d.exec("reset role;");
    }
  };
  const err = async (name, pattern, fn) => {
    try {
      await fn();
      check(name, false, "no lanzó error");
    } catch (e) {
      check(name, pattern.test(e.message), e.message.split("\n")[0]);
    }
  };
  const A = { org: crypto.randomUUID(), user: crypto.randomUUID(), pet: crypto.randomUUID() };
  const B = { org: crypto.randomUUID(), user: crypto.randomUUID(), pet: crypto.randomUUID() };
  const CUR = crypto.randomUUID();
  const petSql = (pet, org, name) =>
    `insert into public.pets (id,org_id,name,species,sex,size,age_months,ciudad,story,vec_e,vec_s,vec_t,vec_f,vec_c)
     values ('${pet}','${org}','${name}','PERRO','HEMBRA','MEDIANO',24,'Riohacha','Historia suficientemente larga',3,3,3,3,3)`;
  await d.exec(`
    insert into auth.users values ('${A.user}','a4a@x.co'),('${B.user}','a4b@x.co'),('${CUR}','a4cur@x.co');
    insert into public.organizations (id,name,type,tier,ciudad,whatsapp) values
      ('${A.org}','Fundación A4-A','FUNDACION','VERIFICADO_BASICO','Riohacha','3001110001'),
      ('${B.org}','Fundación A4-B','FUNDACION','VERIFICADO_BASICO','Armenia','3001110002');
    insert into public.members values ('${A.user}','ORG_EDITOR','${A.org}'),('${B.user}','ORG_EDITOR','${B.org}'),('${CUR}','CURADOR',null);
    ${petSql(A.pet, A.org, "PerroA4A")}; ${petSql(B.pet, B.org, "PerroA4B")};
  `);
  const verify = async (uid, num) => (await on("authenticated", uid, () => d.query("select public.verify_adopter_hash_secure($1,'TEL') r", [num]))).rows[0].r;
  const postular = async (pet, num) => {
    const r = await on("anon", null, () => d.query("select public.submit_application($1::jsonb) r", [JSON.stringify(payload({ pet_id: pet, applicant_whatsapp: num }))]));
    return (await d.query("select status, shield_flag from public.applications where id=$1", [r.rows[0].r.id])).rows[0];
  };
  const X = "3005550101", Y = "3005550202", Z = "3005550303";

  await on("authenticated", B.user, () => d.query("select public.report_security_alert($1,'TEL','ALTA_MALTRATO_ABANDONO')", [X]));
  const aVeX = await verify(A.user, X);
  check("A4 · Sin Escudo compartido, la fundación A NO ve el reporte de la fundación B (sin cruce)", aVeX.flagged === false, JSON.stringify(aVeX));
  const bVeX = await verify(B.user, X);
  check("A4 · La fundación B sí ve su propio reporte (alcance PROPIO)", bVeX.flagged === true && bVeX.alcance === "PROPIO", JSON.stringify(bVeX));
  check("A4 · La respuesta incluye el alcance sin datos personales", !JSON.stringify(bVeX).match(/[0-9a-f]{64}|3005550101/));

  const appA = await postular(A.pet, X);
  check("A4 · Postulación de X a un animal de A: el reporte de B NO la pone en ROJO", appA.shield_flag === false && appA.status !== "FILTRO_ROJO", JSON.stringify(appA));
  const appB = await postular(B.pet, X);
  check("A4 · Postulación de X a un animal de B (que reportó): ROJO silencioso con alerta", appB.shield_flag === true && appB.status === "FILTRO_ROJO", JSON.stringify(appB));

  const curVeX = await verify(CUR, X);
  check("A4 · La curaduría NO ve reportes de las fundaciones (sin cruce)", curVeX.flagged === false, JSON.stringify(curVeX));
  await on("authenticated", CUR, () => d.query("select public.report_security_alert($1,'TEL','INTENTO_REPRODUCCION_COMERCIAL',null,'Riohacha')", [Y]));
  const curVeY = await verify(CUR, Y);
  check("A4 · La curaduría ve lo que ella misma registró", curVeY.flagged === true && curVeY.alcance === "PROPIO", JSON.stringify(curVeY));
  const aVeY = await verify(A.user, Y);
  check("A4 · Una fundación NO ve lo que registró la curaduría", aVeY.flagged === false, JSON.stringify(aVeY));

  // Bandera encendida en una base con organizaciones reales: no surte efecto (guarda "solo demo").
  await d.exec("update private.feature_flags set enabled = true where name = 'escudo_compartido'");
  const realOn = await verify(A.user, X);
  check("A4 · Bandera encendida con organizaciones reales → sigue SIN cruce (solo funciona en la demo)", realOn.flagged === false && realOn.alcance === "PROPIO", JSON.stringify(realOn));

  // Con TODAS las organizaciones [DEMO] (proyecto aleya-demo): hay cruce.
  await d.exec("update public.organizations set name = '[DEMO] ' || name");
  const demoOn = await verify(A.user, X);
  check("A4 · Demo con la bandera encendida → cruce entre organizaciones (alcance COMPARTIDO)", demoOn.flagged === true && demoOn.alcance === "COMPARTIDO", JSON.stringify(demoOn));
  const appDemo = await postular(A.pet, X);
  check("A4 · Demo compartida: la postulación a A entra en ROJO por el reporte de B", appDemo.shield_flag === true && appDemo.status === "FILTRO_ROJO", JSON.stringify(appDemo));
  await d.exec("update private.feature_flags set enabled = false where name = 'escudo_compartido'");
  const demoOff = await verify(A.user, X);
  check("A4 · Demo con la bandera apagada → vuelve a no haber cruce", demoOff.flagged === false, JSON.stringify(demoOff));
  const appZ = await postular(A.pet, Z);
  check("A4 · Un número sin reportes sigue entrando normal", appZ.shield_flag === false, JSON.stringify(appZ));

  // La bandera y su función son privadas.
  const flag = (await d.query("select enabled from private.feature_flags where name='escudo_compartido'")).rows[0];
  check("A4 · private.feature_flags existe con escudo_compartido apagado por defecto", flag?.enabled === false, JSON.stringify(flag ?? null));
  await err("A4 · anon NO lee private.feature_flags", /permission denied/, () => on("anon", null, () => d.query("select * from private.feature_flags")));
  await err("A4 · authenticated NO enciende el Escudo compartido", /permission denied/, () =>
    on("authenticated", A.user, () => d.query("update private.feature_flags set enabled = true")));
  await err("A4 · anon NO ejecuta private.escudo_compartido()", /permission denied/, () => on("anon", null, () => d.query("select private.escudo_compartido()")));
  await err("A4 · authenticated NO ejecuta private.escudo_compartido()", /permission denied/, () =>
    on("authenticated", A.user, () => d.query("select private.escudo_compartido()")));
  const fn = await d.query("select prosecdef, proconfig from pg_proc where oid = 'private.escudo_compartido()'::regprocedure");
  check("A4 · private.escudo_compartido es SECURITY DEFINER con search_path vacío",
    fn.rows[0]?.prosecdef === true && (fn.rows[0]?.proconfig ?? []).includes('search_path=""'), JSON.stringify(fn.rows[0] ?? null));
  for (const f of ["public.verify_adopter_hash_secure(text,text)", "public.submit_application(jsonb)"]) {
    const g = await d.query(`select prosecdef, proconfig from pg_proc where oid = '${f}'::regprocedure`);
    check(`A4 · ${f} sigue SECURITY DEFINER con search_path vacío`, g.rows[0]?.prosecdef === true && (g.rows[0]?.proconfig ?? []).includes('search_path=""'));
  }
  await d.exec("update private.feature_flags set enabled = true where name = 'escudo_compartido'");
  await d.exec(MIGRATION);
  const flags = (await d.query("select count(*)::int n, bool_and(enabled) on_ from private.feature_flags where name='escudo_compartido'")).rows[0];
  check("A4 · Re-ejecutar las migraciones no duplica la bandera ni pisa su valor", flags.n === 1 && flags.on_ === true, JSON.stringify(flags));
} catch (e) {
  results.push("FAIL · A4 · Escudo por organización: excepción no controlada: " + e.message.split("\n")[0]);
}

// ---- S1 · Paquete de demo: supabase/demo/aplicar-demo.sql y verificar-demo.sql ----
// aplicar-demo.sql = guarda [DEMO] + TODAS las migraciones + snippet 02, en una sola transacción.
// verificar-demo.sql = ESTRUCTURA + A1…A4 + DEMO, termina A PROPÓSITO en error (no deja datos).
try {
  const DEMO_DIR = fileURLToPath(new URL("../demo/", import.meta.url));
  const leerDemo = (f) => readFileSync(DEMO_DIR + f, "utf8");
  const lf = (s) => s.replace(/\r\n/g, "\n");
  const APLICAR = leerDemo("aplicar-demo.sql");
  const VERIFICAR = leerDemo("verificar-demo.sql");
  const CUENTAS = ["curaduria.demo@ejemplo.com", "fundacion.verificada.demo@ejemplo.com", "fundacion.pendiente.demo@ejemplo.com"];
  const stubsDb = async () => {
    const d = new PGlite({ extensions: { pgcrypto } });
    await d.exec(STUBS);
    return d;
  };
  const cuentas = (d, emails = CUENTAS) => d.exec(`insert into auth.users values ${emails.map((e) => `('${crypto.randomUUID()}','${e}')`).join(",")}`);
  // Un error dentro de begin…commit deja la transacción abortada: se cierra con rollback.
  const errorDe = async (d, sql) => {
    try {
      await d.exec(sql);
      return null;
    } catch (e) {
      await d.exec("rollback").catch(() => {});
      return e.message.split("\n")[0];
    }
  };
  const conteos = async (d) => {
    const tablas = (await d.query(`select table_schema || '.' || table_name t from information_schema.tables
       where table_schema in ('public','private') and table_type = 'BASE TABLE' order by 1`)).rows.map((r) => r.t);
    const out = {};
    for (const t of tablas) out[t] = (await d.query(`select count(*)::int n from ${t}`)).rows[0].n;
    return out;
  };
  const estadoDemo = async (d) => ({
    orgs: (await d.query(`select count(*)::int n, count(*) filter (where name not like '[DEMO]%')::int reales from public.organizations`)).rows[0],
    catalogo: (await d.query("select public.get_catalog() c")).rows[0].c.map((p) => p.name).sort(),
    solicitudes: (await d.query(`select applicant_name || ' → ' || status s from public.applications where consent_version = 'demo-ficticio' order by 1`)).rows.map((r) => r.s),
    tipos: (await d.query(`select applicant_name || ' · ' || type s from public.applications where consent_version = 'demo-ficticio' order by 1`)).rows.map((r) => r.s),
    roles: (await d.query(`select u.email, m.role, o.tier from public.members m join auth.users u on u.id = m.user_id
       left join public.organizations o on o.id = m.org_id order by 1`)).rows,
    bandera: (await d.query(`select enabled from private.feature_flags where name = 'escudo_compartido'`)).rows[0]?.enabled ?? null,
  });

  // (6) El archivo está al día con el generador y lleva las migraciones literales, en orden y con su huella.
  const { generarAplicarDemo } = await import("../../scripts/generar-paquete-demo.mjs");
  check("S1 · aplicar-demo.sql está al día con el generador (npm run demo:paquete)", lf(APLICAR) === generarAplicarDemo());
  const pos = MIGRATION_FILES.map((f) => lf(APLICAR).indexOf(lf(readFileSync(MIG_DIR + f, "utf8"))));
  check(`S1 · aplicar-demo.sql contiene literales y en orden ${MIGRATION_FILES.join(", ")}`,
    pos.every((p, i) => p >= 0 && (i === 0 || p > pos[i - 1])), JSON.stringify(pos));
  check("S1 · aplicar-demo.sql anota la huella de la 0005 del informe A4 (b125cef2…e8d8)",
    APLICAR.includes("b125cef22acaa7294cbf9505698bff9aa8b68274a537e17bbc321926dfebe8d8"));
  check("S2 · aplicar-demo.sql anota la huella de la 0006 del informe S2 (1df220ca…10ef)",
    lf(APLICAR).includes("MIGRACIÓN 0006_solo_apadrinar_bienestar.sql\n-- │ sha256 (LF): 1df220ca72088120a8073635a2aab512026940eb74c4d0384186b6c20f1610ef"));
  check("S1 · aplicar-demo.sql es una sola transacción (begin … commit)", /^begin;$/m.test(APLICAR) && /^commit;$/m.test(APLICAR));

  // (1) Base vacía de Supabase (solo stubs) con las 3 cuentas: migraciones + datos + roles.
  const d = await stubsDb();
  await cuentas(d);
  const e1 = await errorDe(d, APLICAR);
  check("S1 · aplicar-demo.sql se aplica en una base vacía con las 3 cuentas", e1 === null, e1 ?? "");
  const st = await estadoDemo(d);
  check("S1 · Demo: 3 organizaciones, todas [DEMO]", st.orgs.n === 3 && st.orgs.reales === 0, JSON.stringify(st.orgs));
  check("S1 · Demo: 8 animales en el catálogo, sin Chispa (organización PENDIENTE)", st.catalogo.length === 8 && !st.catalogo.includes("Chispa"), st.catalogo.join(","));
  check("S1 · Demo: Ana → AMARILLO, Laura → VERDE, Pedro → ROJO (lo decide el servidor)",
    st.solicitudes.join(" | ") === "Ana Ficticia → FILTRO_AMARILLO | Laura Ficticia → FILTRO_VERDE | Pedro Ficticio → FILTRO_ROJO", st.solicitudes.join(" | "));
  check("S2 · Demo: Pedro (perfil con banderas de bienestar) es APADRINAMIENTO; Ana y Laura siguen en ADOPCION",
    st.tipos.join(" | ") === "Ana Ficticia · ADOPCION | Laura Ficticia · ADOPCION | Pedro Ficticio · APADRINAMIENTO", st.tipos.join(" | "));
  check("S1 · Demo: cuentas de prueba con su rol (curaduría, fundación verificada, fundación pendiente)",
    JSON.stringify(st.roles) === JSON.stringify([
      { email: CUENTAS[0], role: "CURADOR", tier: null },
      { email: CUENTAS[2], role: "ORG_EDITOR", tier: "PENDIENTE" },
      { email: CUENTAS[1], role: "ORG_EDITOR", tier: "VERIFICADO_BASICO" },
    ]), JSON.stringify(st.roles));
  check("S1 · Demo: Escudo compartido apagado (0005 aplicada)", st.bandera === false, String(st.bandera));

  // (2) Re-ejecutable: no duplica nada.
  const antes = await conteos(d);
  const e2 = await errorDe(d, APLICAR);
  const despues = await conteos(d);
  check("S1 · aplicar-demo.sql es re-ejecutable y no duplica datos", e2 === null && JSON.stringify(antes) === JSON.stringify(despues), e2 ?? "");

  // (7) verificar-demo.sql: todo verificado y sin dejar datos (ni cambiar la bandera).
  const ev = await errorDe(d, VERIFICAR);
  check("S1 · verificar-demo.sql termina con TODO_VERIFICADO · 7/7 (S2 agrega A5)", /TODO_VERIFICADO · 7\/7/.test(ev ?? ""), ev ?? "no lanzó error");
  check("S1 · verificar-demo.sql reporta ESTRUCTURA, A1, A2, A3, A4, A5 y DEMO verificados",
    ["ESTRUCTURA_VERIFICADO", "A1_VERIFICADO", "A2_VERIFICADO", "A3_VERIFICADO", "A4_VERIFICADO", "A5_VERIFICADO", "DEMO_VERIFICADO"].every((k) => (ev ?? "").includes(k)), ev ?? "");
  check("S1 · verificar-demo.sql no deja datos (conteos de public y private idénticos)", JSON.stringify(await conteos(d)) === JSON.stringify(despues));
  // Con el Escudo compartido encendido (demo): A4 lo apaga solo dentro de su bloque y lo deja como estaba.
  await d.exec("update private.feature_flags set enabled = true where name = 'escudo_compartido'");
  const evOn = await errorDe(d, VERIFICAR);
  const banderaTras = (await estadoDemo(d)).bandera;
  check("S1 · verificar-demo.sql pasa con el Escudo compartido encendido y no cambia la bandera",
    /TODO_VERIFICADO · 7\/7/.test(evOn ?? "") && banderaTras === true, `${evOn} · bandera=${banderaTras}`);
  await d.close();

  // (3) Base con una organización real: NO_ES_PROYECTO_DEMO antes de tocar nada.
  const prod = await freshDb();
  await cuentas(prod);
  await prod.exec(`insert into public.organizations (name,type,tier,ciudad,whatsapp) values ('Fundación Real','FUNDACION','VERIFICADO_BASICO','Riohacha','3001234567')`);
  const antesProd = await conteos(prod);
  const eProd = await errorDe(prod, APLICAR);
  check("S1 · aplicar-demo.sql en una base con organizaciones reales se detiene (NO_ES_PROYECTO_DEMO) sin escribir nada",
    /NO_ES_PROYECTO_DEMO/.test(eProd ?? "") && JSON.stringify(await conteos(prod)) === JSON.stringify(antesProd), eProd ?? "no lanzó error");
  await prod.close();

  // (4) Sin las cuentas: FALTAN_CUENTAS y la base queda como estaba (ni siquiera las migraciones).
  const vacia = await stubsDb();
  const eVacia = await errorDe(vacia, APLICAR);
  const sinEsquema = (await vacia.query("select to_regclass('public.organizations') is null v")).rows[0].v;
  check("S1 · Sin las cuentas: FALTAN_CUENTAS y no queda nada aplicado (una sola transacción)",
    /FALTAN_CUENTAS/.test(eVacia ?? "") && sinEsquema === true, `${eVacia} · sin esquema=${sinEsquema}`);
  await vacia.close();

  // (5) Los correos se cambian en un solo lugar, al inicio del archivo.
  const otros = ["adri+curaduria@ejemplo.com", "adri+fundacion@ejemplo.com", "adri+pendiente@ejemplo.com"];
  let propio = APLICAR;
  CUENTAS.forEach((c, i) => (propio = propio.replace(`'${c}'`, `'${otros[i]}'`)));
  const custom = await stubsDb();
  await cuentas(custom, otros);
  const eCustom = await errorDe(custom, propio);
  const rolesCustom = (await estadoDemo(custom)).roles.map((r) => `${r.email}:${r.role}`).sort().join(",");
  check("S1 · Los 3 correos del bloque CUENTAS DE PRUEBA (inicio del archivo) son los que reciben los roles",
    eCustom === null && rolesCustom === "adri+curaduria@ejemplo.com:CURADOR,adri+fundacion@ejemplo.com:ORG_EDITOR,adri+pendiente@ejemplo.com:ORG_EDITOR",
    eCustom ?? rolesCustom);
  await custom.close();

  // (8) Rojo real: una demo SIN la 0005 (cruce de Escudo entre organizaciones) no pasa la verificación.
  //     S2: la 0006 depende de la 0005 (copia su submit_application), así que se simula una demo en la 0004.
  const sin05 = await stubsDb();
  const MIG_SIN_05 = MIGRATION_FILES.filter((f) => f < "0005").map((f) => readFileSync(MIG_DIR + f, "utf8")).join("\n;\n");
  await sin05.exec(MIG_SIN_05);
  await cuentas(sin05);
  await sin05.exec(readFileSync(fileURLToPath(new URL("../snippets/02_demo_datos_ficticios.sql", import.meta.url)), "utf8"));
  const eSin05 = await errorDe(sin05, VERIFICAR);
  check("S1 · verificar-demo.sql en una demo sin la 0005 termina en TODO_FALLO y señala A4",
    /TODO_FALLO/.test(eSin05 ?? "") && /A4_FALLO|A4 ·|feature_flags|escudo_compartido/.test(eSin05 ?? ""), eSin05 ?? "no lanzó error");
  await sin05.close();

  // (9) S2 · Rojo real: una demo SIN la 0006 (hasta la 0005) no pasa la verificación y señala A5.
  const sin06 = await stubsDb();
  await sin06.exec(MIGRATION_FILES.filter((f) => f < "0006").map((f) => readFileSync(MIG_DIR + f, "utf8")).join("\n;\n"));
  await cuentas(sin06);
  await sin06.exec(readFileSync(fileURLToPath(new URL("../snippets/02_demo_datos_ficticios.sql", import.meta.url)), "utf8"));
  const eSin06 = await errorDe(sin06, VERIFICAR);
  check("S2 · verificar-demo.sql en una demo sin la 0006 termina en TODO_FALLO y señala A5",
    /TODO_FALLO/.test(eSin06 ?? "") && /A5_FALLO/.test(eSin06 ?? "") && /A4_VERIFICADO/.test(eSin06 ?? ""), eSin06 ?? "no lanzó error");
  await sin06.close();
} catch (e) {
  results.push("FAIL · S1 · Paquete de demo: excepción no controlada: " + e.message.split("\n")[0]);
}

console.log(results.join("\n"));
const fails = results.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${results.length - fails}/${results.length} verificaciones superadas`);
process.exit(fails ? 1 : 0);
