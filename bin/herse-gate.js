#!/usr/bin/env node
// Puerta automática de Herse: ¿la rama feature pasa las verificaciones del repo?
// Va antes de cada ronda (ningún revisor mira una rama rota) y antes de integrar en la base.
//
//   herse-gate <NNN-slug> <ronda>     → specs/<f>/reportes/ronda-<N>/gate.md
//   herse-gate <NNN-slug> cierre      → specs/<f>/reportes/cierre/gate.md
// Sale con 0 si PASS, 1 si FAIL, 2 si no se pudo correr. Se corre desde la carpeta principal del repo,
// con la rama feature/<NNN-slug> activa. La 1.ª línea del informe es `GATE: PASS` o `GATE: FAIL`.
//
// Los comandos salen de la línea `- Verificación:` de AGENTS.md **de la rama base**: una rama no puede
// cambiar las verificaciones con que se la juzga. También falla si la rama modifica o borra algo de
// la línea `- No tocar:` de esa misma AGENTS.md. Los tests borrados se listan para el reviewer.
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const COLA = 60; // líneas de log en el informe; el log completo va a .herse/gate/
const LIMITE_MS = 20 * 60 * 1000; // por comando

function git(args, cwd) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
}

const comillas = (linea) => [...(linea || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((c) => c && !/^<.*>$/.test(c));
const lineaDe = (agents, clave) => (agents || '').split(/\r?\n/).find((l) => new RegExp(`^\\s*-\\s*(\\*\\*)?${clave}`, 'i').test(l));

// Rama base = «Rama de trabajo» de AGENTS.md; si no lo dice, develop o main.
function ramaBase(agents, existe) {
  const r = comillas(lineaDe(agents, 'Rama de trabajo'))[0];
  if (r) return r;
  return existe('develop') ? 'develop' : 'main';
}

// `dir/` cubre todo lo de adentro; `*` vale cualquier cosa (también `/`).
function protegido(archivo, patrones) {
  return patrones.some((p) => {
    if (p.endsWith('/')) return archivo.startsWith(p);
    const re = new RegExp('^' + p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
    return re.test(archivo);
  });
}

// Líneas de `git diff --name-status`: lo protegido modificado o borrado (agregar está bien) y los tests borrados.
function revisarDiff(nameStatus, patrones) {
  const tocados = [];
  const testsBorrados = [];
  for (const l of nameStatus.split(/\r?\n/).filter(Boolean)) {
    const [estado, viejo] = l.split('\t');
    if (estado.startsWith('A')) continue;
    if (protegido(viejo, patrones)) tocados.push(`${estado[0]} ${viejo}`);
    if (estado.startsWith('D') && /(^|[/._-])(test|tests|spec|__tests__)([/._-]|$)/i.test(viejo)) testsBorrados.push(viejo);
  }
  return { tocados, testsBorrados };
}

function informe({ veredicto, commit, base, comandos, tocados, testsBorrados, resultados, cola, motivo }) {
  const fallo = resultados.find((r) => r.codigo !== 0);
  const resumen = [
    motivo ||
      (fallo ? `Falló \`${fallo.cmd}\` (salida ${fallo.codigo}) a los ${fallo.seg} s` : `${resultados.length} comandos de verificación en verde`),
    `Protegidos (No tocar): ${tocados.length ? 'modificados: ' + tocados.join(', ') : 'sin cambios'}`,
    `Commit ${commit.slice(0, 7)} contra ${base}`,
  ];
  if (testsBorrados.length) resumen.push(`Tests borrados (que el reviewer confirme que corresponde): ${testsBorrados.join(', ')}`);
  return [
    `GATE: ${veredicto}`,
    `COMMIT: ${commit}`,
    '',
    '## Resumen',
    ...resumen.map((s) => `- ${s}`),
    '',
    '## Comandos (de AGENTS.md en la base)',
    ...(comandos.length ? comandos.map((c) => {
      const r = resultados.find((x) => x.cmd === c);
      return `- \`${c}\`: ${r ? (r.codigo === 0 ? `ok en ${r.seg} s` : `**falló** (salida ${r.codigo})`) : 'no se corrió'}`;
    }) : ['- (ninguno)']),
    '',
    '## Salida',
    `Últimas ${COLA} líneas del primer comando que falló (o del último):`,
    '',
    '```',
    cola,
    '```',
    '',
  ].join('\n');
}

// AGENTS.md del worktree; si falta (repo que no lo versiona), el de la carpeta principal (1.er worktree de git).
function leerAgents(raiz) {
  const propio = path.join(raiz, 'AGENTS.md');
  if (fs.existsSync(propio)) return fs.readFileSync(propio, 'utf8');
  const principal = (git(['worktree', 'list', '--porcelain'], raiz).match(/^worktree (.+)$/m) || [])[1];
  const otro = principal && path.join(principal, 'AGENTS.md');
  return otro && fs.existsSync(otro) ? fs.readFileSync(otro, 'utf8') : null;
}

function main(argv) {
  const [fid, ronda] = argv;
  if (!/^\d+-/.test(fid || '') || !/^(\d+|cierre)$/.test(ronda || '')) {
    console.error('uso: herse-gate <NNN-slug> <ronda|cierre>');
    return 2;
  }
  const raiz = process.cwd();
  const rama = git(['rev-parse', '--abbrev-ref', 'HEAD'], raiz);
  if (rama !== `feature/${fid}`) {
    console.error(`herse-gate: la rama activa es ${rama}, no feature/${fid}`);
    return 2;
  }
  const existe = (r) => { try { git(['rev-parse', '--verify', '--quiet', r], raiz); return true; } catch { return false; } };
  const local = leerAgents(raiz);
  if (local === null) {
    console.error('herse-gate: no encuentro AGENTS.md en el worktree ni en la carpeta principal');
    return 2;
  }
  const base = ramaBase(local, existe);
  let agents;
  try { agents = git(['show', `${base}:AGENTS.md`], raiz); } catch { agents = local; } // primera feature: la base aún no tiene AGENTS.md
  let comandos = comillas(lineaDe(agents, 'Verificación'));
  if (!comandos.length && agents !== local) comandos = comillas(lineaDe(local, 'Verificación')); // la línea se agregó en esta feature
  const patrones = comillas(lineaDe(agents, 'No tocar'));
  const commit = git(['rev-parse', 'HEAD'], raiz);
  const { tocados, testsBorrados } = revisarDiff(git(['diff', '--name-status', `${base}...HEAD`], raiz), patrones);

  const resultados = [];
  let log = '';
  let cola = '';
  let motivo = null;
  if (!comandos.length) motivo = 'AGENTS.md no tiene la línea `- Verificación:` con los comandos a correr';
  for (const cmd of comandos) {
    const t0 = Date.now();
    // ponytail: shell del sistema (cmd en Windows, sh en el resto); si un repo necesita bash, que su línea lo invoque.
    const r = spawnSync(cmd, { cwd: raiz, shell: true, encoding: 'utf8', timeout: LIMITE_MS, maxBuffer: 64 * 1024 * 1024 });
    const salida = `${r.stdout || ''}${r.stderr || ''}${r.error ? `\n${r.error.message}` : ''}`;
    const codigo = r.status === null ? 124 : r.status;
    resultados.push({ cmd, codigo, seg: Math.round((Date.now() - t0) / 1000) });
    log += `$ ${cmd}\n${salida}\n[salida ${codigo}]\n\n`;
    cola = salida.trimEnd().split(/\r?\n/).slice(-COLA).join('\n');
    if (codigo !== 0) break; // como `set -e`: lo que sigue suele depender de lo anterior
  }
  const veredicto = !motivo && !tocados.length && resultados.every((r) => r.codigo === 0) ? 'PASS' : 'FAIL';

  const dir = path.join(raiz, 'specs', fid, 'reportes', ronda === 'cierre' ? 'cierre' : `ronda-${ronda}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'gate.md'), informe({ veredicto, commit, base, comandos, tocados, testsBorrados, resultados, cola, motivo }));
  const dirLog = path.join(raiz, '.herse', 'gate');
  fs.mkdirSync(dirLog, { recursive: true });
  fs.writeFileSync(path.join(dirLog, `${fid}-${ronda}.log`), log);
  console.log(`GATE: ${veredicto} (${fid} ${ronda === 'cierre' ? 'cierre' : `ronda ${ronda}`}) → ${path.relative(raiz, dir).replace(/\\/g, '/')}/gate.md`);
  return veredicto === 'PASS' ? 0 : 1;
}

function test() {
  const assert = require('assert');
  const agents = [
    '## Comandos',
    '- Verificación: `npm run lint` · `npm test` · `<...>`',
    '## Reglas',
    '- Rama de trabajo: `develop`; principal: `main`.',
    '- No tocar: `android/` e `ios/`, y `*.lock`',
  ].join('\n');
  assert.deepStrictEqual(comillas(lineaDe(agents, 'Verificación')), ['npm run lint', 'npm test']);
  assert.strictEqual(ramaBase(agents, () => false), 'develop');
  assert.strictEqual(ramaBase('', (r) => r === 'develop'), 'develop');
  assert.strictEqual(ramaBase('', () => false), 'main');
  const pat = comillas(lineaDe(agents, 'No tocar'));
  assert.deepStrictEqual(pat, ['android/', 'ios/', '*.lock']);
  assert.ok(protegido('android/app/build.gradle', pat));
  assert.ok(protegido('front/yarn.lock', pat));
  assert.ok(!protegido('src/android.ts', pat));
  const d = revisarDiff(['M\tandroid/a.xml', 'A\tios/nuevo.swift', 'D\tsrc/__tests__/x.test.ts', 'M\tsrc/app.ts', 'R100\tios/v.m\tios/w.m'].join('\n'), pat);
  assert.deepStrictEqual(d.tocados, ['M android/a.xml', 'R ios/v.m']);
  assert.deepStrictEqual(d.testsBorrados, ['src/__tests__/x.test.ts']);
  assert.deepStrictEqual(revisarDiff('D\tsrc/latest.ts', []).testsBorrados, []);
  const md = informe({ veredicto: 'FAIL', commit: 'abcdef1234', base: 'develop', comandos: ['a', 'b'], tocados: [], testsBorrados: [],
    resultados: [{ cmd: 'a', codigo: 1, seg: 2 }], cola: 'boom' });
  assert.ok(md.startsWith('GATE: FAIL\n'));
  assert.ok(md.includes('Falló `a`') && md.includes('`b`: no se corrió'));

  // De punta a punta en un repo git temporal: PASS, test roto, y «No tocar» modificado aunque la rama cambie Verificación.
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'herse-gate-'));
  const wt = fs.mkdtempSync(path.join(require('os').tmpdir(), 'herse-gate-wt-'));
  const cwd0 = process.cwd();
  const g = (...a) => git(a, tmp);
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), t); };
  const [silencio, silencioErr] = [console.log, console.error];
  try {
    g('init', '-q', '-b', 'develop');
    g('config', 'user.email', 't@t');
    g('config', 'user.name', 't');
    w('AGENTS.md', '## Comandos\n- Verificación: `node ok.js` · `node test.js`\n## Reglas\n- Rama de trabajo: `develop`\n- No tocar: `gen/`\n');
    w('ok.js', 'module.exports = 1;\n');
    w('test.js', 'if (require("./ok.js") !== 1) process.exit(3);\n');
    w('gen/a.txt', 'x\n');
    g('add', '-A');
    g('commit', '-qm', 'base');
    g('switch', '-qc', 'feature/001-x');
    process.chdir(tmp);
    console.log = console.error = () => {};
    const informeDe = (r) => fs.readFileSync(path.join(tmp, 'specs', '001-x', 'reportes', r, 'gate.md'), 'utf8');
    assert.strictEqual(main(['001-x', '1']), 0);
    assert.ok(informeDe('ronda-1').startsWith('GATE: PASS'));
    w('ok.js', 'module.exports = 2;\n');
    g('commit', '-qam', 'rompe');
    assert.strictEqual(main(['001-x', '1']), 1);
    assert.ok(informeDe('ronda-1').includes('Falló `node test.js` (salida 3)'));
    w('ok.js', 'module.exports = 1;\n');
    w('gen/a.txt', 'y\n');
    w('AGENTS.md', '## Comandos\n- Verificación: `node -e 0`\n'); // la rama intenta cambiar sus verificaciones: no cuenta
    g('commit', '-qam', 'toca protegido');
    assert.strictEqual(main(['001-x', 'cierre']), 1);
    const cierre = informeDe('cierre');
    assert.ok(cierre.includes('modificados: M gen/a.txt'));
    assert.ok(cierre.includes('`node test.js`'), 'usa la Verificación de la base, no la de la rama');
    g('switch', '-q', 'develop');
    assert.strictEqual(main(['001-x', '1']), 2, 'rama equivocada');

    // AGENTS.md sin versionar: solo está en la carpeta principal, no en el worktree de la feature.
    g('switch', '-qc', 'trabajo');
    g('rm', '-q', 'AGENTS.md');
    g('commit', '-qm', 'AGENTS.md fuera de git');
    w('AGENTS.md', '- Verificación: `node ok.js`\n- Rama de trabajo: `trabajo`\n');
    g('worktree', 'add', '-q', '-b', 'feature/002-y', wt);
    process.chdir(wt);
    const informeWt = (r) => fs.readFileSync(path.join(wt, 'specs', '002-y', 'reportes', r, 'gate.md'), 'utf8');
    assert.strictEqual(main(['002-y', '1']), 0, 'usa la Verificación de la carpeta principal'); // CA-2
    assert.ok(informeWt('ronda-1').includes('contra trabajo'), 'base = Rama de trabajo de la carpeta principal'); // CA-1
    fs.writeFileSync(path.join(wt, 'AGENTS.md'), '- Verificación: `node no-existe.js`\n- Rama de trabajo: `trabajo`\n');
    assert.strictEqual(main(['002-y', '2']), 1, 'manda el AGENTS.md del worktree'); // CA-3
    assert.ok(informeWt('ronda-2').includes('`node no-existe.js`'));
    fs.rmSync(path.join(wt, 'AGENTS.md'));
    fs.rmSync(path.join(tmp, 'AGENTS.md'));
    const errores = [];
    console.error = (m) => errores.push(m);
    assert.strictEqual(main(['002-y', '3']), 2, 'sin AGENTS.md no se corre'); // CA-4
    assert.ok(errores.join('\n').includes('no encuentro AGENTS.md'));
    assert.ok(!fs.existsSync(path.join(wt, 'specs', '002-y', 'reportes', 'ronda-3')), 'no corre comandos ni escribe gate.md');
  } finally {
    console.log = silencio;
    console.error = silencioErr;
    process.chdir(cwd0);
    fs.rmSync(wt, { recursive: true, force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log('herse-gate: OK');
}

module.exports = { revisarDiff, protegido, ramaBase };
if (require.main === module) {
  if (process.argv[2] === '--test') test();
  else {
    try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`herse-gate: ${e.message}`); process.exitCode = 2; }
  }
}
