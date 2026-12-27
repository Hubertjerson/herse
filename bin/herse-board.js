#!/usr/bin/env node
// Estado de Herse en JSON (<repo>/.herse/board.json) para Herse y el panel.
// Se CALCULA desde los archivos: una sola fuente de verdad, nada se escribe a mano.
//   specs/<NNN>-<slug>/SPEC.md, TASKS.md           → etapa y tareas
//   specs/<NNN>-<slug>/reportes/ronda-<N>/<rol>.md   → veredictos (1.ª línea: VERDICT: PASS|CHANGES)
//   specs/<NNN>-<slug>/reportes/ronda-<N>/gate.md    → puerta automática (1.ª línea: GATE: PASS|FAIL)
//   specs/<NNN>-<slug>/reportes/cierre/gate.md       → la misma puerta antes de integrar en la base
//   specs/<NNN>-<slug>/decision.md                   → APPROVE | ESCALATE (1.ª línea)
//   git: feature/<NNN>-<slug> integrada en la rama base → merged
// Lo único que Herse registra a mano: el agente de cada tarea, para reanudarlo en un reintento.
//
//   herse-board sync                         # recalcula board.json (lo llaman los hooks)
//   herse-board agente <feature> <T#> <id>   # anota el agente que construyó una tarea
//   herse-board costo <feature> [repo]       # suma lo que costaron los subagentes de la feature
//   herse-board salud                        # ¿lo integrado aguantó 7 días sin arreglos ni reversiones?
//   herse-board ver                          # imprime board.json
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ramaBase } = require('./herse-gate.js');

const REVISORES_VALIDOS = ['qa', 'reviewer', 'seguridad', 'ux-ui', 'performance', 'accesibilidad'];

function raizProyecto(dir) {
  const p = dir.replace(/\\/g, '/');
  const i = p.indexOf('/.claude/worktrees/');
  return i >= 0 ? p.slice(0, i) : p;
}

const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
const primeraLinea = (txt) => (txt || '').split(/\r?\n/).find((l) => l.trim()) || '';

function veredicto(txt) {
  const m = primeraLinea(txt).match(/VERDICT:\s*(PASS|CHANGES)/i);
  return m ? m[1].toUpperCase() : 'invalido';
}

function gate(txt) {
  const m = primeraLinea(txt).match(/GATE:\s*(PASS|FAIL)/i);
  return m ? m[1].toUpperCase() : null;
}

function decision(txt) {
  const m = primeraLinea(txt).match(/^\W*(APPROVE|ESCALATE)\b/i);
  return m ? m[1].toUpperCase() : null;
}

function tareas(txt) {
  const out = [];
  for (const fila of (txt || '').split(/\r?\n/)) {
    const c = fila.split('|').map((s) => s.trim());
    if (/^T\d+$/.test(c[1] || '')) out.push({ id: c[1], tarea: c[2], rol: c[3], estado: c[6], intentos: Number(c[7]) || 0 });
  }
  return out;
}

function git(raiz, args) {
  try {
    return execFileSync('git', args, { cwd: raiz, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return null;
  }
}

// La misma base que usa el gate: «Rama de trabajo» de AGENTS.md (el de la carpeta principal si el worktree no lo tiene).
const baseDe = (raiz) => ramaBase(leer(path.join(raiz, 'AGENTS.md')) || leer(path.join(raizProyecto(raiz), 'AGENTS.md')),
  (r) => git(raiz, ['rev-parse', '--verify', '--quiet', r]) !== null);

function integrada(raiz, rama) {
  const base = baseDe(raiz);
  // rama ya borrada tras integrarla: cuenta si su decision.md está en la base
  if (git(raiz, ['rev-parse', '--verify', '--quiet', rama]) === null)
    return git(raiz, ['cat-file', '-e', `${base}:specs/${rama.replace(/^feature\//, '')}/decision.md`]) !== null;
  return git(raiz, ['merge-base', '--is-ancestor', rama, base]) !== null && git(raiz, ['rev-parse', rama]) !== git(raiz, ['rev-parse', base]);
}

// Etapas: spec → plan → build → review → approve → merged | needs-human
function feature(raiz, id, agentes = {}, esIntegrada = integrada, costos = {}) {
  const dir = path.join(raiz, 'specs', id);
  const ts = tareas(leer(path.join(dir, 'TASKS.md')));
  const rondasDir = path.join(dir, 'reportes');
  const revisiones = {};
  if (fs.existsSync(rondasDir)) {
    for (const r of fs.readdirSync(rondasDir).filter((d) => /^ronda-\d+$/.test(d))) {
      const n = r.split('-')[1];
      revisiones[n] = {};
      for (const f of fs.readdirSync(path.join(rondasDir, r)).filter((f) => f.endsWith('.md'))) {
        const rol = f.slice(0, -3);
        if (REVISORES_VALIDOS.includes(rol)) revisiones[n][rol] = veredicto(leer(path.join(rondasDir, r, f)));
        if (rol === 'gate') revisiones[n].gate = gate(leer(path.join(rondasDir, r, f)));
      }
    }
  }
  const gateCierre = gate(leer(path.join(rondasDir, 'cierre', 'gate.md')));
  const ronda = Math.max(0, ...Object.keys(revisiones).map(Number));
  const dec = decision(leer(path.join(dir, 'decision.md')));
  const rama = `feature/${id}`;
  let etapa = 'spec';
  if (fs.existsSync(path.join(dir, 'SPEC.md'))) etapa = 'plan';
  if (ts.length) etapa = 'build';
  if (ts.length && ts.every((t) => t.estado === 'hecha')) etapa = 'review';
  if (dec) etapa = dec === 'APPROVE' ? 'approve' : 'needs-human';
  if (dec && esIntegrada(raiz, rama)) etapa = 'merged'; // ESCALATE aceptado por el usuario también
  return {
    id,
    rama,
    etapa,
    ronda,
    decision: dec,
    gateCierre,
    costo: costos[id] || null,
    tareas: ts.map((t) => ({ ...t, agente: (agentes[id] || {})[t.id] || null })),
    revisiones,
  };
}

function rutaBoard(raiz) {
  return path.join(raiz, '.herse', 'board.json');
}

// Carpeta de cada feature: la de la carpeta principal, o la de su worktree
// (.claude/worktrees/feature-<id>/specs/<id>), que es la más fresca mientras la feature está en curso.
function carpetasDeFeatures(raiz) {
  const ids = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^\d+/.test(x)) : []);
  const donde = {};
  for (const id of ids(path.join(raiz, 'specs'))) donde[id] = raiz;
  const wts = path.join(raiz, '.claude', 'worktrees');
  for (const wt of (fs.existsSync(wts) ? fs.readdirSync(wts) : []).filter((x) => x.startsWith('feature-'))) {
    for (const id of ids(path.join(wts, wt, 'specs'))) if (wt === `feature-${id}`) donde[id] = path.join(wts, wt);
  }
  return donde;
}

function sync(raiz, esIntegrada = integrada) {
  const donde = carpetasDeFeatures(raiz);
  if (!fs.existsSync(path.join(raiz, 'specs')) && !Object.keys(donde).length) return null;
  const previo = JSON.parse(leer(rutaBoard(raiz)) || '{}');
  const agentes = previo.agentes || {};
  const costos = previo.costos || {};
  const features = Object.keys(donde).sort().map((id) => feature(donde[id], id, agentes, esIntegrada, costos));
  const board = { actualizado: new Date().toISOString(), agentes, costos, features };
  fs.mkdirSync(path.dirname(rutaBoard(raiz)), { recursive: true });
  // Escritura atómica: el panel lee mientras esto escribe.
  const tmp = rutaBoard(raiz) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(board, null, 2));
  fs.renameSync(tmp, rutaBoard(raiz));
  return board;
}

function anotarAgente(raiz, fid, tid, agente) {
  if (!/^T\d+$/.test(tid || '') || !agente) throw new Error('uso: herse-board agente <feature> <T#> <agentId>');
  const board = JSON.parse(leer(rutaBoard(raiz)) || '{}');
  board.agentes = board.agentes || {};
  board.agentes[fid] = { ...(board.agentes[fid] || {}), [tid]: agente };
  fs.mkdirSync(path.dirname(rutaBoard(raiz)), { recursive: true });
  fs.writeFileSync(rutaBoard(raiz), JSON.stringify(board, null, 2));
  return sync(raiz);
}

// ---- Costo desde los transcripts de Claude Code ----
// Claude Code guarda cada subagente en ~/.claude/projects/<proyecto>/<sesión>/subagents/agent-<id>.jsonl, con el
// modelo y los tokens de cada mensaje. Un subagente es de la feature que nombra primero su prompt (Herse empieza
// cada prompt con `Feature: specs/<NNN-slug>`). Los tokens de la sesión de Herse misma no se atribuyen.
// ponytail: el formato del transcript no es una interfaz documentada; si Claude Code lo cambia, esto da 0.
// USD por millón de tokens, precio de lista de la API (2026-12, platform.claude.com/docs/en/about-claude/pricing). En suscripción muestra gasto relativo, no la factura.
// ponytail: Haiku 5.5 cobra más si el prompt pasa de 100.000 tokens; aquí va siempre el precio base.
const PRECIOS = {
  'claude-opus-5-6': { in: 4, out: 20, w5m: 5, w1h: 8, read: 0.2 },
  'claude-opus-5-5': { in: 4, out: 20, w5m: 5, w1h: 8, read: 0.2 },
  'claude-sonnet-5-6': { in: 2, out: 10, w5m: 2.5, w1h: 4, read: 0.1 },
  'claude-sonnet-5-5': { in: 2, out: 10, w5m: 2.5, w1h: 4, read: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, w5m: 0.125, w1h: 0.2, read: 0.01 },
  'claude-fable-5-2': { in: 8, out: 40, w5m: 10, w1h: 16, read: 0.2 },
};

const dirTranscripts = (raiz) =>
  path.join(process.env.CLAUDE_CONFIG_DIR || path.join(require('os').homedir(), '.claude'), 'projects', raiz.replace(/[^a-zA-Z0-9]/g, '-'));

function featureDelPrompt(lineaJson) {
  const m = lineaJson.replace(/\\\\/g, '/').match(/specs\/+(\d{3,}-[\w-]+)/);
  return m ? m[1] : null;
}

// El encargo es el primer mensaje del transcript. No siempre es la primera línea: antes pueden venir adjuntos.
function encargo(texto) {
  for (const l of texto.split('\n')) {
    if (!l.includes('"message"')) continue;
    try { if (JSON.parse(l).message?.content) return l; } catch {}
  }
  return '';
}

// Cada mensaje del asistente cuenta una vez (Claude Code lo reparte en varias líneas con el mismo id).
function costoTranscript(texto) {
  const vistos = new Set();
  let usd = 0;
  let sinPrecio = 0;
  for (const l of texto.split('\n')) {
    if (!l.includes('"usage"')) continue;
    let m;
    try { m = JSON.parse(l).message; } catch { continue; }
    if (!m || !m.usage || vistos.has(m.id)) continue;
    vistos.add(m.id);
    const p = PRECIOS[m.model];
    if (!p) { sinPrecio++; continue; }
    const u = m.usage;
    const c = u.cache_creation || {};
    const w1h = c.ephemeral_1h_input_tokens || 0;
    const w5m = c.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens || 0) - w1h);
    usd += ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + w5m * p.w5m + w1h * p.w1h + (u.cache_read_input_tokens || 0) * p.read) / 1e6;
  }
  return { usd, sinPrecio };
}

function costo(raiz, fid, dir = dirTranscripts(raiz)) {
  const total = { usd: 0, agentes: 0, sinPrecio: 0, calculado: new Date().toISOString() };
  if (!fs.existsSync(dir)) return total;
  for (const sesion of fs.readdirSync(dir)) {
    const sub = path.join(dir, sesion, 'subagents');
    if (!fs.existsSync(sub)) continue;
    for (const f of fs.readdirSync(sub).filter((f) => /^agent-.*\.jsonl$/.test(f))) {
      const texto = fs.readFileSync(path.join(sub, f), 'utf8');
      if (featureDelPrompt(encargo(texto)) !== fid) continue;
      const c = costoTranscript(texto);
      total.usd += c.usd;
      total.sinPrecio += c.sinPrecio;
      total.agentes++;
    }
  }
  total.usd = Math.round(total.usd * 100) / 100;
  return total;
}

// ---- Salud: ¿lo que se integró aguantó? ----
// Por cada merge de una feature en la base, busca en los 7 días siguientes un revert de lo suyo o un `fix` que
// toque sus mismos archivos. Los fix de ronda de otra feature no cuentan: son parte de construirla.
// ponytail: mira tipo de commit y archivos, no la causa; un fix ajeno en un archivo compartido cuenta igual.
const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS_SALUD = 7;
const NO_CUENTAN = /^(specs\/|CHANGELOG|README|package-lock\.json$|yarn\.lock$|pnpm-lock\.yaml$)/;

function commits(raiz, rango) {
  const out = git(raiz, ['-c', 'core.quotepath=false', 'log', '--no-merges', '--name-only', '--format=%x1e%H%x1f%ct%x1f%s%x1f%b%x1f', rango]) || '';
  return out.split('\x1e').filter((x) => x.trim()).map((x) => {
    const [sha, seg, asunto, cuerpo, archivos] = x.split('\x1f');
    return { sha, t: seg * 1000, asunto, cuerpo, archivos: archivos.split('\n').filter((a) => a && !NO_CUENTAN.test(a)) };
  });
}

function salud(raiz, ahora = Date.now()) {
  const base = baseDe(raiz);
  const merges = (git(raiz, ['log', '--merges', '--reverse', '--format=%H%x1f%ct%x1f%s', base]) || '').split('\n').filter(Boolean).map((l) => {
    const [sha, seg, asunto] = l.split('\x1f');
    const m = asunto.match(/feature\/(\d{3,})-/) || (/^merge: (?!sincroniza)/.test(asunto) && asunto.match(/\((\d{3,})\)$/));
    return m && { id: m[1], sha, t: seg * 1000, propios: commits(raiz, `${sha}^1..${sha}^2`) };
  }).filter(Boolean);
  const deRonda = new Set(merges.filter((m) => m.propios.some((c) => /^(feat|refactor|perf)\b/.test(c.asunto))).flatMap((m) => m.propios.map((c) => c.sha)));
  return merges.map((m) => {
    const archivos = new Set(m.propios.flatMap((c) => c.archivos));
    const suyos = new Set([m.sha, ...m.propios.map((c) => c.sha)]);
    const despues = commits(raiz, `${m.sha}..${base}`).filter((c) => c.t - m.t <= DIAS_SALUD * DIA_MS);
    const reverts = despues.filter((c) => [...c.cuerpo.matchAll(/This reverts commit ([0-9a-f]{40})/g)].some((x) => suyos.has(x[1])));
    const arreglos = despues.filter((c) => /^(fix|hotfix)\b/.test(c.asunto) && !deRonda.has(c.sha) && c.archivos.some((a) => archivos.has(a)));
    const estado = reverts.length ? 'revertida' : arreglos.length ? 'arreglada' : ahora - m.t < DIAS_SALUD * DIA_MS ? 'en observación' : 'aguantó';
    return { id: m.id, merge: m.sha.slice(0, 7), estado, arreglos: [...reverts, ...arreglos].map((c) => `${c.sha.slice(0, 7)} ${c.asunto}`) };
  });
}

function textoSalud(lista) {
  if (!lista.length) return 'SIN MEDIR: no hay features integradas en la rama base';
  const medidas = lista.filter((x) => x.estado !== 'en observación');
  return [
    medidas.length ? `${medidas.filter((x) => x.estado === 'aguantó').length} de ${medidas.length} features aguantaron ${DIAS_SALUD} días sin arreglos ni reversiones` : `Todavía ninguna feature cumple ${DIAS_SALUD} días integrada`,
    ...lista.map((x) => `- ${x.id} (${x.merge}): ${x.estado}${x.arreglos.length ? ` — ${x.arreglos.join('; ')}` : ''}`),
  ].join('\n');
}

// Los worktrees de los subagentes deben partir de la rama actual (la de la feature), no de
// origin/<rama por defecto>, que es lo que hace Claude Code por defecto en repos con remoto.
// Devuelve true si tuvo que escribir .claude/settings.json.
function preparar(raiz) {
  const f = path.join(raiz, '.claude', 'settings.json');
  const actual = leer(f);
  let cfg = {};
  if (actual) { try { cfg = JSON.parse(actual); } catch { throw new Error(`${f} no es JSON válido; arréglalo a mano`); } }
  if (cfg.worktree && cfg.worktree.baseRef === 'head') return false;
  cfg.worktree = { ...(cfg.worktree || {}), baseRef: 'head' };
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(cfg, null, 2) + '\n');
  return true;
}

function main(argv) {
  const [cmd, ...a] = argv;
  if (cmd === 'sync') {
    // También como hook: nunca debe romper la sesión.
    try {
      let cwd = process.cwd();
      try { cwd = JSON.parse(fs.readFileSync(0, 'utf8') || '{}').cwd || cwd; } catch {}
      sync(raizProyecto(cwd));
    } catch {}
    return;
  }
  const raiz = raizProyecto(process.cwd());
  if (cmd === 'agente') {
    anotarAgente(raiz, a[0], a[1], a[2]);
    console.log(`agente de ${a[0]} ${a[1]} anotado`);
  } else if (cmd === 'costo') {
    if (!a[0]) throw new Error('uso: herse-board costo <feature> [repo donde se abrió la consola de Herse]');
    const c = costo(raiz, a[0], dirTranscripts(a[1] ? path.resolve(a[1]) : raiz));
    if (!c.agentes) {
      console.log(`${a[0]}: SIN MEDIR, no hay subagentes de esta feature en los registros. Si la consola se abrió en otro repo, agrega su ruta al final`);
      return;
    }
    const board = JSON.parse(leer(rutaBoard(raiz)) || '{}');
    board.costos = { ...(board.costos || {}), [a[0]]: c };
    fs.mkdirSync(path.dirname(rutaBoard(raiz)), { recursive: true });
    fs.writeFileSync(rutaBoard(raiz), JSON.stringify(board, null, 2));
    sync(raiz);
    console.log(`${a[0]}: US$${c.usd.toFixed(2)} en ${c.agentes} subagentes (precio de lista de la API; sin la sesión de Herse)` +
      (c.sinPrecio ? ` · ${c.sinPrecio} mensajes de un modelo sin precio en la tabla: el total queda corto` : ''));
  } else if (cmd === 'salud') {
    console.log(textoSalud(salud(raiz)));
  } else if (cmd === 'preparar') {
    console.log(preparar(raiz)
      ? 'preparado: .claude/settings.json con worktree.baseRef = head (commitéalo)'
      : 'ya estaba preparado');
  } else if (cmd === 'ver') {
    console.log(leer(rutaBoard(raiz)) || '{}');
  } else {
    console.log('uso: herse-board sync | agente <feature> <T#> <agentId> | costo <feature> [repo] | salud | preparar | ver');
    process.exitCode = 1;
  }
}

// Repo git temporal con base `master` (solo la dice AGENTS.md): una feature por cada caso.
function testSalud(assert, os) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'herse-salud-'));
  const T0 = Date.parse('2026-01-01T12:00:00Z');
  const g = (dia, ...a) => {
    const d = new Date(T0 + dia * DIA_MS).toISOString();
    return execFileSync('git', a, { cwd: tmp, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d } }).toString().trim();
  };
  const commit = (dia, archivo, msg) => {
    fs.appendFileSync(path.join(tmp, archivo), `${msg}\n`);
    g(dia, 'add', '-A');
    g(dia, 'commit', '-qm', msg);
  };
  const integrar = (dia, id, commits, msg = `merge: algo (${id.slice(0, 3)})`) => {
    g(dia, 'switch', '-qc', `feature/${id}`);
    for (const [archivo, m] of commits) commit(dia, archivo, m);
    g(dia, 'switch', '-q', 'master');
    g(dia, 'merge', '-q', '--no-ff', '-m', msg, `feature/${id}`);
    return g(dia, 'rev-parse', 'HEAD');
  };
  try {
    g(0, 'init', '-q', '-b', 'master');
    for (const [k, v] of [['user.email', 't@t'], ['user.name', 't'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) g(0, 'config', k, v);
    fs.writeFileSync(path.join(tmp, 'AGENTS.md'), '- Rama de trabajo: `master`\n');
    commit(0, 'base.txt', 'chore: base');
    integrar(0, '001-a', [['a.js', 'feat: a (001-T1)'], ['a.js', 'fix: ronda 1 (001-T1)']]); // su propio fix de ronda no cuenta
    integrar(1, '002-b', [['b.js', 'feat: b (002-T1)']], "Merge pull request #7 from yo/feature/002-b");
    commit(2, 'a.js', 'fix: a fallaba con vacío'); // arregla la 001, no la 002
    integrar(3, '003-c', [['b.js', 'feat: c (003-T1)'], ['b.js', 'fix: ronda 1 (003-T1)']]); // fix de ronda de otra feature: no es un arreglo de la 002
    const m4 = integrar(4, '004-d', [['d.js', 'feat: d (004-T1)']]);
    g(5, 'revert', '--no-edit', '-m', '1', m4);
    integrar(6, '005-e', [['c.js', 'feat: e (005-T1)']]);
    integrar(7, '006-f', [['c.js', 'fix: e fallaba (006-T1)'], ['c.js', 'test: e (006-T1)']]); // feature que solo arregla: cuenta contra la 005
    commit(30, 'b.js', 'fix(b): muy tarde'); // fuera de los 7 días
    integrar(31, '007-g', [['g.js', 'feat: g (007-T1)']]);
    const s = Object.fromEntries(salud(tmp, T0 + 32 * DIA_MS).map((x) => [x.id, x]));
    assert.deepStrictEqual(Object.fromEntries(Object.values(s).map((x) => [x.id, x.estado])), {
      '001': 'arreglada', '002': 'aguantó', '003': 'aguantó', '004': 'revertida', '005': 'arreglada', '006': 'aguantó', '007': 'en observación' });
    assert.strictEqual(s['001'].arreglos.length, 1);
    assert.ok(textoSalud(Object.values(s)).startsWith('3 de 6 features aguantaron 7 días'));
    assert.strictEqual(textoSalud([]), 'SIN MEDIR: no hay features integradas en la rama base');
    assert.strictEqual(integrada(tmp, 'feature/001-a'), true, 'la base sale de AGENTS.md, no se supone main');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function test() {
  const assert = require('assert');
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'herse-board-'));
  const f = path.join(tmp, 'specs', '001-x');
  const fila = (id, est, n = 0) => `| ${id} | t | backend | a | — | ${est} | ${n} |`;
  const nunca = () => false;
  fs.mkdirSync(f, { recursive: true });
  assert.strictEqual(sync(tmp, nunca).features[0].etapa, 'spec');
  fs.writeFileSync(path.join(f, 'SPEC.md'), '# spec');
  assert.strictEqual(sync(tmp, nunca).features[0].etapa, 'plan');
  fs.writeFileSync(path.join(f, 'TASKS.md'), [fila('T1', 'hecha'), fila('T2', 'en-curso', 1)].join('\n'));
  let b = sync(tmp, nunca).features[0];
  assert.strictEqual(b.etapa, 'build');
  assert.deepStrictEqual(b.tareas[1], { id: 'T2', tarea: 't', rol: 'backend', estado: 'en-curso', intentos: 1, agente: null });
  fs.writeFileSync(path.join(f, 'TASKS.md'), [fila('T1', 'hecha'), fila('T2', 'hecha', 1)].join('\n'));
  const r1 = path.join(f, 'reportes', 'ronda-1');
  fs.mkdirSync(r1, { recursive: true });
  fs.writeFileSync(path.join(r1, 'qa.md'), '\nVERDICT: PASS\n## Notas');
  fs.writeFileSync(path.join(r1, 'reviewer.md'), 'VERDICT: changes\n- bloqueante');
  fs.writeFileSync(path.join(r1, 'seguridad.md'), 'Todo bien'); // sin veredicto → inválido, Herse lo detecta
  fs.writeFileSync(path.join(r1, 'performance.md'), 'VERDICT: PASS\n## Resumen');
  fs.writeFileSync(path.join(r1, 'accesibilidad.md'), '## Resumen\nsin veredicto'); // sin veredicto → inválido
  fs.writeFileSync(path.join(r1, 'notas.md'), 'VERDICT: PASS'); // rol desconocido → se ignora
  fs.writeFileSync(path.join(r1, 'gate.md'), 'GATE: PASS\nCOMMIT: x');
  b = sync(tmp, nunca).features[0];
  assert.strictEqual(b.etapa, 'review');
  assert.strictEqual(b.ronda, 1);
  assert.deepStrictEqual(b.revisiones['1'], { qa: 'PASS', reviewer: 'CHANGES', seguridad: 'invalido', performance: 'PASS', accesibilidad: 'invalido', gate: 'PASS' });
  assert.strictEqual(b.gateCierre, null);
  fs.mkdirSync(path.join(f, 'reportes', 'cierre'));
  fs.writeFileSync(path.join(f, 'reportes', 'cierre', 'gate.md'), 'GATE: FAIL');
  assert.strictEqual(sync(tmp, nunca).features[0].gateCierre, 'FAIL');
  fs.writeFileSync(path.join(f, 'decision.md'), 'ESCALATE\n## Por qué');
  assert.strictEqual(sync(tmp, nunca).features[0].etapa, 'needs-human');
  assert.strictEqual(sync(tmp, () => true).features[0].etapa, 'merged');
  fs.writeFileSync(path.join(f, 'decision.md'), '**APPROVE**\n## Por qué');
  assert.strictEqual(sync(tmp, nunca).features[0].etapa, 'approve');
  assert.strictEqual(sync(tmp, () => true).features[0].etapa, 'merged');
  // el agente anotado sobrevive a los sync
  const board = JSON.parse(leer(rutaBoard(tmp)));
  board.agentes = { '001-x': { T2: 'abc123' } };
  fs.writeFileSync(rutaBoard(tmp), JSON.stringify(board));
  assert.strictEqual(sync(tmp, nunca).features[0].tareas[1].agente, 'abc123');
  assert.strictEqual(raizProyecto('C:\\r\\M\\.claude\\worktrees\\a'), 'C:/r/M');
  assert.strictEqual(sync(path.join(tmp, 'no-existe')), null);
  // costo: un mensaje repartido en dos líneas cuenta una vez; la feature es la primera que nombra el prompt
  const msg = (id, model) => JSON.stringify({ message: { id, model, usage: { input_tokens: 1e6, output_tokens: 0, cache_read_input_tokens: 1e6,
    cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 1e6 } } } });
  const c = costoTranscript([msg('a', 'claude-opus-5-5'), msg('a', 'claude-opus-5-5'), msg('b', 'otro')].join('\n'));
  assert.strictEqual(Math.round(c.usd * 100) / 100, 12.2);
  assert.strictEqual(c.sinPrecio, 1);
  assert.strictEqual(featureDelPrompt('{"content":"Feature: specs/004-x-y. No toques specs/003-z/PR.md"}'), '004-x-y');
  assert.strictEqual(featureDelPrompt(JSON.stringify({ content: 'Repo C:\\r, feature specs\\012-abc rama' })), '012-abc');
  const trans = path.join(tmp, 'trans', 's1', 'subagents');
  fs.mkdirSync(trans, { recursive: true });
  fs.writeFileSync(path.join(trans, 'agent-1.jsonl'), ['{"type":"attachment","attachment":{"prompt":"sigue con specs/002-y"}}', // un adjunto antes del encargo no cuenta
    '{"message":{"content":"Feature: specs/001-x"}}', msg('m1', 'claude-opus-5-6')].join('\n'));
  fs.writeFileSync(path.join(trans, 'agent-2.jsonl'), ['{"message":{"content":"Feature: specs/002-y"}}', msg('m2', 'claude-opus-5-5')].join('\n'));
  const co = costo(tmp, '001-x', path.join(tmp, 'trans'));
  assert.strictEqual(co.agentes, 1);
  assert.strictEqual(co.usd, 12.2);
  // features dentro de worktrees: se ven aunque la carpeta principal no las tenga, y su versión gana
  const wt = path.join(tmp, '.claude', 'worktrees', 'feature-005-x', 'specs', '005-x');
  fs.mkdirSync(wt, { recursive: true });
  fs.writeFileSync(path.join(wt, 'SPEC.md'), '# spec');
  fs.mkdirSync(path.join(tmp, '.claude', 'worktrees', 'agent-abc', 'specs', '006-y'), { recursive: true }); // worktree de un dev: no cuenta
  let ids = sync(tmp, nunca).features.map((x) => [x.id, x.etapa]);
  assert.deepStrictEqual(ids.slice(-1), [['005-x', 'plan']]);
  fs.mkdirSync(path.join(tmp, 'specs', '005-x'));
  assert.strictEqual(sync(tmp, nunca).features.find((x) => x.id === '005-x').etapa, 'plan', 'gana la del worktree');
  const soloWt = fs.mkdtempSync(path.join(os.tmpdir(), 'herse-board-wt-'));
  fs.mkdirSync(path.join(soloWt, '.claude', 'worktrees', 'feature-001-a', 'specs', '001-a'), { recursive: true });
  assert.deepStrictEqual(sync(soloWt, nunca).features.map((x) => x.id), ['001-a']);
  fs.rmSync(soloWt, { recursive: true });
  // preparar: agrega baseRef sin perder lo que ya había, y la segunda vez no toca nada
  fs.mkdirSync(path.join(tmp, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(tmp, '.claude', 'settings.json'), '{"permissions":{"allow":["Bash(ls)"]}}');
  assert.strictEqual(preparar(tmp), true);
  const cfg = JSON.parse(leer(path.join(tmp, '.claude', 'settings.json')));
  assert.deepStrictEqual(cfg, { permissions: { allow: ['Bash(ls)'] }, worktree: { baseRef: 'head' } });
  assert.strictEqual(preparar(tmp), false);
  fs.rmSync(tmp, { recursive: true });
  testSalud(assert, os);
  console.log('herse-board: OK');
}

module.exports = { sync, feature, veredicto, decision, costo, preparar, raizProyecto };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { main(process.argv.slice(2)); } catch (e) { console.error(`herse-board: ${e.message}`); process.exitCode = 1; }
  }
}
