// =============================================================================
//  npm run demo:paquete  (S1) · Genera supabase/demo/aplicar-demo.sql
//  = guarda [DEMO] + TODAS las migraciones de supabase/migrations (en orden,
//    literales, con su huella) + supabase/snippets/02_demo_datos_ficticios.sql,
//    en UNA sola transacción. No se edita a mano: si cambia una migración o el
//    snippet, vuelve a correr este script (npm run test:sql detecta la deriva).
//  --comprobar: no escribe; sale con 1 si el archivo no está al día.
// =============================================================================
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MIG_DIR = `${ROOT}supabase/migrations/`;
const SNIPPET = `${ROOT}supabase/snippets/02_demo_datos_ficticios.sql`;
export const SALIDA = `${ROOT}supabase/demo/aplicar-demo.sql`;

const lf = (s) => s.replace(/\r\n/g, "\n");
const leer = (p) => lf(readFileSync(p, "utf8"));
// Huella sobre el texto con fin de línea LF: es la misma de `git show <rama>:<archivo> | sha256sum`.
const huella = (s) => createHash("sha256").update(s, "utf8").digest("hex");

export function generarAplicarDemo() {
  const migraciones = readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort();
  const lista = migraciones.join(", ");
  const bloques = migraciones.map((f) => {
    const sql = leer(MIG_DIR + f);
    return `-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN ${f}
-- │ sha256 (LF): ${huella(sql)}
-- └────────────────────────────────────────────────────────────────────────────
${sql}
;
`;
  });

  return `-- =============================================================================
--  ALEYA · PAQUETE DE DEMO · aplicar-demo.sql
--  ⚠️ SOLO en el proyecto de Supabase "aleya-demo" (datos ficticios). Nunca en otro.
--  ARCHIVO GENERADO por scripts/generar-paquete-demo.mjs (npm run demo:paquete).
--  No lo edites en el repositorio: edita las migraciones o el snippet y regenera.
-- =============================================================================
--  Qué hace, en UNA sola transacción (si algo falla, no queda nada a medias):
--    0. Guarda: si la base tiene alguna organización cuyo nombre NO empieza por
--       "[DEMO]", se detiene con NO_ES_PROYECTO_DEMO y no toca nada.
--    1. Aplica las migraciones ${lista}, en orden.
--    2. Carga los datos ficticios (supabase/snippets/02_demo_datos_ficticios.sql):
--       3 organizaciones [DEMO], 9 animales, 3 solicitudes y los roles de las
--       cuentas de prueba. WhatsApp con prefijo 399 (no asignado en Colombia).
--  Es re-ejecutable: correrlo otra vez no duplica nada.
--
--  Antes de ejecutarlo (docs/DEMO-CHECKLIST.md):
--    a) Crea las 3 cuentas en Authentication > Users (curaduría, fundación
--       verificada y fundación pendiente). El adoptante NO tiene cuenta.
--    b) Cambia SOLO los 3 correos del bloque "CUENTAS DE PRUEBA" de abajo.
--
--  Cómo ejecutarlo:
--    · SQL Editor de aleya-demo → pega TODO el archivo → Run.
--    · o con psql:  psql "$SUPABASE_DEMO_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/aplicar-demo.sql
--
--  Resultado esperado (última consulta): organizaciones = 3 · animales_en_catalogo = 8 ·
--  cuentas_con_rol = 3 · solicitudes "Ana Ficticia → FILTRO_AMARILLO · Laura Ficticia →
--  FILTRO_VERDE · Pedro Ficticio → FILTRO_ROJO" · escudo_compartido = false.
--  (Pedro tiene banderas de bienestar: su solicitud es de APADRINAMIENTO, DOM-02.)
--  Errores con nombre:
--    NO_ES_PROYECTO_DEMO → estás en el proyecto equivocado: DETENTE.
--    FALTAN_CUENTAS      → crea primero esas cuentas (paso a) y vuelve a ejecutar.
--  Después: supabase/demo/verificar-demo.sql (esperado: TODO_VERIFICADO · 7/7).
-- =============================================================================

begin;

-- ===================== CUENTAS DE PRUEBA (cámbialas) =========================
-- Usa correos que puedas leer: los códigos de acceso llegan ahí. Por ejemplo, alias
-- de tu Gmail: tucorreo+curaduria@gmail.com, tucorreo+fundacion@gmail.com, …
set local aleya_demo.correo_curaduria              = 'curaduria.demo@ejemplo.com';
set local aleya_demo.correo_fundacion_verificada   = 'fundacion.verificada.demo@ejemplo.com';
set local aleya_demo.correo_fundacion_pendiente    = 'fundacion.pendiente.demo@ejemplo.com';
-- =============================================================================

-- 0) Guarda: solo un proyecto vacío o 100 % [DEMO].
do $guarda$
declare
  v_reales boolean := false;
begin
  if to_regclass('public.organizations') is not null then
    execute 'select exists (select 1 from public.organizations o where o.name not like ''[DEMO]%'')' into v_reales;
  end if;
  if v_reales then
    raise exception 'NO_ES_PROYECTO_DEMO: hay organizaciones reales en esta base. Este paquete es solo para el proyecto aleya-demo.';
  end if;
end
$guarda$;

${bloques.join("\n")}
-- ┌────────────────────────────────────────────────────────────────────────────
-- │ DATOS FICTICIOS · supabase/snippets/02_demo_datos_ficticios.sql
-- └────────────────────────────────────────────────────────────────────────────
${leer(SNIPPET)}
commit;

-- Resumen (ver "Resultado esperado" arriba).
select (select count(*) from public.organizations)                                   as organizaciones,
       jsonb_array_length(public.get_catalog())                                     as animales_en_catalogo,
       (select count(*) from public.members)                                         as cuentas_con_rol,
       (select string_agg(applicant_name || ' → ' || status, ' · ' order by applicant_name)
          from public.applications where consent_version = 'demo-ficticio')          as solicitudes,
       (select enabled from private.feature_flags where name = 'escudo_compartido')  as escudo_compartido;
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const nuevo = generarAplicarDemo();
  if (process.argv.includes("--comprobar")) {
    let actual = "";
    try {
      actual = lf(readFileSync(SALIDA, "utf8"));
    } catch {
      /* no existe */
    }
    if (actual !== nuevo) {
      console.error("[demo:paquete] supabase/demo/aplicar-demo.sql NO está al día: ejecuta npm run demo:paquete");
      process.exit(1);
    }
    console.log("[demo:paquete] aplicar-demo.sql al día.");
  } else {
    mkdirSync(fileURLToPath(new URL("../supabase/demo/", import.meta.url)), { recursive: true });
    writeFileSync(SALIDA, nuevo, "utf8");
    console.log(`[demo:paquete] Escrito supabase/demo/aplicar-demo.sql (${nuevo.length} caracteres).`);
  }
}
