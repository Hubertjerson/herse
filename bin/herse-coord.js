#!/usr/bin/env node
// Coordinación de varias consolas de Herse en el mismo repo (features en paralelo).
// Todo vive en <raíz>/.herse/ (la carpeta principal del proyecto, aunque se llame desde un worktree):
//   reservas/<NNN>          número tomado (se crea con 'wx': si dos consolas piden a la vez, solo una gana)
//   activas/<fid>.json      feature en curso: consola, worktree, rama, etapa, modulos, espera
//   integrando.lock         turno de integración en la base: { feature, consola, desde }
//
// Uso:
//   herse-coord reservar <slug> [consola]           → imprime el fid (006-slug)
//   herse-coord actualizar <fid> clave=valor ...    (espera=- la borra)
//   herse-coord ocupar <fid> <módulo>...            módulos de «## Módulos que toca» del PLAN
//   herse-coord cruces <fid>                        ninguno | leve | fuerte, con quién y en qué
//   herse-coord turno tomar|soltar <fid>
//   herse-coord esperan <fid>                       features que esperan a esta (para avisarles)
//   herse-coord activas
//   herse-coord terminar <fid>
//   herse-coord --test

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { raizProyecto } = require('./herse-board.js');

const LOCK_VENCE_MS = 3 * 60 * 60 * 1000; // si no se puede saber qué consolas viven
// Archivos que casi todas las features tocan: compartirlos es un cruce leve, no fuerte.
const COMUNES = /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|go\.(mod|sum)|routes?\.[a-z]+|router\.[a-z]+|index\.[a-z]+)$|(^|\/)(i18n|locales?)(\/|$)/;

const dirHerse = (raiz) => path.join(raiz, '.herse');
const rutaActiva = (raiz, fid) => path.join(dirHerse(raiz), 'activas', `${fid}.json`);
const rutaLock = (raiz) => path.join(dirHerse(raiz), 'integrando.lock');
const leerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const escribirJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
const numero = (s) => { const m = /^(\d{3,})/.exec(s); return m ? Number(m[1]) : 0; };
const listar = (d) => (fs.existsSync(d) ? fs.readdirSync(d) : []);

function numerosUsados(raiz) {
  const nums = [
    ...listar(path.join(raiz, 'specs')),
    ...listar(path.join(dirHerse(raiz), 'reservas')),
    ...listar(path.join(dirHerse(raiz), 'activas')),
  ].map(numero);
  try {
    const ramas = execFileSync('git', ['branch', '--list', 'feature/*', '--format=%(refname:short)'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    for (const r of ramas.split(/\r?\n/)) nums.push(numero(r.replace(/^feature\//, '')));
  } catch {} // sin git: alcanza con specs y reservas
  return nums;
}

function reservar(raiz, slug, consola = null) {
  const dir = path.join(dirHerse(raiz), 'reservas');
  fs.mkdirSync(dir, { recursive: true });
  for (let n = Math.max(0, ...numerosUsados(raiz)) + 1; ; n++) {
    const nnn = String(n).padStart(3, '0');
    try { fs.closeSync(fs.openSync(path.join(dir, nnn), 'wx')); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
    const fid = `${nnn}-${slug}`;
    escribirJson(rutaActiva(raiz, fid), { feature: fid, consola, worktree: null, rama: `feature/${fid}`, etapa: 'spec', modulos: [], espera: null, actualizado: new Date().toISOString() });
    return fid;
  }
}

function leerActiva(raiz, fid) {
  const a = leerJson(rutaActiva(raiz, fid));
  if (!a) throw new Error(`${fid} no está activa (herse-coord reservar primero)`);
  return a;
}

function actualizar(raiz, fid, campos) {
  const a = { ...leerActiva(raiz, fid), ...campos, actualizado: new Date().toISOString() };
  escribirJson(rutaActiva(raiz, fid), a);
  return a;
}

const normalizar = (m) => String(m).trim().replace(/`/g, '').replace(/\\/g, '/').trim().toLowerCase();

const ocupar = (raiz, fid, modulos) => actualizar(raiz, fid, { modulos: [...new Set(modulos.map(normalizar).filter(Boolean))] });

function activas(raiz) {
  return listar(path.join(dirHerse(raiz), 'activas')).filter((f) => f.endsWith('.json')).sort()
    .map((f) => leerJson(path.join(dirHerse(raiz), 'activas', f))).filter(Boolean);
}

// Dos módulos chocan si son iguales o uno es carpeta del otro (src/clientes/ ⊃ src/clientes/form.ts).
function coinciden(a, b) {
  if (a === b) return true;
  const carpeta = (x) => (x.endsWith('/') ? x : `${x}/`);
  return b.startsWith(carpeta(a)) || a.startsWith(carpeta(b));
}

function cruces(raiz, fid) {
  const yo = leerActiva(raiz, fid);
  const con = [];
  for (const otra of activas(raiz)) {
    if (otra.feature === fid) continue;
    const comunes = yo.modulos.filter((m) => otra.modulos.some((o) => coinciden(m, o)));
    if (!comunes.length) continue;
    const nivel = comunes.every((m) => COMUNES.test(m)) ? 'leve' : 'fuerte';
    con.push({ feature: otra.feature, consola: otra.consola, nivel, comunes });
  }
  const nivel = con.some((c) => c.nivel === 'fuerte') ? 'fuerte' : con.length ? 'leve' : 'ninguno';
  return { nivel, con };
}

function tomarTurno(raiz, fid, consola, vivas, ahora = Date.now()) {
  const actual = leerJson(rutaLock(raiz));
  if (actual && actual.feature !== fid) {
    const vencido = vivas ? !vivas.includes(actual.consola) : ahora - Date.parse(actual.desde) > LOCK_VENCE_MS;
    if (!vencido) return { ok: false, dueno: actual };
    fs.rmSync(rutaLock(raiz), { force: true });
  }
  if (!actual || actual.feature !== fid) {
    try {
      fs.mkdirSync(dirHerse(raiz), { recursive: true });
      fs.writeFileSync(rutaLock(raiz), JSON.stringify({ feature: fid, consola, desde: new Date(ahora).toISOString() }), { flag: 'wx' });
    } catch (e) {
      if (e.code === 'EEXIST') return { ok: false, dueno: leerJson(rutaLock(raiz)) }; // otra ganó justo ahora
      throw e;
    }
  }
  return { ok: true, dueno: leerJson(rutaLock(raiz)) };
}

function soltarTurno(raiz, fid) {
  const actual = leerJson(rutaLock(raiz));
  if (!actual || actual.feature !== fid) return false;
  fs.rmSync(rutaLock(raiz), { force: true });
  return true;
}

const esperan = (raiz, fid) => activas(raiz).filter((a) => a.espera === fid).map((a) => ({ feature: a.feature, consola: a.consola }));

function terminar(raiz, fid) {
  fs.rmSync(rutaActiva(raiz, fid), { force: true });
  fs.rmSync(path.join(dirHerse(raiz), 'reservas', fid.slice(0, fid.indexOf('-'))), { force: true });
}

function consolasVivas() {
  try {
    const out = execFileSync('claude', ['agents', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000, shell: process.platform === 'win32' });
    return JSON.parse(out).map((s) => s.name).filter(Boolean);
  } catch { return null; }
}

function main(argv) {
  const [cmd, ...a] = argv;
  const raiz = raizProyecto(process.cwd());
  const necesita = (n, uso) => { if (a.length < n) throw new Error(`uso: herse-coord ${uso}`); };
  if (cmd === 'reservar') {
    necesita(1, 'reservar <slug> [consola]');
    console.log(reservar(raiz, a[0], a[1] || null));
  } else if (cmd === 'actualizar') {
    necesita(2, 'actualizar <fid> clave=valor ...');
    const campos = {};
    for (const kv of a.slice(1)) {
      const i = kv.indexOf('=');
      if (i < 1) throw new Error(`«${kv}» no es clave=valor`);
      const v = kv.slice(i + 1);
      campos[kv.slice(0, i)] = v === '-' ? null : v;
    }
    actualizar(raiz, a[0], campos);
    console.log(`${a[0]} actualizada`);
  } else if (cmd === 'ocupar') {
    necesita(2, 'ocupar <fid> <módulo>...');
    console.log(`${a[0]} ocupa: ${ocupar(raiz, a[0], a.slice(1)).modulos.join(', ')}`);
  } else if (cmd === 'cruces') {
    necesita(1, 'cruces <fid>');
    const c = cruces(raiz, a[0]);
    for (const x of c.con) console.log(`${x.nivel}: ${x.feature} (consola ${x.consola || '?'}) en ${x.comunes.join(', ')}`);
    console.log(`CRUCE: ${c.nivel}`);
  } else if (cmd === 'turno') {
    necesita(2, 'turno tomar|soltar <fid>');
    if (a[0] === 'tomar') {
      const yo = leerActiva(raiz, a[1]);
      const r = tomarTurno(raiz, a[1], yo.consola, consolasVivas());
      console.log(r.ok ? `TURNO: ${a[1]}` : `OCUPADO: ${r.dueno.feature} (consola ${r.dueno.consola || '?'}, desde ${r.dueno.desde})`);
      if (!r.ok) process.exitCode = 3;
    } else if (a[0] === 'soltar') {
      console.log(soltarTurno(raiz, a[1]) ? 'turno liberado' : `${a[1]} no tenía el turno`);
    } else throw new Error('uso: herse-coord turno tomar|soltar <fid>');
  } else if (cmd === 'esperan') {
    necesita(1, 'esperan <fid>');
    const l = esperan(raiz, a[0]);
    console.log(l.length ? l.map((x) => `${x.feature} (consola ${x.consola || '?'})`).join('\n') : 'nadie');
  } else if (cmd === 'activas') {
    const l = activas(raiz);
    console.log(l.length ? l.map((x) => `${x.feature} · ${x.etapa} · consola ${x.consola || '?'}${x.espera ? ` · espera a ${x.espera}` : ''}`).join('\n') : 'ninguna');
  } else if (cmd === 'terminar') {
    necesita(1, 'terminar <fid>');
    terminar(raiz, a[0]);
    console.log(`${a[0]} terminada`);
  } else {
    console.log('uso: herse-coord reservar | actualizar | ocupar | cruces | turno | esperan | activas | terminar | --test');
    process.exitCode = 1;
  }
}

function test() {
  const assert = require('assert');
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'herse-coord-'));
  fs.mkdirSync(path.join(tmp, 'specs', '001-a'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'specs', '004-b'), { recursive: true });
  // reservas: dos seguidas dan números distintos; una reserva suelta también cuenta
  assert.strictEqual(reservar(tmp, 'x', 'c1'), '005-x');
  assert.strictEqual(reservar(tmp, 'y', 'c2'), '006-y');
  fs.writeFileSync(path.join(tmp, '.herse', 'reservas', '007'), '');
  assert.strictEqual(reservar(tmp, 'z', 'c3'), '008-z');
  assert.strictEqual(normalizar(' `SRC\\Clientes\\` '), 'src/clientes/');
  // cruces
  const p = reservar(tmp, 'p', 'c4');
  ocupar(tmp, '005-x', ['src/clientes/', 'tabla: clientes', 'package.json']);
  ocupar(tmp, '006-y', ['`src\\Clientes\\form.ts`']);
  ocupar(tmp, '008-z', ['package.json']);
  ocupar(tmp, p, ['src/pagos/']);
  const c = cruces(tmp, '005-x');
  assert.strictEqual(c.nivel, 'fuerte');
  assert.deepStrictEqual(c.con.map((x) => [x.feature, x.nivel]), [['006-y', 'fuerte'], ['008-z', 'leve']]);
  assert.strictEqual(cruces(tmp, '008-z').nivel, 'leve');
  assert.strictEqual(cruces(tmp, p).nivel, 'ninguno');
  assert.throws(() => cruces(tmp, '999-no'), /no está activa/);
  // turno de integración
  const hora = 60 * 60 * 1000;
  const t0 = Date.parse('2026-12-06T10:00:00Z');
  assert.strictEqual(tomarTurno(tmp, '005-x', 'c1', ['c1'], t0).ok, true);
  assert.strictEqual(tomarTurno(tmp, '005-x', 'c1', ['c1'], t0).ok, true, 'retomar el propio turno');
  const r = tomarTurno(tmp, '006-y', 'c2', ['c1', 'c2'], t0);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.dueno.feature, '005-x');
  assert.strictEqual(soltarTurno(tmp, '006-y'), false, 'no suelta un turno ajeno');
  assert.strictEqual(tomarTurno(tmp, '006-y', 'c2', ['c2'], t0).ok, true, 'consola dueña muerta → vencido');
  assert.strictEqual(soltarTurno(tmp, '006-y'), true);
  tomarTurno(tmp, '005-x', 'c1', ['c1'], t0);
  assert.strictEqual(tomarTurno(tmp, '006-y', 'c2', null, t0 + hora).ok, false, 'sin lista de consolas, 1 h no vence');
  assert.strictEqual(tomarTurno(tmp, '006-y', 'c2', null, t0 + 4 * hora).ok, true, 'sin lista de consolas, 4 h vence');
  soltarTurno(tmp, '006-y');
  // esperan y terminar
  actualizar(tmp, '006-y', { espera: '005-x' });
  assert.deepStrictEqual(esperan(tmp, '005-x'), [{ feature: '006-y', consola: 'c2' }]);
  terminar(tmp, '005-x');
  assert.strictEqual(fs.existsSync(rutaActiva(tmp, '005-x')), false);
  assert.strictEqual(fs.existsSync(path.join(tmp, '.herse', 'reservas', '005')), false);
  assert.deepStrictEqual(activas(tmp).map((x) => x.feature), ['006-y', '008-z', '009-p']);
  fs.rmSync(tmp, { recursive: true });
  console.log('herse-coord: OK');
}

module.exports = { reservar, actualizar, ocupar, normalizar, cruces, tomarTurno, soltarTurno, esperan, activas, terminar };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { main(process.argv.slice(2)); } catch (e) { console.error(`herse-coord: ${e.message}`); process.exitCode = 1; }
  }
}
