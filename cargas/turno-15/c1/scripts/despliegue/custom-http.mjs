// Lectura mínima de customHttp.yml (AWS Amplify Hosting) sin dependencias.
// Solo entiende el formato documentado por Amplify, que es el que usamos:
//
//   customHeaders:
//     - pattern: '/assets/*'
//       headers:
//         - key: 'Cache-Control'
//           value: 'public, max-age=31536000, immutable'
//
// Lo usan tests/despliegue/amplify.test.ts (antes de desplegar) y
// scripts/verificar-despliegue.mjs (después de desplegar), para que ambos
// comparen contra la MISMA fuente.

function unquote(raw) {
  const s = raw.trim();
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replaceAll("''", "'");
  if (s.startsWith('"') && s.endsWith('"')) return JSON.parse(s);
  return s;
}

/** @returns {Array<{pattern: string, headers: Array<{key: string, value: string}>}>} */
export function parseCustomHttp(text) {
  const rules = [];
  let rule = null;
  let header = null;
  for (const line of text.split(/\r?\n/)) {
    const clean = line.replace(/\s+#.*$/, "");
    if (!clean.trim() || clean.trim().startsWith("#")) continue;
    let m;
    if ((m = clean.match(/^\s*-\s*pattern:\s*(.+)$/))) {
      rule = { pattern: unquote(m[1]), headers: [] };
      rules.push(rule);
      header = null;
    } else if ((m = clean.match(/^\s*-\s*key:\s*(.+)$/))) {
      if (!rule) throw new Error(`customHttp.yml: "key" fuera de un pattern: ${line}`);
      header = { key: unquote(m[1]), value: "" };
      rule.headers.push(header);
    } else if ((m = clean.match(/^\s*value:\s*(.+)$/))) {
      if (!header) throw new Error(`customHttp.yml: "value" sin "key": ${line}`);
      header.value = unquote(m[1]);
    } else if (!/^\s*(customHeaders|headers):\s*$/.test(clean)) {
      throw new Error(`customHttp.yml: línea no reconocida: ${line}`);
    }
  }
  return rules;
}

/**
 * Glob → coincidencia de ruta. `**` = cualquier cosa (incluye "/"), `*` = un
 * segmento sin "/". Sin comodines = ruta exacta. Es la lectura conservadora de
 * los ejemplos de Amplify ('**', '/img/*', '*.json'); la comprobación real es
 * scripts/verificar-despliegue.mjs contra el dominio.
 */
export function matchesPattern(pattern, path) {
  const norm = (s) => s.replace(/^\/+/, "");
  const p = norm(pattern);
  const target = norm(path.split("?")[0]);
  if (p === "**" || p === "**/*") return true;
  const re = new RegExp(
    "^" +
      p
        .split("**")
        .map((part) => part.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*"))
        .join(".*") +
      "$",
  );
  return re.test(target);
}

/** Cabeceras que Amplify aplicaría a `path`: { clave-en-minúsculas: [{pattern, value}] } */
export function headersFor(rules, path) {
  const out = {};
  for (const r of rules) {
    if (!matchesPattern(r.pattern, path)) continue;
    for (const h of r.headers) (out[h.key.toLowerCase()] ??= []).push({ pattern: r.pattern, value: h.value });
  }
  return out;
}
