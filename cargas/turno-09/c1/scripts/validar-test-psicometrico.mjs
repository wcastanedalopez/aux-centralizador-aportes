/**
 * VALIDADOR DEL TEST PSICOMÉTRICO (para la Psicóloga).
 * Revisa src/data/psychometric-test.json y explica en español cualquier error
 * ANTES de que llegue a producción.
 * Uso: npm run validar:test
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = fileURLToPath(new URL("../src/data/psychometric-test.json", import.meta.url));
const errors = [];
let data;
try {
  data = JSON.parse(readFileSync(path, "utf8"));
} catch (e) {
  console.error(`\n🚫 psychometric-test.json no es un JSON válido: ${e.message}`);
  console.error("   Pista: revisa comas al final de una lista, comillas sin cerrar o llaves { } desbalanceadas.\n");
  process.exit(1);
}

const DIMS = ["E", "S", "T", "F", "C"];
const CITIES = ["Riohacha", "Armenia"];
const SEVERITIES = ["BLOQUEO", "REDIRECCION", "ALERTA"];

if (typeof data.version !== "string") errors.push('Falta "version" (texto).');

const w = data.matching?.weights ?? {};
const sum = DIMS.reduce((a, d) => a + (typeof w[d] === "number" ? w[d] : NaN), 0);
if (!Number.isFinite(sum) || Math.abs(sum - 1) > 1e-6) errors.push(`Los pesos matching.weights deben sumar 1 (hoy suman ${sum}).`);
const th = data.matching?.thresholds ?? {};
if (!(th.green > th.yellow && th.yellow > 0 && th.green <= 100)) errors.push("matching.thresholds: green debe ser mayor que yellow y ambos entre 1 y 100.");
for (const d of DIMS) {
  const p = data.matching?.penaltyPerPoint?.[d];
  if (typeof p !== "number" || p < 0 || p > 100) errors.push(`matching.penaltyPerPoint.${d} debe ser un número entre 0 y 100.`);
}

const flags = data.flags ?? {};
for (const [name, def] of Object.entries(flags)) {
  if (!SEVERITIES.includes(def.severity)) errors.push(`Bandera ${name}: severity debe ser ${SEVERITIES.join(" | ")}.`);
  if (!def.adopterMessage || !def.foundationMessage) errors.push(`Bandera ${name}: faltan adopterMessage o foundationMessage.`);
}

const qs = Array.isArray(data.questions) ? data.questions : [];
if (qs.length !== 7) errors.push(`El test debe tener exactamente 7 preguntas (hoy tiene ${qs.length}).`);
const seenQ = new Set();
const seenO = new Set();
const measured = new Set();
qs.forEach((q, qi) => {
  const where = `Pregunta ${qi + 1} (${q.id ?? "sin id"})`;
  if (!q.id || seenQ.has(q.id)) errors.push(`${where}: id vacío o repetido.`);
  seenQ.add(q.id);
  if (!q.title || !q.scenario) errors.push(`${where}: falta title o scenario.`);
  if (q.scenario?.includes("{contexto}")) {
    for (const c of CITIES) if (!q.cityContext?.[c]) errors.push(`${where}: usa {contexto} pero falta cityContext.${c}.`);
  }
  for (const c of Object.keys(q.cityContext ?? {})) if (!CITIES.includes(c)) errors.push(`${where}: cityContext solo admite Riohacha o Armenia (encontré "${c}").`);
  if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`${where}: debe tener exactamente 4 opciones.`);
  (q.options ?? []).forEach((o, oi) => {
    const ow = `${where}, opción ${oi + 1} (${o.id ?? "sin id"})`;
    if (!o.id || seenO.has(o.id)) errors.push(`${ow}: id vacío o repetido.`);
    seenO.add(o.id);
    if (!o.text || o.text.length < 15) errors.push(`${ow}: el texto es muy corto.`);
    if (!o.tag) errors.push(`${ow}: falta tag.`);
    for (const [d, v] of Object.entries(o.impact ?? {})) {
      if (!DIMS.includes(d)) errors.push(`${ow}: dimensión "${d}" no existe (usa E, S, T, F o C).`);
      else if (!Number.isInteger(v) || v < 1 || v > 5) errors.push(`${ow}: ${d} debe ser un entero de 1 a 5 (encontré ${v}).`);
      else measured.add(d);
    }
    for (const f of o.flags ?? []) if (!flags[f]) errors.push(`${ow}: la bandera "${f}" no está definida en "flags".`);
    if (o.housing && (typeof o.housing.isRented !== "boolean" || typeof o.housing.hasLandlordPermission !== "boolean")) {
      errors.push(`${ow}: housing necesita isRented y hasLandlordPermission (true/false).`);
    }
  });
});
for (const d of DIMS) if (!measured.has(d)) errors.push(`Ninguna opción mide la dimensión ${d}.`);

if (errors.length) {
  console.error("\n🚫 El test psicométrico tiene errores:\n");
  errors.forEach((e) => console.error("   • " + e));
  console.error("");
  process.exit(1);
}
console.log(`✔ Test psicométrico v${data.version}: ${qs.length} preguntas, ${seenO.size} opciones, pesos y banderas válidos.`);
