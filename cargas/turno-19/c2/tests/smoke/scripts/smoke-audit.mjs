// =============================================================================
//  npm run smoke:audit  (A3) · Prueba de humo del BUILD, sin tocar dist/.
//   1. El build ESTRICTO sin variables DEBE FALLAR (SEG-04).
//   2. Build de auditoría --mode demo en tests/smoke/.dist-audit + estampado del SW.
//   3. vite preview en :4173 y Playwright: specs 01, 02, 03, 04, 06 y 09
//      (rutas y accesibilidad, adoptante, curaduría, PWA/offline, offline real,
//      galería V2). La 09 usa además un `vite` de desarrollo en :5181 (S4 · D1).
//   4. Cierra el servidor y devuelve el código de salida de Playwright.
//  S5 · D2: además, TRES builds de auditoría con VITE_UI_V2=1 (la zona pública V2, spec 10),
//  sin tocar el de la bandera apagada: .dist-audit-v2 (demo, :4181), .dist-audit-v2-anon
//  (Supabase FALSO 127.0.0.1:54399 que la spec intercepta; visitante anónimo, :4182) y
//  .dist-audit-v2-previa (igual + VITE_UI_V2_PREVIEW=1, :4183).
//  S6 · D3: spec 11 (flujo de adopción V2) y un cuarto build, .dist-audit-v1-anon (bandera APAGADA + Supabase
//  falso, :4184), para la verificación extra de paridad del payload (V1 ↔ V2).
//  S7 · D4: spec 12 (zona del equipo V2: demo, Playwright por rol con el Supabase falso y paridad V1 ↔ V2) sobre los mismos builds.
//  Requisitos: Chrome instalado y `npm ci` dentro de tests/smoke (Playwright).
//  La evidencia va a docs/auditoria/evidencias/$EVID_SUBDIR (por defecto "smoke").
// =============================================================================
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SMOKE = fileURLToPath(new URL("../", import.meta.url));
const VITE = "node_modules/vite/bin/vite.js";
const CONFIG = "tests/smoke/vite.audit.config.ts";
const PORT = 4173;
const isWin = process.platform === "win32";

// Entorno limpio: nunca hereda variables reales de Supabase.
const cleanEnv = { ...process.env };
for (const k of Object.keys(cleanEnv)) if (k.startsWith("VITE_")) delete cleanEnv[k];

function run(label, cmd, args, opts = {}) {
  console.log(`\n[smoke:audit] ${label}`);
  return spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit", env: cleanEnv, shell: false, ...opts }).status ?? 1;
}

// 1) SEG-04: el build de producción sin variables debe fallar.
const sinVars = "tests/smoke/.dist-audit-sinvars";
const st1 = run("1/4 · El build estricto SIN variables debe FALLAR (SEG-04)", process.execPath, [VITE, "build", "--config", CONFIG, "--logLevel", "error"], {
  env: { ...cleanEnv, AUDIT_OUTDIR: ".dist-audit-sinvars" },
});
if (st1 === 0 || existsSync(fileURLToPath(new URL(`../.dist-audit-sinvars/index.html`, import.meta.url)))) {
  console.error("[smoke:audit] FALLA: el build sin variables compiló. La guardia aleya-entorno no está activa.");
  rmSync(fileURLToPath(new URL("../.dist-audit-sinvars", import.meta.url)), { recursive: true, force: true });
  process.exit(1);
}
console.log(`[smoke:audit] OK: el build sin variables falló como debe (${sinVars} no se creó).`);

// 2) Build de auditoría en Modo Demo explícito + estampado del SW (D-053: fuerza VITE_UI_V2="0" para aislar de .env.local).
const envV1 = { ...cleanEnv, VITE_UI_V2: "0" };
if (run("2/4 · Build de auditoría --mode demo", process.execPath, [VITE, "build", "--config", CONFIG, "--mode", "demo"], { env: envV1 }) !== 0) process.exit(1);
if (run("2/4 · Estampado del Service Worker", process.execPath, ["tests/smoke/scripts/estampar-sw.mjs"], { env: envV1 }) !== 0) process.exit(1);

// 2b) S5 · D2: builds de auditoría con la V2 encendida (spec 10).
const SUPABASE_FALSO = { VITE_SUPABASE_URL: "http://127.0.0.1:54399", VITE_SUPABASE_ANON_KEY: "clave-ficticia-solo-auditoria", VITE_DATOS_FICTICIOS: "1" };
const V2_BUILDS = [
  { dir: ".dist-audit-v2", port: 4181, args: ["--mode", "demo"], env: { VITE_UI_V2: "1" }, variable: "V2_URL" },
  { dir: ".dist-audit-v2-anon", port: 4182, args: [], env: { VITE_UI_V2: "1", ...SUPABASE_FALSO }, variable: "V2_ANON_URL" },
  { dir: ".dist-audit-v2-previa", port: 4183, args: [], env: { VITE_UI_V2: "1", VITE_UI_V2_PREVIEW: "1", ...SUPABASE_FALSO }, variable: "V2_PREVIA_URL" },
  // S6 · D3: la V1 (bandera APAGADA) con el mismo Supabase falso, para comparar el payload de submit_application (spec 11).
  { dir: ".dist-audit-v1-anon", port: 4184, args: [], env: { VITE_UI_V2: "0", ...SUPABASE_FALSO }, variable: "V1_ANON_URL" },
];
for (const b of V2_BUILDS) {
  const env = { ...cleanEnv, ...b.env, AUDIT_OUTDIR: b.dir };
  if (run(`2/4 · Build de auditoría V2 · ${b.dir}`, process.execPath, [VITE, "build", "--config", CONFIG, ...b.args, "--logLevel", "warn"], { env }) !== 0) process.exit(1);
  if (run(`2/4 · Estampado del Service Worker · ${b.dir}`, process.execPath, ["tests/smoke/scripts/estampar-sw.mjs"], { env }) !== 0) process.exit(1);
}

// 3) vite preview + Playwright
console.log(`\n[smoke:audit] 3/4 · vite preview en :${PORT}`);
const server = spawn(process.execPath, [VITE, "preview", "--config", CONFIG, "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: cleanEnv });
const stop = () => {
  if (!server.pid) return;
  if (isWin) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill();
};
process.on("exit", stop);
let up = false;
for (let i = 0; i < 60 && !up; i++) {
  try {
    up = (await fetch(`http://localhost:${PORT}/`)).ok;
  } catch {
    await new Promise((r) => setTimeout(r, 250));
  }
}
if (!up) {
  console.error("[smoke:audit] vite preview no arrancó");
  process.exit(1);
}

// S4 · D1: la galería /__v2 solo existe en desarrollo → un `vite` de desarrollo aparte (spec 09).
const PORT_DEV = 5181;
console.log(`\n[smoke:audit] 3/4 · vite (desarrollo) en :${PORT_DEV} para la galería /__v2`);
const dev = spawn(process.execPath, [VITE, "--port", String(PORT_DEV), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: cleanEnv });
const stopDev = () => {
  if (!dev.pid) return;
  if (isWin) spawnSync("taskkill", ["/PID", String(dev.pid), "/T", "/F"], { stdio: "ignore" });
  else dev.kill();
};
process.on("exit", stopDev);
let devUp = false;
for (let i = 0; i < 120 && !devUp; i++) {
  try {
    devUp = (await fetch(`http://localhost:${PORT_DEV}/__v2`)).ok;
  } catch {
    await new Promise((r) => setTimeout(r, 250));
  }
}
if (!devUp) {
  console.error("[smoke:audit] vite (desarrollo) no arrancó");
  process.exit(1);
}

// S5 · D2: un `vite preview` por cada build V2.
const previewsV2 = [];
process.on("exit", () => {
  for (const p of previewsV2) if (p.pid) isWin ? spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" }) : p.kill();
});
const urlsV2 = {};
for (const b of V2_BUILDS) {
  console.log(`\n[smoke:audit] 3/4 · vite preview de ${b.dir} en :${b.port}`);
  previewsV2.push(spawn(process.execPath, [VITE, "preview", "--config", CONFIG, "--port", String(b.port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...cleanEnv, AUDIT_OUTDIR: b.dir } }));
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    try {
      ok = (await fetch(`http://localhost:${b.port}/`)).ok;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  if (!ok) {
    console.error(`[smoke:audit] vite preview de ${b.dir} no arrancó`);
    process.exit(1);
  }
  urlsV2[b.variable] = `http://localhost:${b.port}`;
}

const specs = ["specs/01-rutas-a11y.spec.ts", "specs/02-adoptante.spec.ts", "specs/03-curaduria.spec.ts", "specs/04-pwa-offline.spec.ts", "specs/06-offline-real.spec.ts", "specs/09-galeria-v2.spec.ts", "specs/10-publica-v2.spec.ts", "specs/11-adopcion-v2.spec.ts", "specs/12-equipo-v2.spec.ts"];
const extra = process.argv.slice(2);
const st = run("4/4 · Playwright (01, 02, 03, 04, 06, 09, 10, 11, 12)", isWin ? "npx.cmd" : "npx", ["playwright", "test", ...specs, ...extra], {
  cwd: SMOKE,
  shell: isWin,
  env: { ...cleanEnv, BASE_URL: `http://localhost:${PORT}`, GALERIA_URL: `http://localhost:${PORT_DEV}`, EVID_SUBDIR: process.env.EVID_SUBDIR ?? "smoke", ...urlsV2 },
});
stop();
stopDev();
for (const p of previewsV2) if (p.pid) isWin ? spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" }) : p.kill();
process.exit(st);
