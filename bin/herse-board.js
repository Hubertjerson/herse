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
//   herse-board ver                          # imprime board.json
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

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

function integrada(raiz, rama) {
  const base = git(raiz, ['rev-parse', '--verify', '--quiet', 'develop']) !== null ? 'develop' : 'main';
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
  } else if (cmd === 'preparar') {
    console.log(preparar(raiz)
      ? 'preparado: .claude/settings.json con worktree.baseRef = head (commitéalo)'
      : 'ya estaba preparado');
  } else if (cmd === 'ver') {
    console.log(leer(rutaBoard(raiz)) || '{}');
  } else {
    console.log('uso: herse-board sync | agente <feature> <T#> <agentId> | costo <feature> [repo] | preparar | ver');
    process.exitCode = 1;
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
  console.log('herse-board: OK');
}

module.exports = { sync, feature, veredicto, decision, costo, preparar, raizProyecto };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { main(process.argv.slice(2)); } catch (e) { console.error(`herse-board: ${e.message}`); process.exitCode = 1; }
  }
}
