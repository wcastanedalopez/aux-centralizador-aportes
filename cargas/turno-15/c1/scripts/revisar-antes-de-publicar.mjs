// =============================================================================
//  REVISIÓN ANTES DE PUBLICAR (PREP-AWS) · npm run revisar:publicacion
//  Recorre TODO el historial (git log -p --all) y busca claves, URLs de base de datos,
//  correos y cédulas. NO imprime ningún valor: solo tipo · archivo · nº de líneas · commits.
//  Sale con código 1 si hay hallazgos de tipo CORREO POSIBLEMENTE REAL, JWT real, URL
//  de base de datos con clave, SUPABASE_DEMO_DB_URL con valor o .env versionado.
//  Los demás tipos son informativos (menciones del nombre, marcadores de ejemplo): revísalos.
// =============================================================================
import { spawn, execSync } from 'node:child_process';
import readline from 'node:readline';

const REPO = process.argv[2] ?? process.cwd();
const PLACEHOLDER_EMAIL = /(tucorreo|tu\.?correo|ejemplo|example|usuario|correo@|nombre|test|demo|noreply|fulano|persona|tu@|email@|user@|admin@|\byo@)/i;

const reglas = [
  ['service_role', new RegExp('service' + '_role', 'i')],
  ['jwt (prefijo de cabecera)', new RegExp('eyJhb' + 'GciOi')],
  ['url de base de datos', new RegExp('postgres(ql)?:' + '//', 'i')],
  ['SUPABASE_DEMO_DB_URL con valor', new RegExp('SUPABASE_DEMO_DB' + '_URL\\s*[=:]\\s*["\']?(?!\\$|["\']?\\s*$|<|\\.\\.\\.|\\{|%)\\S{8,}')],
  ['URL de Supabase con referencia de proyecto', /https:\/\/[a-z0-9]{20}\.supabase\.co/],
  ['asignación de contraseña', /password\s*=/i],
  ['cédula/cc con 8-10 dígitos', /(c[eé]dula|\bcc\b|\bc\.c\.)\D{0,25}\b\d{8,10}\b|\b\d{8,10}\b\D{0,12}(c[eé]dula|\bcc\b)/i],
];
const emailRe = /[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook)\.com/gi;

// hallazgos: clave "tipo|archivo" -> {commits:Set, n}
const hall = new Map();
function reg(tipo, archivo, commit) {
  const k = `${tipo}|${archivo}`;
  let h = hall.get(k);
  if (!h) hall.set(k, (h = { tipo, archivo, commits: new Set(), n: 0 }));
  h.commits.add(commit);
  h.n++;
}

function escanearLinea(linea, archivo, commit) {
  for (const [tipo, re] of reglas) {
    if (!re.test(linea)) continue;
    // Una base de datos DESECHABLE (localhost, 127.0.0.1) o con marcadores <así> no es un hallazgo grave.
    const local = tipo === 'url de base de datos' && /localhost|127\.0\.0\.1|<[^>]+>|ejemplo|example/i.test(linea);
    reg(local ? 'url de base de datos local o de ejemplo' : tipo, archivo, commit);
  }
  const m = linea.match(emailRe);
  if (m) for (const e of m) {
    const local = e.split('@')[0];
    reg(PLACEHOLDER_EMAIL.test(local) ? 'correo genérico/ficticio (@gmail/@hotmail/@outlook)' : 'CORREO POSIBLEMENTE REAL', archivo, commit);
  }
}

const git = spawn('git', ['-C', REPO, 'log', '-p', '--all', '--no-color', '--format=@@COMMIT %H', '-U0', '--text'], { stdio: ['ignore', 'pipe', 'inherit'] });
const rl = readline.createInterface({ input: git.stdout, crlfDelay: Infinity });
let commit = '', archivo = '', commits = 0, lineas = 0;
for await (const l of rl) {
  if (l.startsWith('@@COMMIT ')) { commit = l.slice(9, 16); commits++; continue; }
  if (l.startsWith('diff --git ')) { archivo = l.split(' b/').pop(); continue; }
  if (l.startsWith('+') && !l.startsWith('+++')) { lineas++; escanearLinea(l, archivo, commit); }
}
console.log(`HISTORIAL: ${commits} commits, ${lineas} líneas añadidas escaneadas.`);

// Archivos .env versionados en cualquier commit.
const nombres = execSync(`git -C "${REPO}" log --all --name-only --format= --diff-filter=AM`, { maxBuffer: 1 << 28 }).toString().split('\n').filter(Boolean);
const envs = [...new Set(nombres.filter((n) => /(^|\/)\.env(\.[^/]*)?$/.test(n) && !/\.(example|sample|template)$/.test(n)))];
console.log(`ARCHIVOS .env* con valores en el historial (.env.example no cuenta): ${envs.length ? envs.join(', ') : 'ninguno'}`);

const salida = [...hall.values()].sort((a, b) => a.tipo.localeCompare(b.tipo) || a.archivo.localeCompare(b.archivo));
console.log(`HALLAZGOS (tipo · archivo · nº de líneas · commits distintos · primer commit):`);
for (const h of salida) console.log(`  [${h.tipo}] ${h.archivo} · ${h.n} · ${h.commits.size} · ${[...h.commits][0]}`);
if (!salida.length) console.log('  (ninguno)');

// Código de salida: solo lo grave detiene.
const GRAVES = ['CORREO POSIBLEMENTE REAL', 'url de base de datos', 'SUPABASE_DEMO_DB_URL con valor', 'URL de Supabase con referencia de proyecto'];
const graves = salida.filter((h) => GRAVES.includes(h.tipo));
if (envs.length || graves.length) {
  console.error(`✘ Hay ${graves.length} tipo(s) graves o archivos .env versionados. Revísalos antes de publicar.`);
  process.exit(1);
}
console.log('Sin hallazgos graves. Los marcados arriba son menciones del nombre, marcadores de ejemplo o correos genéricos: confírmalo mirando el archivo.');
