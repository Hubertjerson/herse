#!/usr/bin/env node
// Memoria de Herse: SQLite + búsqueda de texto completo (FTS5). Sin dependencias (Node >= 22.5).
//
//   herse-mem guardar --tipo decision --feature 003-login [--fuente specs/003/PLAN.md] "texto <= 500 chars"
//   herse-mem buscar "jwt tokens" [--todos] [--n 5]
//   herse-mem contexto                      # índice chico de la feature activa (lo usa el hook SessionStart)
//   herse-mem compactacion                  # lo usa el hook PreCompact (stdin: JSON del hook)
//   herse-mem subagente                     # lo usa el hook SubagentStart: memoria del proyecto para cada rol
//   herse-mem mover <ruta-vieja>            # pasa a este repo las memorias guardadas con una ruta vieja
//
// Proyecto = primer commit del repo («git:<hash>»): no cambia si la carpeta se mueve o se renombra, ni entre
// clones. Sin commits, la ruta. Las memorias guardadas con la ruta se pasan solas al id la próxima vez.
// DB: $HERSE_DB o ~/.herse/herse.db. Guarda resúmenes, nunca código.
const { DatabaseSync } = require('node:sqlite');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX = 500;
const TIPOS = ['decision', 'resumen', 'aprendizaje', 'bloqueo', 'transcript'];

function abrir(file = process.env.HERSE_DB || path.join(os.homedir(), '.herse', 'herse.db')) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  // WAL + busy_timeout: varios agentes en paralelo pueden escribir sin chocar.
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS memorias (
      id INTEGER PRIMARY KEY,
      proyecto TEXT NOT NULL,
      feature TEXT,
      tipo TEXT NOT NULL CHECK (tipo IN (${TIPOS.map((t) => `'${t}'`).join(',')})),
      texto TEXT NOT NULL CHECK (length(texto) <= ${MAX}),
      fuente TEXT,
      ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS memorias_fts USING fts5(
      texto, feature, tipo, content='memorias', content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    );
    CREATE TRIGGER IF NOT EXISTS memorias_ai AFTER INSERT ON memorias BEGIN
      INSERT INTO memorias_fts(rowid, texto, feature, tipo) VALUES (new.id, new.texto, new.feature, new.tipo);
    END;
  `);
  // Bases creadas antes de que el proyecto fuera un id: la columna nombre es solo para mostrar.
  if (!db.prepare(`SELECT 1 FROM pragma_table_info('memorias') WHERE name = 'nombre'`).get()) db.exec('ALTER TABLE memorias ADD COLUMN nombre TEXT');
  return db;
}

// Los agentes en paralelo trabajan en <repo>/.claude/worktrees/<id>: cuentan como el repo principal.
function raizProyecto(dir) {
  const p = dir.replace(/\\/g, '/');
  const i = p.indexOf('/.claude/worktrees/');
  return i >= 0 ? p.slice(0, i) : p;
}

const git = (args, cwd) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();

// Ruta de la raíz git (así se identificaban los proyectos antes; sirve para migrar y para mostrar el nombre).
function rutaDe(cwd = process.cwd()) {
  try {
    return raizProyecto(git(['rev-parse', '--show-toplevel'], cwd));
  } catch {
    // La ruta real, como la dará git cuando la carpeta sea un repo: sin esto, un enlace o un nombre corto de Windows (RUNNER~1) no migra.
    let ruta = path.resolve(cwd);
    try { ruta = fs.realpathSync.native(ruta); } catch {} // la carpeta no existe
    return raizProyecto(ruta);
  }
}

// Proyecto = primer commit: igual tras mover la carpeta y distinto entre dos repos que se llamen igual.
// Con varias raíces (historias unidas) se toma la menor, así el id no depende del orden de git.
function proyectoDe(cwd = process.cwd()) {
  const ruta = rutaDe(cwd);
  try {
    const raiz = git(['rev-list', '--max-parents=0', 'HEAD'], ruta).split(/\s+/).filter(Boolean).sort()[0];
    if (raiz) return `git:${raiz.slice(0, 16)}`;
  } catch {}
  return ruta;
}

// Memorias guardadas con la ruta (o con una ruta vieja, vía `mover`) pasan al id del repo.
function migrar(db, desde, proyecto, nombre) {
  if (desde === proyecto) return 0;
  return Number(db.prepare('UPDATE memorias SET proyecto = ?, nombre = coalesce(nombre, ?) WHERE proyecto = ?').run(proyecto, nombre, desde).changes);
}

function guardar(db, { proyecto, feature, tipo, texto, fuente, nombre }) {
  if (!TIPOS.includes(tipo)) throw new Error(`tipo inválido: ${tipo}. Usa: ${TIPOS.join(', ')}`);
  texto = (texto || '').trim();
  if (!texto) throw new Error('texto vacío');
  if (texto.length > MAX) throw new Error(`texto de ${texto.length} caracteres; resúmelo en <= ${MAX}`);
  return db.prepare('INSERT INTO memorias (proyecto, feature, tipo, texto, fuente, nombre) VALUES (?,?,?,?,?,?)')
    .run(proyecto, feature || null, tipo, texto, fuente || null, nombre || null).lastInsertRowid;
}

// Cada palabra entre comillas: el texto del usuario nunca se interpreta como sintaxis FTS5.
function aConsulta(q) {
  return (q.match(/[\p{L}\p{N}_]+/gu) || []).map((t) => `"${t}"`).join(' OR ');
}

function buscar(db, q, { proyecto, todos = false, n = 5 } = {}) {
  const consulta = aConsulta(q);
  if (!consulta) return [];
  return db.prepare(`
    SELECT m.id, m.proyecto, m.nombre, m.feature, m.tipo, m.fuente, m.ts,
           snippet(memorias_fts, 0, '«', '»', '…', 24) AS fragmento
    FROM memorias_fts JOIN memorias m ON m.id = memorias_fts.rowid
    WHERE memorias_fts MATCH ? ${todos ? '' : 'AND m.proyecto = ?'}
    ORDER BY bm25(memorias_fts) LIMIT ?`).all(...(todos ? [consulta, n] : [consulta, proyecto, n]));
}

// Features de specs/ (la más nueva primero) con el conteo de estados de su TASKS.md.
function features(raiz) {
  const dir = path.join(raiz, 'specs');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((d) => /^\d+/.test(d)).sort().reverse()) {
    const file = path.join(dir, f, 'TASKS.md');
    if (!fs.existsSync(file)) continue;
    const estados = {};
    for (const fila of fs.readFileSync(file, 'utf8').split('\n')) {
      const c = fila.split('|').map((s) => s.trim());
      if (/^T\d+$/.test(c[1] || '')) estados[c[6]] = (estados[c[6]] || 0) + 1;
    }
    const total = Object.values(estados).reduce((a, b) => a + b, 0);
    if (total) out.push({ feature: f, estados, total });
  }
  return out;
}

// Feature activa = la más nueva con tareas sin terminar.
function featureActiva(raiz) {
  return features(raiz).find((f) => (f.estados.hecha || 0) < f.total) || null;
}

// Hook Stop: si la feature más nueva tiene más tareas hechas que resúmenes en memoria, Herse no termina
// el turno hasta guardarlos. stop_hook_active evita el bucle: se pide una sola vez por turno.
function verificar(db, raiz, stopActivo) {
  if (stopActivo) return null;
  const ult = features(raiz)[0];
  if (!ult || !ult.estados.hecha) return null;
  const { n } = db.prepare(`SELECT count(*) n FROM memorias WHERE proyecto = ? AND feature = ? AND tipo = 'resumen'`)
    .get(proyectoDe(raiz), ult.feature);
  if (n >= ult.estados.hecha) return null;
  return `Herse: ${ult.feature} tiene ${ult.estados.hecha} tareas hechas y ${n} resúmenes en memoria. ` +
    `Antes de terminar, guarda un resumen (<= 500 caracteres) por cada tarea hecha que falte, y las decisiones tomadas: ` +
    `node "${__filename.replace(/\\/g, '/')}" guardar --tipo resumen --feature ${ult.feature} "T<n>: <qué se hizo y dónde>"`;
}

function contexto(db, raiz) {
  if (!fs.existsSync(path.join(raiz, 'specs'))) return ''; // repo sin Herse: no inyectar nada
  const proyecto = proyectoDe(raiz);
  const act = featureActiva(raiz);
  const lineas = ['## Memoria Herse'];
  if (act) {
    const est = Object.entries(act.estados).map(([k, v]) => `${v} ${k}`).join(', ');
    lineas.push(`Feature activa: ${act.feature} (${est}). Lee specs/${act.feature}/TASKS.md para retomar.`);
  } else lineas.push('Sin feature activa.');
  const ult = db.prepare(`SELECT id, tipo, substr(texto,1,120) t FROM memorias
    WHERE proyecto = ? AND tipo != 'transcript' ${act ? 'AND feature = ?' : ''} ORDER BY id DESC LIMIT 5`)
    .all(...(act ? [proyecto, act.feature] : [proyecto]));
  if (ult.length) lineas.push('Últimas memorias:', ...ult.map((m) => `- #${m.id} [${m.tipo}] ${m.t}`));
  lineas.push(`Para más detalle: node "${__filename.replace(/\\/g, '/')}" buscar "<tema>"`);
  return lineas.join('\n');
}

// Hook SubagentStart: los roles no buscaban en memoria (0 búsquedas en dos proyectos), así que se la damos.
// Claude Code no pasa el texto de la tarea a este hook, así que no hay búsqueda por similitud: van los aprendizajes
// del proyecto (datos del repo que se olvidan entre features) y las decisiones de la feature activa. ~200 tokens.
function paraSubagente(db, raiz, tipoAgente) {
  if (!/^herse:/.test(tipoAgente || '') || tipoAgente === 'herse:herse') return '';
  if (!fs.existsSync(path.join(raiz, 'specs'))) return '';
  const proyecto = proyectoDe(raiz);
  const act = featureActiva(raiz);
  const fila = (m) => `- ${m.t}${m.largo > 160 ? '…' : ''}`;
  const aprendizajes = db.prepare(`SELECT substr(texto,1,160) t, length(texto) largo FROM memorias
    WHERE proyecto = ? AND tipo = 'aprendizaje' AND texto NOT LIKE '%sin aprendizajes%' ORDER BY id DESC LIMIT 6`).all(proyecto);
  const decisiones = act ? db.prepare(`SELECT substr(texto,1,160) t, length(texto) largo FROM memorias
    WHERE proyecto = ? AND feature = ? AND tipo = 'decision' ORDER BY id DESC LIMIT 4`).all(proyecto, act.feature) : [];
  if (!aprendizajes.length && !decisiones.length) return '';
  const lineas = ['## Memoria Herse de este proyecto (te la da un hook; úsala si aplica a tu tarea)'];
  if (aprendizajes.length) lineas.push('Aprendido en features anteriores:', ...aprendizajes.map(fila));
  if (decisiones.length) lineas.push(`Decisiones de ${act.feature}:`, ...decisiones.map(fila));
  lineas.push(`Más: node "${__filename.replace(/\\/g, '/')}" buscar "<tema>"`);
  return lineas.join('\n');
}

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      o[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    } else o._.push(argv[i]);
  }
  return o;
}

function leerStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function main(argv) {
  const [cmd, ...resto] = argv;
  const a = args(resto);
  if (cmd === 'contexto' || cmd === 'compactacion' || cmd === 'verificar' || cmd === 'subagente') {
    // Hooks: nunca deben romper la sesión.
    try {
      const h = leerStdin();
      const raiz = raizProyecto(h.cwd || process.cwd());
      const db = abrir();
      if (fs.existsSync(path.join(raiz, 'specs'))) {
        const ruta = rutaDe(raiz);
        migrar(db, ruta, proyectoDe(raiz), path.basename(ruta));
      }
      if (cmd === 'subagente') {
        const out = paraSubagente(db, raiz, h.agent_type);
        if (out) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SubagentStart', additionalContext: out } }));
      } else if (cmd === 'verificar') {
        const motivo = verificar(db, raiz, h.stop_hook_active);
        if (motivo) console.log(JSON.stringify({ decision: 'block', reason: motivo }));
      } else if (cmd === 'contexto') {
        const out = contexto(db, raiz);
        if (out) console.log(out);
      } else if (fs.existsSync(path.join(raiz, 'specs')) && h.transcript_path) {
        // El historial completo no se pierde: Claude Code lo guarda en disco. Aquí dejamos dónde está.
        const act = featureActiva(raiz);
        guardar(db, { proyecto: proyectoDe(raiz), nombre: path.basename(rutaDe(raiz)), feature: act && act.feature, tipo: 'transcript',
          texto: `Compactación (${h.trigger || 'auto'}). Historial completo de la sesión ${h.session_id}.`, fuente: h.transcript_path });
      }
    } catch {}
    return;
  }
  const db = abrir();
  const proyecto = proyectoDe();
  const ruta = rutaDe();
  const nombre = path.basename(ruta);
  migrar(db, ruta, proyecto, nombre);
  if (cmd === 'guardar') {
    const id = guardar(db, { proyecto, nombre, feature: a.feature, tipo: a.tipo, texto: a._.join(' '), fuente: a.fuente });
    console.log(`guardado #${id}`);
  } else if (cmd === 'mover') {
    if (!a._[0]) throw new Error('uso: herse-mem mover <ruta-vieja-del-repo>');
    const n = migrar(db, raizProyecto(path.resolve(a._[0])), proyecto, nombre);
    console.log(`${n} memorias pasadas a ${nombre} (${proyecto})`);
  } else if (cmd === 'buscar') {
    const r = buscar(db, a._.join(' '), { proyecto, todos: !!a.todos, n: Number(a.n) || 5 });
    if (!r.length) return console.log('sin resultados');
    for (const m of r) {
      const donde = a.todos ? `${m.nombre || path.basename(m.proyecto)} · ` : '';
      console.log(`#${m.id} [${m.tipo}] ${donde}${m.feature || '-'} · ${m.ts.slice(0, 10)}${m.fuente ? ' · ' + m.fuente : ''}\n   ${m.fragmento}`);
    }
  } else {
    console.log('uso: herse-mem guardar|buscar|contexto|mover  (ver cabecera del archivo)');
    process.exitCode = 1;
  }
}

function test() {
  const assert = require('assert');
  const db = abrir(':memory:');
  const p = '/repo/a';
  guardar(db, { proyecto: p, feature: '003-login', tipo: 'decision', texto: 'Usamos JWT con expiración de 15 minutos y refresh token en cookie httpOnly' });
  guardar(db, { proyecto: p, feature: '002-perfil', tipo: 'resumen', texto: 'Pantalla de perfil terminada' });
  guardar(db, { proyecto: '/repo/b', feature: '001-x', tipo: 'decision', texto: 'Autenticación con JWT vía Keycloak' });
  // búsqueda por proyecto, sin tildes, con caracteres raros que romperían FTS5
  assert.strictEqual(buscar(db, 'jwt', { proyecto: p }).length, 1);
  assert.strictEqual(buscar(db, 'autenticacion', { proyecto: '/repo/b' }).length, 1);
  assert.strictEqual(buscar(db, 'jwt', { todos: true }).length, 2);
  assert.doesNotThrow(() => buscar(db, 'refresh" OR (* NEAR', { proyecto: p }));
  assert.strictEqual(buscar(db, '***', { proyecto: p }).length, 0);
  // límites que mantienen la memoria chica
  assert.throws(() => guardar(db, { proyecto: p, tipo: 'decision', texto: 'x'.repeat(MAX + 1) }), /resúmelo/);
  assert.throws(() => guardar(db, { proyecto: p, tipo: 'otro', texto: 'x' }), /tipo inválido/);
  // feature activa desde TASKS.md
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'herse-'));
  const fila = (id, est) => `| ${id} | t | backend | a | — | ${est} | 0 |`;
  fs.mkdirSync(path.join(tmp, 'specs', '001-viejo'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'specs', '002-nuevo'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'specs', '001-viejo', 'TASKS.md'), [fila('T1', 'hecha')].join('\n'));
  fs.writeFileSync(path.join(tmp, 'specs', '002-nuevo', 'TASKS.md'), [fila('T1', 'hecha'), fila('T2', 'en-curso')].join('\n'));
  const act = featureActiva(tmp);
  assert.strictEqual(act.feature, '002-nuevo');
  assert.deepStrictEqual(act.estados, { hecha: 1, 'en-curso': 1 });
  assert.ok(contexto(db, tmp).includes('002-nuevo'));
  assert.strictEqual(contexto(db, os.tmpdir() + '/no-existe-herse'), '');
  // verificar: 2 hechas en 002 sin resúmenes → bloquea; con 2 resúmenes → deja terminar; nunca dos veces seguidas
  fs.writeFileSync(path.join(tmp, 'specs', '002-nuevo', 'TASKS.md'), [fila('T1', 'hecha'), fila('T2', 'hecha')].join('\n'));
  assert.match(verificar(db, tmp, false), /2 tareas hechas y 0 resúmenes/);
  assert.strictEqual(verificar(db, tmp, true), null);
  for (const t of ['T1', 'T2']) guardar(db, { proyecto: proyectoDe(tmp), feature: '002-nuevo', tipo: 'resumen', texto: `${t} lista` });
  assert.strictEqual(verificar(db, tmp, false), null);
  assert.strictEqual(raizProyecto('C:\\r\\M\\.claude\\worktrees\\agent-1'), 'C:/r/M');
  // memoria para subagentes: solo roles de Herse, con aprendizajes del proyecto y decisiones de la feature activa
  fs.writeFileSync(path.join(tmp, 'specs', '002-nuevo', 'TASKS.md'), [fila('T1', 'hecha'), fila('T2', 'en-curso')].join('\n'));
  const pt = proyectoDe(tmp);
  assert.strictEqual(paraSubagente(db, tmp, 'herse:backend'), '', 'sin memorias útiles no inyecta nada');
  guardar(db, { proyecto: pt, feature: '001-viejo', tipo: 'aprendizaje', texto: 'main.tsx carga el CSS de las vistas antes que styles.css' });
  guardar(db, { proyecto: pt, feature: '001-viejo', tipo: 'aprendizaje', texto: '001: sin aprendizajes' });
  guardar(db, { proyecto: pt, feature: '002-nuevo', tipo: 'decision', texto: 'Exportar en CSV con ; como separador' });
  guardar(db, { proyecto: pt, feature: '001-viejo', tipo: 'decision', texto: 'Decisión vieja que no va' });
  const sub = paraSubagente(db, tmp, 'herse:frontend');
  assert.ok(sub.includes('main.tsx carga el CSS') && sub.includes('Exportar en CSV'));
  assert.ok(!sub.includes('sin aprendizajes') && !sub.includes('Decisión vieja'));
  assert.strictEqual(paraSubagente(db, tmp, 'Explore'), '', 'agentes que no son de Herse no reciben nada');
  assert.strictEqual(paraSubagente(db, tmp, 'herse:herse'), '');
  // el proyecto es el primer commit: mover la carpeta no pierde la memoria; las memorias por ruta se migran
  const repo = path.join(tmp, 'repo');
  fs.mkdirSync(repo);
  const g = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'ignore' });
  assert.strictEqual(proyectoDe(repo), rutaDe(repo), 'sin commits: la ruta');
  const enlace = path.join(tmp, 'enlace');
  fs.symlinkSync(repo, enlace, 'junction');
  assert.strictEqual(rutaDe(enlace), rutaDe(repo), 'sin git, la ruta es la real, como la da git después');
  fs.unlinkSync(enlace);
  guardar(db, { proyecto: rutaDe(repo), tipo: 'aprendizaje', texto: 'guardada antes de migrar' });
  g('init', '-q');
  g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'raiz');
  const id = proyectoDe(repo);
  assert.match(id, /^git:[0-9a-f]{16}$/);
  assert.strictEqual(migrar(db, rutaDe(repo), id, 'repo'), 1);
  assert.strictEqual(buscar(db, 'migrar', { proyecto: id }).length, 1);
  assert.strictEqual(buscar(db, 'migrar', { proyecto: id })[0].nombre, 'repo');
  const movido = path.join(tmp, 'otro-lugar');
  fs.renameSync(repo, movido);
  assert.strictEqual(proyectoDe(movido), id, 'misma memoria tras mover la carpeta');
  guardar(db, { proyecto: '/ruta/vieja', tipo: 'decision', texto: 'de antes de mover' });
  assert.strictEqual(migrar(db, '/ruta/vieja', id, 'otro-lugar'), 1, 'mover');
  assert.strictEqual(migrar(db, id, id, 'x'), 0);
  fs.rmSync(tmp, { recursive: true });
  console.log('herse-mem: OK');
}

module.exports = { abrir, guardar, buscar, contexto, featureActiva, verificar, raizProyecto, proyectoDe, migrar, paraSubagente };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { main(process.argv.slice(2)); } catch (e) { console.error(`herse-mem: ${e.message}`); process.exitCode = 1; }
  }
}
