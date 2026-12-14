/**
 * ============================================================================
 *  ¿CON QUÉ ARRANCA LA APP?  ·  A3 · SEG-04 (cerrar el "fallo abierto")
 * ============================================================================
 *  Antes: si un despliegue perdía las variables de Supabase, la app arrancaba
 *  en Modo Demo con acceso de CURADURÍA y las postulaciones reales quedaban
 *  guardadas solo en el navegador de cada persona, sin llegar a nadie.
 *
 *  Ahora hay tres modos:
 *   - SUPABASE: las dos variables están presentes.
 *   - DEMO: desarrollo local (`npm run dev`), `vite build --mode demo` o
 *     `VITE_MODO_DEMO=1` explícito.
 *   - MANTENIMIENTO: producción sin variables y sin la bandera. Se muestra
 *     "Servicio en mantenimiento" y no se ofrece ninguna herramienta.
 *
 *  Además, `vite build` FALLA sin variables (plugin "aleya-entorno" en
 *  vite.config.ts), así que el modo MANTENIMIENTO es solo una segunda red.
 *  Sin dependencias: lo usan el navegador (main.tsx) y Node (vite.config.ts).
 * ============================================================================
 */

export type ModoArranque = "SUPABASE" | "DEMO" | "MANTENIMIENTO";

export interface EntornoApp {
  PROD?: boolean;
  MODE?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_MODO_DEMO?: string;
  /** A4: "1" = despliegue con datos ficticios (aleya-demo en Amplify). */
  VITE_DATOS_FICTICIOS?: string;
  /** A4: "1" = Escudo compartido entre organizaciones (solo en la demo; en revisión legal). */
  VITE_ESCUDO_COMPARTIDO?: string;
}

const lleno = (v: string | undefined): boolean => typeof v === "string" && v.trim() !== "";

/** true solo si están las DOS variables de Supabase. */
export function tieneSupabase(env: Pick<EntornoApp, "VITE_SUPABASE_URL" | "VITE_SUPABASE_ANON_KEY">): boolean {
  return lleno(env.VITE_SUPABASE_URL) && lleno(env.VITE_SUPABASE_ANON_KEY);
}

/** true si alguien pidió el Modo Demo a propósito. */
export function demoExplicito(env: Pick<EntornoApp, "MODE" | "VITE_MODO_DEMO">): boolean {
  return env.VITE_MODO_DEMO?.trim() === "1" || env.MODE === "demo";
}

/** Decide el modo de arranque en el navegador. */
export function resolverArranque(env: EntornoApp): ModoArranque {
  if (tieneSupabase(env)) return "SUPABASE";
  if (!env.PROD) return "DEMO";
  if (demoExplicito(env)) return "DEMO";
  return "MANTENIMIENTO";
}

/** Modo de esta compilación (lee import.meta.env). */
export function modoActual(): ModoArranque {
  return resolverArranque({
    PROD: import.meta.env.PROD,
    MODE: import.meta.env.MODE,
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
    VITE_MODO_DEMO: import.meta.env.VITE_MODO_DEMO,
  });
}

/** Variables de esta compilación que usan las funciones de A4 (lee import.meta.env). */
export function entornoActual(): EntornoApp {
  return {
    PROD: import.meta.env.PROD,
    MODE: import.meta.env.MODE,
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
    VITE_MODO_DEMO: import.meta.env.VITE_MODO_DEMO,
    VITE_DATOS_FICTICIOS: import.meta.env.VITE_DATOS_FICTICIOS,
    VITE_ESCUDO_COMPARTIDO: import.meta.env.VITE_ESCUDO_COMPARTIDO,
  };
}

/**
 * Guardia de `vite build`: devuelve el mensaje de error (en español) o null.
 * `mode` es el de Vite: "production" por defecto, "demo" con `--mode demo`.
 */
export function errorDeBuild(env: Record<string, string | undefined>, mode: string): string | null {
  const bandera = env.VITE_MODO_DEMO?.trim();
  if (lleno(bandera) && bandera !== "1") {
    return `VITE_MODO_DEMO vale "${bandera}". Solo acepta 1 (o no la definas).`;
  }
  const demo = bandera === "1" || mode === "demo";
  const supabase = tieneSupabase(env);
  if (demo && supabase) {
    return (
      "Configuración ambigua: pediste Modo Demo (VITE_MODO_DEMO=1 o --mode demo) y además hay variables de Supabase. " +
      "Elige una: quita VITE_MODO_DEMO para usar Supabase, o quita VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para la demo local."
    );
  }
  if (demo || supabase) return null;
  const faltan = ["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"].filter((k) => !lleno(env[k]));
  return (
    `Build de producción sin ${faltan.join(" ni ")}. ` +
    "Sin ellas la app quedaría en Modo Demo con acceso de curaduría y las postulaciones no llegarían a nadie (SEG-04). " +
    "Configúralas en la consola del hosting (Amplify → Hosting → Environment variables) o en .env.local. " +
    "Si de verdad quieres una demo sin base de datos: VITE_MODO_DEMO=1 o `npm run build:demo`."
  );
}

// ============================================================================
//  A4 · CUMPLIMIENTO (CUM-01 y CUM-02)
//  - "Demo" = Modo Demo (local, --mode demo, VITE_MODO_DEMO=1) o un despliegue
//    con datos ficticios (VITE_DATOS_FICTICIOS=1, el de aleya-demo en Amplify).
//  - El build estricto de producción falla si los datos del responsable siguen
//    en [PENDIENTE] o si alguien enciende VITE_ESCUDO_COMPARTIDO.
// ============================================================================

/** true si este despliegue es una demo (sin datos reales de personas). */
export function esDespliegueDemo(env: EntornoApp): boolean {
  return env.VITE_DATOS_FICTICIOS?.trim() === "1" || resolverArranque(env) === "DEMO";
}

/**
 * true solo si VITE_ESCUDO_COMPARTIDO=1 Y es una demo. Es solo la interfaz: quien
 * decide de verdad si hay cruce es el servidor (private.escudo_compartido(), 0005).
 */
export function escudoCompartidoActivo(env: EntornoApp): boolean {
  return env.VITE_ESCUDO_COMPARTIDO?.trim() === "1" && esDespliegueDemo(env);
}

/**
 * Guardia A4 de `vite build`. `pendientes` = camposPendientes() de src/config/responsable.ts
 * (se pasa como argumento para que este archivo siga sin dependencias).
 */
export function errorDeCumplimiento(env: Record<string, string | undefined>, mode: string, pendientes: readonly string[]): string | null {
  for (const k of ["VITE_DATOS_FICTICIOS", "VITE_ESCUDO_COMPARTIDO"] as const) {
    const v = env[k]?.trim();
    if (lleno(v) && v !== "1") return `${k} vale "${v}". Solo acepta 1 (o no la definas).`;
  }
  const demo = env.VITE_DATOS_FICTICIOS?.trim() === "1" || demoExplicito({ MODE: mode, VITE_MODO_DEMO: env.VITE_MODO_DEMO });
  if (demo) return null;
  if (pendientes.length > 0) {
    return (
      `Build de producción con datos del responsable del tratamiento pendientes: ${pendientes.join(", ")}. ` +
      "La política de /privacidad no puede publicarse sin responsable identificado (Ley 1581, CUM-01). " +
      "Completa los [PENDIENTE] de src/config/responsable.ts. " +
      "Si es la demo con datos ficticios (aleya-demo), define VITE_DATOS_FICTICIOS=1 en el hosting."
    );
  }
  if (env.VITE_ESCUDO_COMPARTIDO?.trim() === "1") {
    return (
      "VITE_ESCUDO_COMPARTIDO=1 en un build de producción. El Escudo compartido entre organizaciones es una " +
      "función en revisión legal (CUM-02) y solo puede encenderse en la demo con datos ficticios. Quita la variable."
    );
  }
  return null;
}

// ============================================================================
//  S4 · D1 · BANDERAS DE LA INTERFAZ V2 (Aleya 2.0) · D-032 y D-035
//  - VITE_UI_V2=1: compila la interfaz V2. Apagada (por defecto) = V1 exacta:
//    la V2 ni siquiera entra al paquete (bifurcación estática en App.tsx).
//  - VITE_UI_V2_PREVIEW=1: muestra, marcadas como demostración, piezas del
//    diseño que aún no tienen backend (HANDOFF §10). Solo vale con VITE_UI_V2=1.
//  Este es el ÚNICO módulo que interpreta estas variables. vite.config.ts las
//  convierte en las constantes de compilación __ALEYA_UI_V2__ y
//  __ALEYA_UI_V2_PREVIEW__ (plugin "aleya-ui-v2"), que Rollup pliega a true/false.
// ============================================================================

export interface BanderasUiV2 {
  uiV2: boolean;
  preview: boolean;
}

/** Lee VITE_UI_V2 y VITE_UI_V2_PREVIEW. Solo "1" enciende; PREVIEW exige la V2. */
export function banderasUiV2(env: Record<string, string | undefined>): BanderasUiV2 {
  const uiV2 = env.VITE_UI_V2?.trim() === "1";
  return { uiV2, preview: uiV2 && env.VITE_UI_V2_PREVIEW?.trim() === "1" };
}

/** Guardia de build: las banderas solo aceptan "1" o "0" (o no definirlas). */
export function errorDeBanderasUiV2(env: Record<string, string | undefined>): string | null {
  for (const k of ["VITE_UI_V2", "VITE_UI_V2_PREVIEW"] as const) {
    const v = env[k]?.trim();
    if (lleno(v) && v !== "1" && v !== "0") return `${k} vale "${v}". Solo acepta 1 (encendida) o 0 (apagada).`;
  }
  return null;
}

/** true si esta compilación lleva la interfaz V2 (constante de compilación). */
export const UI_V2: boolean = typeof __ALEYA_UI_V2__ !== "undefined" && __ALEYA_UI_V2__;
/** true si esta compilación muestra las piezas de vista previa (constante de compilación). */
export const UI_V2_PREVIEW: boolean = typeof __ALEYA_UI_V2_PREVIEW__ !== "undefined" && __ALEYA_UI_V2_PREVIEW__;
