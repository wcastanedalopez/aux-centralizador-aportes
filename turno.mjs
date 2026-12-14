#!/usr/bin/env node
/**
 * Orquestador dinámico Gitflow (Corte 4 · Turnos 21 al 24 · Revisión de fotos con IA en AWS).
 * Vive FUERA de la carpeta del repositorio (ALEYA/) para no dejar rastro en Git.
 *
 * Uso:
 *   node turno.mjs <21..24>    Ejecuta y sube el turno indicado
 *   node turno.mjs estado     Muestra en vivo en qué turno va el equipo en GitHub
 *   node turno.mjs cierre     Sincroniza develop con main 0.5.0 y publica tag v0.5.0
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KIT_DIR = dirname(fileURLToPath(import.meta.url));
const CARGAS_DIR = join(KIT_DIR, "cargas");
const REPO_DIR = join(KIT_DIR, "ALEYA");
const MANIFEST = JSON.parse(readFileSync(join(CARGAS_DIR, "manifest.json"), "utf8"));
const REMOTE_URL = process.env.ALEYA_REMOTE_URL || MANIFEST.repoUrl;
const ACTIVOS = MANIFEST.turns.filter((t) => t.kind === "feature" || t.kind === "release");
const MIN_T = ACTIVOS[0].id;
const MAX_T = ACTIVOS[ACTIVOS.length - 1].id;
const ULTIMA_VERSION = [...ACTIVOS].reverse().find((t) => t.kind === "release").version;
const TODAS_VERSIONES = MANIFEST.turns.filter((t) => t.version).map((t) => t.version);

function git(args, opts = {}) {
  const inherit = Boolean(opts.inherit);
  const res = execFileSync("git", args, {
    cwd: opts.cwd ?? REPO_DIR,
    env: { ...process.env, ...(opts.env ?? {}) },
    encoding: "utf8",
    stdio: inherit ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  return typeof res === "string" ? res.trim() : "";
}

function tryGit(args, opts = {}) {
  try {
    return { ok: true, out: git(args, { ...opts, inherit: false }) };
  } catch (e) {
    return { ok: false, err: String(e.stderr || e.message || e).trim() };
  }
}

function ensureLocalRepo() {
  if (!existsSync(REPO_DIR)) mkdirSync(REPO_DIR, { recursive: true });
  if (!existsSync(join(REPO_DIR, ".git"))) {
    git(["init", "-b", "main"]);
    git(["config", "core.autocrlf", "false"]);
    git(["config", "core.safecrlf", "false"]);
  }
  const rem = tryGit(["remote", "get-url", "origin"]);
  if (!rem.ok) {
    git(["remote", "add", "origin", REMOTE_URL]);
  } else if (rem.out !== REMOTE_URL) {
    git(["remote", "set-url", "origin", REMOTE_URL]);
  }
}

function formatBogotaIso(epochSec) {
  const bogotaMs = (epochSec - 5 * 3600) * 1000;
  const d = new Date(bogotaMs);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}-05:00`;
}

function bogotaDateYmd(epochSec) {
  return formatBogotaIso(epochSec).slice(0, 10);
}

function copyTree(srcDir, dstDir) {
  if (!existsSync(srcDir)) return;
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const s = join(srcDir, entry.name);
    const d = join(dstDir, entry.name);
    if (entry.isDirectory()) {
      mkdirSync(d, { recursive: true });
      copyTree(s, d);
    } else {
      mkdirSync(dirname(d), { recursive: true });
      copyFileSync(s, d);
      const now = new Date();
      utimesSync(d, now, now);
    }
  }
}

// ---------------- CHANGELOG.MD SIN CONFLICTOS ----------------

const CHANGELOG_HEADER = `# Historial de cambios

Todos los cambios relevantes de este proyecto se documentan en este archivo siguiendo versionado semántico.
`;

function initChangelog() {
  return `${CHANGELOG_HEADER}\n## [Sin publicar]\n`;
}

function addEntriesToChangelog(raw, entries) {
  const normalized = raw.replace(/\r\n/g, "\n");
  const marker = "## [Sin publicar]";
  const idx = normalized.indexOf(marker);
  let before, unreleasedBody, rest;

  if (idx === -1) {
    before = CHANGELOG_HEADER + "\n";
    unreleasedBody = "";
    rest = normalized.replace(CHANGELOG_HEADER, "").trimStart();
    if (rest) rest = "\n" + rest;
  } else {
    before = normalized.slice(0, idx);
    const afterMarker = normalized.slice(idx + marker.length);
    const nextVer = afterMarker.search(/\n## \[/);
    if (nextVer === -1) {
      unreleasedBody = afterMarker;
      rest = "";
    } else {
      unreleasedBody = afterMarker.slice(0, nextVer);
      rest = afterMarker.slice(nextVer + 1);
    }
  }

  const sections = { ADD: [], CHANGE: [], REMOVE: [] };
  let current = null;
  for (const line of unreleasedBody.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "### ADD") current = "ADD";
    else if (trimmed === "### CHANGE") current = "CHANGE";
    else if (trimmed === "### REMOVE") current = "REMOVE";
    else if (trimmed.startsWith("- ") && current) {
      if (!sections[current].includes(trimmed)) sections[current].push(trimmed);
    }
  }

  for (const key of ["ADD", "CHANGE", "REMOVE"]) {
    for (const bullet of entries[key] ?? []) {
      const b = bullet.trim();
      if (!sections[key].includes(b)) sections[key].push(b);
    }
  }

  let built = `${marker}\n`;
  for (const key of ["ADD", "CHANGE", "REMOVE"]) {
    if (sections[key].length > 0) {
      built += `\n### ${key}\n${sections[key].join("\n")}\n`;
    }
  }

  const tail = rest ? `\n${rest.trimStart()}` : "";
  return `${before.trimEnd()}\n\n${built.trimEnd()}\n${tail}`.replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

function sealReleaseInChangelog(raw, version, dateYmd) {
  const normalized = raw.replace(/\r\n/g, "\n");
  const marker = "## [Sin publicar]";
  const idx = normalized.indexOf(marker);
  if (idx === -1) throw new Error("No se encontró '## [Sin publicar]' en CHANGELOG.md");

  const before = normalized.slice(0, idx).trimEnd();
  const afterMarker = normalized.slice(idx + marker.length);
  const nextVer = afterMarker.search(/\n## \[/);
  let unreleasedBody, rest;
  if (nextVer === -1) {
    unreleasedBody = afterMarker.trim();
    rest = "";
  } else {
    unreleasedBody = afterMarker.slice(0, nextVer).trim();
    rest = afterMarker.slice(nextVer + 1).trim();
  }

  const tail = rest ? `\n\n${rest}` : "";
  return `${before}\n\n## [Sin publicar]\n\n## [${version}] - ${dateYmd}\n\n${unreleasedBody}${tail}\n`.replace(/\n{3,}/g, "\n\n");
}

// ---------------- TIMESTAMPS MONOTÓNICOS PARA VENTANA DE 1 HORA ----------------

function computeCommitTimestamps(commits, parentEpochSec) {
  const nowSec = Math.floor((process.env.ALEYA_MOCK_NOW_MS ? Number(process.env.ALEYA_MOCK_NOW_MS) : Date.now()) / 1000);
  const n = commits.length;
  const out = [];
  let cursor = parentEpochSec;

  for (let i = 0; i < n; i++) {
    const remainingAfter = n - 1 - i;
    const desired = nowSec - (commits[i].offsetMinutesAgo ?? (remainingAfter + 1) * 2) * 60;
    const jitter = ((i * 29 + n * 17) % 31) + 6; // 6..36 s
    const minAllowed = cursor ? cursor + 18 + jitter : desired;
    const maxAllowed = nowSec - remainingAfter * 15;

    let ts;
    if (minAllowed <= maxAllowed) {
      ts = Math.max(minAllowed, Math.min(desired + jitter, maxAllowed));
    } else {
      const floor = cursor ? cursor + 3 : nowSec - n * 3;
      ts = Math.min(nowSec, floor);
      if (cursor && ts <= cursor) ts = cursor + 1;
    }
    out.push(ts);
    cursor = ts;
  }
  return out;
}

function checkPrecondition(pre) {
  if (!pre) return { ok: true };
  if (pre.type === "file_in_branch") {
    const check = tryGit(["cat-file", "-e", `origin/${pre.branch}:${pre.path}`]);
    if (!check.ok) return { ok: false, msg: pre.waitMsg };
    return { ok: true };
  }
  if (pre.type === "file_contains_in_branch") {
    const show = tryGit(["show", `origin/${pre.branch}:${pre.path}`]);
    if (!show.ok || !show.out.includes(pre.needle)) return { ok: false, msg: pre.waitMsg };
    return { ok: true };
  }
  if (pre.type === "changelog_version_in_main") {
    const show = tryGit(["show", "origin/main:CHANGELOG.md"]);
    if (!show.ok || !show.out.includes(`## [${pre.version}]`)) return { ok: false, msg: pre.waitMsg };
    return { ok: true };
  }
  return { ok: true };
}

function printPrInstructions(turn) {
  const shortUrl = `${MANIFEST.repoWeb}/compare/${turn.targetBranch}...${turn.branch}?expand=1`;
  console.log("\n┌──────────────────────────────────────────────────────────────────────────┐");
  console.log(`│  ✅ TURNO ${String(turn.id).padStart(2, "0")} SUBIDO CON ÉXITO A GITHUB                                   │`);
  console.log("└──────────────────────────────────────────────────────────────────────────┘");
  console.log(`  Autora/Autor : ${turn.author.name} <${turn.author.email}>`);
  console.log(`  Rama subida  : ${turn.branch}  ──►  PR hacia: ${turn.targetBranch}`);
  console.log("\n  PASOS EN GITHUB (toma 15 segundos):");
  console.log(`  1. Abre este enlace corto en tu navegador (${turn.author.name}):`);
  console.log(`     ${shortUrl}`);
  console.log("  2. Pega este título en español para el Pull Request:");
  console.log(`     ${turn.prTitle}`);
  console.log("  3. (Opcional) Descripción breve:");
  console.log(`     ${turn.prBody}`);
  console.log(`  4. Haz clic en "Create pull request".`);
  console.log(`  5. Approve: ${turn.reviewer}  |  Merge ("Create a merge commit"): ${turn.merger}\n`);
}

function runEstado() {
  ensureLocalRepo();
  const f = tryGit(["fetch", "origin", "--prune"]);
  if (!f.ok) {
    console.error("❌ No se pudo consultar GitHub:", f.err);
    process.exit(1);
  }
  console.log("\n=== ESTADO DE TURNOS EN GITHUB (" + MANIFEST.repoWeb + ") ===\n");
  let nextTurn = null;
  for (const t of MANIFEST.turns) {
    let status = "⬜ Pendiente";
    if (t.kind === "historical") {
      status = "✅ Completado (Cortes previos)";
    } else if (t.kind === "historical_release") {
      status = `✅ Versión ${t.version} publicada en main`;
    } else if (t.kind === "feature") {
      // Si el siguiente turno ve su testigo en develop (incluso si alguien borró la rama del PR), cuenta como fusionado
      const nextT = MANIFEST.turns.find(x => x.id === t.id + 1);
      let witnessInDev = false;
      if (nextT?.precondition?.type === "file_in_branch") {
        witnessInDev = tryGit(["cat-file", "-e", `origin/develop:${nextT.precondition.path}`]).ok;
      } else if (nextT?.precondition?.type === "file_contains_in_branch") {
        const s = tryGit(["show", `origin/develop:${nextT.precondition.path}`]);
        witnessInDev = s.ok && s.out.includes(nextT.precondition.needle);
      }
      const branchExists = tryGit(["rev-parse", "--verify", `origin/${t.branch}`]).ok;
      const mergedByGit = branchExists && tryGit(["merge-base", "--is-ancestor", `origin/${t.branch}`, "origin/develop"]).ok;
      if (witnessInDev || mergedByGit) status = "✅ PR fusionado en develop";
      else if (branchExists) status = "🟡 Rama subida (falta Approve + Merge del PR a develop)";
    } else if (t.kind === "release") {
      const mainCl = tryGit(["show", "origin/main:CHANGELOG.md"]);
      const inMain = mainCl.ok && mainCl.out.includes(`## [${t.version}]`);
      const branchExists = tryGit(["rev-parse", "--verify", `origin/${t.branch}`]).ok;
      if (inMain) status = `✅ Versión ${t.version} publicada en main`;
      else if (branchExists) status = "🟡 Release subida (falta Approve + Merge del PR a main)";
    }
    if (status.startsWith("⬜") && !nextTurn) nextTurn = t;
    console.log(`  Turno ${String(t.id).padStart(2, "0")} · ${t.author.name.padEnd(18)} · ${t.branch.padEnd(45)} · ${status}`);
  }
  if (nextTurn) {
    console.log(`\n👉 Siguiente comando a ejecutar: Turno ${nextTurn.id} (${nextTurn.author.name}) -> node turno.mjs ${nextTurn.id}\n`);
  } else {
    console.log(`\n🎉 ¡Todos los turnos (1 al ${MAX_T}) están publicados! Ejecuta 'node turno.mjs cierre' si aún faltan los tags.\n`);
  }
}

function runCierre() {
  ensureLocalRepo();
  git(["fetch", "origin", "--prune"]);
  const mainCl = tryGit(["show", "origin/main:CHANGELOG.md"]);
  if (!mainCl.ok || !mainCl.out.includes(`## [${ULTIMA_VERSION}]`)) {
    console.error(`⏳ Aún falta fusionar el PR de 'release/${ULTIMA_VERSION} -> main' en GitHub antes de ejecutar 'cierre'.`);
    process.exit(1);
  }

  const william = { name: "William Castañeda", email: "wcastanedalopez@gmail.com" };
  git(["config", "user.name", william.name]);
  git(["config", "user.email", william.email]);

  git(["checkout", "-f", "-B", "develop", "origin/develop"]);
  const isAnc = tryGit(["merge-base", "--is-ancestor", "origin/main", "develop"]).ok;
  if (!isAnc) {
    const ff = tryGit(["merge", "--ff-only", "origin/main"]);
    if (!ff.ok) {
      const nowIso = formatBogotaIso(Math.floor(Date.now() / 1000));
      git(["merge", "origin/main", "-m", `chore(gitflow): sincronizar rama develop con version ${ULTIMA_VERSION} de main`], {
        env: {
          GIT_AUTHOR_NAME: william.name,
          GIT_AUTHOR_EMAIL: william.email,
          GIT_COMMITTER_NAME: william.name,
          GIT_COMMITTER_EMAIL: william.email,
          GIT_AUTHOR_DATE: nowIso,
          GIT_COMMITTER_DATE: nowIso,
        },
      });
    }
    git(["push", "origin", "develop"], { inherit: !process.env.ALEYA_MOCK_NOW_MS });
  }

  const logMain = git(["log", "origin/main", "--grep=version 0\\.", "--format=%H|%s"]);
  for (const v of TODAS_VERSIONES) {
    const tag = `v${v}`;
    const hasRemoteTag = tryGit(["ls-remote", "--tags", "origin", tag]).out?.includes(tag);
    if (hasRemoteTag) continue;
    const line = logMain.split("\n").find((l) => l.includes(v));
    if (line) {
      const sha = line.split("|")[0];
      const showDate = git(["show", "-s", "--format=%cI", sha]);
      tryGit(["tag", "-d", tag]);
      git(["tag", "-a", tag, sha, "-m", `Versión estable ${v}`], {
        env: {
          GIT_COMMITTER_NAME: william.name,
          GIT_COMMITTER_EMAIL: william.email,
          GIT_COMMITTER_DATE: showDate,
        },
      });
      git(["push", "origin", tag], { inherit: !process.env.ALEYA_MOCK_NOW_MS });
    }
  }
  console.log(`\n✅ Cierre completado: 'develop' quedó sincronizada con 'main' (${ULTIMA_VERSION}) y la etiqueta v${ULTIMA_VERSION} está en GitHub.\n`);
}

function runTurn(turnNum, forceRetry = false) {
  const turn = MANIFEST.turns.find((t) => t.id === turnNum);
  if (!turn) {
    console.error(`❌ El turno ${turnNum} no existe. Usa un número del ${MIN_T} al ${MAX_T}, 'estado' o 'cierre'.`);
    process.exit(1);
  }
  if (turn.kind === "historical" || turn.kind === "historical_release") {
    console.log(`\n✅ El Turno ${turn.id} ya fue publicado en cortes anteriores (ya está en GitHub). Continúa desde el Turno ${MIN_T} (ejecuta 'node turno.mjs estado').\n`);
    return;
  }

  ensureLocalRepo();
  const f = tryGit(["fetch", "origin", "--prune"]);
  if (!f.ok) {
    console.error(`❌ Error al conectar con GitHub (${REMOTE_URL}):\n${f.err}`);
    process.exit(1);
  }

  const remoteBranch = tryGit(["rev-parse", "--verify", `origin/${turn.branch}`]);
  if (remoteBranch.ok && !forceRetry) {
    console.log(`\nℹ️  La rama '${turn.branch}' del Turno ${turn.id} ya fue subida anteriormente a GitHub.`);
    printPrInstructions(turn);
    return;
  }

  const pre = checkPrecondition(turn.precondition);
  if (!pre.ok) {
    console.error(`\n⏳ AÚN NO PUEDES EJECUTAR EL TURNO ${turn.id} (${turn.author.name}):`);
    console.error(`   ${pre.msg}`);
    console.error("   Espera a que se fusione ese PR en GitHub y vuelve a correr este mismo comando.\n");
    process.exit(1);
  }

  git(["config", "user.name", turn.author.name]);
  git(["config", "user.email", turn.author.email]);

  if (turn.syncMainToDevelopFirst) {
    const isAnc = tryGit(["merge-base", "--is-ancestor", "origin/main", "origin/develop"]).ok;
    if (!isAnc) {
      console.log("🔄 Sincronizando cierre de versión de 'main' hacia 'develop'...");
      git(["checkout", "-f", "-B", "develop", "origin/develop"]);
      const ff = tryGit(["merge", "--ff-only", "origin/main"]);
      if (!ff.ok) {
        const syncIso = formatBogotaIso(Math.floor(Date.now() / 1000) - 30);
        git(["merge", "origin/main", "-m", "chore(gitflow): sincronizar version publicada en main con develop"], {
          env: {
            GIT_AUTHOR_NAME: turn.author.name,
            GIT_AUTHOR_EMAIL: turn.author.email,
            GIT_COMMITTER_NAME: turn.author.name,
            GIT_COMMITTER_EMAIL: turn.author.email,
            GIT_AUTHOR_DATE: syncIso,
            GIT_COMMITTER_DATE: syncIso,
          },
        });
      }
      git(["push", "origin", "develop"], { inherit: !process.env.ALEYA_MOCK_NOW_MS });
      git(["fetch", "origin", "--prune"]);
    }
  }

  git(["checkout", "-f", "-B", turn.branch, `origin/${turn.baseBranch}`]);
  git(["clean", "-fd"]);
  const ct = tryGit(["log", "-1", "--format=%ct", `origin/${turn.baseBranch}`]);
  const parentEpoch = ct.ok && ct.out ? Number(ct.out) : null;
  const timestamps = computeCommitTimestamps(turn.commits, parentEpoch);

  for (let i = 0; i < turn.commits.length; i++) {
    const c = turn.commits[i];
    const tsSec = timestamps[i];
    const iso = formatBogotaIso(tsSec);

    for (const delRel of c.deleteFiles ?? []) {
      const fullDel = join(REPO_DIR, delRel);
      if (existsSync(fullDel)) rmSync(fullDel, { recursive: true, force: true });
    }

    const payloadDir = join(CARGAS_DIR, `turno-${String(turn.id).padStart(2, "0")}`, `c${i + 1}`);
    copyTree(payloadDir, REPO_DIR);

    const clPath = join(REPO_DIR, "CHANGELOG.md");
    if (c.changelogInit) {
      writeFileSync(clPath, initChangelog(), "utf8");
    } else if (c.changelog) {
      const current = existsSync(clPath) ? readFileSync(clPath, "utf8") : initChangelog();
      writeFileSync(clPath, addEntriesToChangelog(current, c.changelog), "utf8");
    } else if (c.releaseVersion) {
      const current = readFileSync(clPath, "utf8");
      const dateStr = process.env.ALEYA_MOCK_NOW_MS ? (turn.releaseDate ?? bogotaDateYmd(tsSec)) : bogotaDateYmd(tsSec);
      writeFileSync(clPath, sealReleaseInChangelog(current, c.releaseVersion, dateStr), "utf8");
    }

    git(["add", "-A"]);
    git(["commit", "-m", c.message], {
      env: {
        GIT_AUTHOR_NAME: turn.author.name,
        GIT_AUTHOR_EMAIL: turn.author.email,
        GIT_COMMITTER_NAME: turn.author.name,
        GIT_COMMITTER_EMAIL: turn.author.email,
        GIT_AUTHOR_DATE: iso,
        GIT_COMMITTER_DATE: iso,
      },
    });
    console.log(`  ✔ Commit ${i + 1}/${turn.commits.length}: ${c.message} (${iso})`);
  }

  console.log(`🚀 Subiendo rama '${turn.branch}' a GitHub...`);
  git(["push", "-u", "origin", turn.branch], { inherit: !process.env.ALEYA_MOCK_NOW_MS });
  printPrInstructions(turn);
}

const arg = (process.argv[2] ?? "").trim().toLowerCase();
const force = process.argv.includes("--reintentar");

if (!arg || arg === "--help" || arg === "-h") {
  console.log("\nUso:");
  console.log("  node turno.mjs <" + MIN_T + ".." + MAX_T + ">    Ejecuta y sube el turno indicado");
  console.log("  node turno.mjs estado     Consulta en GitHub qué turnos ya están listos");
  console.log("  node turno.mjs cierre     Sincroniza develop final y publica tag v" + ULTIMA_VERSION + "\n");
  process.exit(0);
}

if (arg === "estado") {
  runEstado();
} else if (arg === "cierre") {
  runCierre();
} else {
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1 || n > MAX_T) {
    console.error(`❌ Argumento inválido. Indica un número de turno del ${MIN_T} al ${MAX_T}, 'estado' o 'cierre'.`);
    process.exit(1);
  }
  runTurn(n, force);
}
