#!/usr/bin/env node
// Estado de Herse en JSON (<repo>/.herse/board.json) para Herse y el panel.
// Se CALCULA desde los archivos: una sola fuente de verdad, nada se escribe a mano.
//   specs/<NNN>-<slug>/SPEC.md, TASKS.md           → etapa y tareas
//   specs/<NNN>-<slug>/reportes/ronda-<N>/<rol>.md   → veredictos (1.ª línea: VERDICT: PASS|CHANGES)
//   specs/<NNN>-<slug>/decision.md                   → APPROVE | ESCALATE (1.ª línea)
//   git: feature/<NNN>-<slug> integrada en la rama base → merged
// Lo único que Herse registra a mano: el agente de cada tarea, para reanudarlo en un reintento.
//
//   herse-board sync                         # recalcula board.json (lo llaman los hooks)
//   herse-board agente <feature> <T#> <id>   # anota el agente que construyó una tarea
//   herse-board ver                          # imprime board.json
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const REVISORES_VALIDOS = ['qa', 'reviewer', 'seguridad', 'ux-ui'];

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
function feature(raiz, id, agentes = {}, esIntegrada = integrada) {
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
      }
    }
  }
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
    tareas: ts.map((t) => ({ ...t, agente: (agentes[id] || {})[t.id] || null })),
    revisiones,
  };
}

function rutaBoard(raiz) {
  return path.join(raiz, '.herse', 'board.json');
}

function sync(raiz, esIntegrada = integrada) {
  const specs = path.join(raiz, 'specs');
  if (!fs.existsSync(specs)) return null;
  const previo = JSON.parse(leer(rutaBoard(raiz)) || '{}');
  const agentes = previo.agentes || {};
  const features = fs.readdirSync(specs).filter((d) => /^\d+/.test(d)).sort().map((id) => feature(raiz, id, agentes, esIntegrada));
  const board = { actualizado: new Date().toISOString(), agentes, features };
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
  } else if (cmd === 'ver') {
    console.log(leer(rutaBoard(raiz)) || '{}');
  } else {
    console.log('uso: herse-board sync | agente <feature> <T#> <agentId> | ver');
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
  fs.writeFileSync(path.join(r1, 'notas.md'), 'VERDICT: PASS'); // rol desconocido → se ignora
  b = sync(tmp, nunca).features[0];
  assert.strictEqual(b.etapa, 'review');
  assert.strictEqual(b.ronda, 1);
  assert.deepStrictEqual(b.revisiones['1'], { qa: 'PASS', reviewer: 'CHANGES', seguridad: 'invalido' });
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
  fs.rmSync(tmp, { recursive: true });
  console.log('herse-board: OK');
}

module.exports = { sync, feature, veredicto, decision };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { main(process.argv.slice(2)); } catch (e) { console.error(`herse-board: ${e.message}`); process.exitCode = 1; }
  }
}
