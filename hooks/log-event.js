#!/usr/bin/env node
// Registra cada evento de Claude Code en <proyecto>/.herse/events.jsonl.
// Solo actúa en repos preparados con Herse (que tienen specs/ o .herse/).
// Nombres de evento alineados con OpenTelemetry GenAI (execute_tool, invoke_agent).
const fs = require('fs');
const path = require('path');

// PostToolUseFailure: Claude Code no dispara PostToolUse cuando una herramienta falla; sin este evento los errores no existían en el log.
const OTEL = { PostToolUse: 'execute_tool', PostToolUseFailure: 'execute_tool', SubagentStop: 'invoke_agent', UserPromptSubmit: 'user_prompt', Stop: 'turn_end' };

// Del error guardamos solo la primera línea, corta: basta para saber qué falló sin copiar salidas largas.
const errorCorto = (e) => (e ? String(e).trim().split(/\r?\n/)[0].slice(0, 160) : undefined);

// No guardamos contenidos (pueden tener secretos o código de la empresa): solo un resumen corto.
function resumen(input = {}) {
  const v = input.file_path || input.command || input.pattern || input.subagent_type || input.description || '';
  return String(v).slice(0, 200);
}

// La sesión principal solo es «herse» si lanzó /herse:herse; si no, es una sesión normal de Claude («sesion»).
const ES_HERSE = /^\s*\/herse(:herse)?(\s|$)/;
function esSesionHerse(dirHerse, h) {
  if (process.env.HERSE_SESION === '1') return true; // consola abierta con el comando `herse`
  const f = path.join(dirHerse, 'sesiones-herse.txt');
  if (h.hook_event_name === 'UserPromptSubmit' && ES_HERSE.test(h.prompt || '')) fs.appendFileSync(f, h.session_id + '\n');
  try { return fs.readFileSync(f, 'utf8').split('\n').includes(h.session_id); } catch { return false; }
}

function toEvent(h, now = new Date(), herse = true) {
  return {
    ts: now.toISOString(),
    event: OTEL[h.hook_event_name] || h.hook_event_name,
    session: h.session_id,
    agent: (h.agent_type === 'herse:herse' ? 'herse' : h.agent_type) || h.subagent_type || (herse ? 'herse' : 'sesion'),
    tool: h.tool_name,
    target: resumen(h.tool_input),
    ok: h.hook_event_name === 'PostToolUseFailure' || (h.tool_response && h.tool_response.is_error) ? false : undefined,
    error: h.hook_event_name === 'PostToolUseFailure' ? errorCorto(h.error) || 'error' : undefined,
    interrumpido: h.is_interrupt || undefined,
  };
}

// Los agentes en paralelo trabajan en <repo>/.claude/worktrees/<id>: su log va al repo principal.
function raizProyecto(cwd) {
  const p = cwd.replace(/\\/g, '/');
  const i = p.indexOf('/.claude/worktrees/');
  return i >= 0 ? p.slice(0, i) : cwd;
}

function main() {
  let raw = '';
  process.stdin.on('data', (c) => (raw += c));
  process.stdin.on('end', () => {
    try {
      const h = JSON.parse(raw);
      const cwd = raizProyecto(h.cwd || process.cwd());
      if (!fs.existsSync(path.join(cwd, 'specs')) && !fs.existsSync(path.join(cwd, '.herse'))) return;
      const dir = path.join(cwd, '.herse');
      fs.mkdirSync(dir, { recursive: true });
      const herse = h.agent_type || h.subagent_type ? true : esSesionHerse(dir, h);
      fs.appendFileSync(path.join(dir, 'events.jsonl'), JSON.stringify(toEvent(h, new Date(), herse)) + '\n');
    } catch {
      // Nunca bloquear al agente por un fallo de logging.
    }
  });
}

if (require.main === module) {
  if (process.argv[2] === '--test') {
    const assert = require('assert');
    delete process.env.HERSE_SESION; // la consola `herse` la define; el test parte sin ella
    const e = toEvent({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'Edit', tool_input: { file_path: 'a.ts', new_string: 'SECRETO' } });
    assert.strictEqual(e.event, 'execute_tool');
    assert.strictEqual(e.target, 'a.ts');
    assert.ok(!JSON.stringify(e).includes('SECRETO'), 'no debe guardar contenidos');
    assert.strictEqual(toEvent({ hook_event_name: 'SubagentStop' }).event, 'invoke_agent');
    const f = toEvent({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_input: { command: 'npm test' },
      error: 'Exit code 1\n' + 'salida larga '.repeat(100), is_interrupt: false });
    assert.strictEqual(f.event, 'execute_tool');
    assert.strictEqual(f.ok, false);
    assert.strictEqual(f.error, 'Exit code 1');
    assert.strictEqual(f.interrumpido, undefined);
    assert.strictEqual(toEvent({ hook_event_name: 'PostToolUse', tool_name: 'Edit' }).ok, undefined);
    assert.ok(errorCorto('x'.repeat(500)).length === 160);
    assert.strictEqual(resumen({ command: 'x'.repeat(500) }).length, 200);
    assert.strictEqual(raizProyecto('C:\\r\\Demo\\.claude\\worktrees\\agent-1'), 'C:/r/Demo');
    assert.strictEqual(raizProyecto('C:/r/Demo'), 'C:/r/Demo');
    assert.strictEqual(toEvent({ hook_event_name: 'Stop' }, new Date(), false).agent, 'sesion');
    assert.strictEqual(toEvent({ hook_event_name: 'Stop', agent_type: 'herse:qa' }, new Date(), false).agent, 'herse:qa');
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'le-'));
    assert.strictEqual(esSesionHerse(tmp, { hook_event_name: 'UserPromptSubmit', session_id: 'a', prompt: '/herse:estado' }), false);
    assert.strictEqual(esSesionHerse(tmp, { hook_event_name: 'UserPromptSubmit', session_id: 'b', prompt: '/herse:herse "x"' }), true);
    assert.strictEqual(esSesionHerse(tmp, { hook_event_name: 'PostToolUse', session_id: 'b' }), true);
    assert.strictEqual(esSesionHerse(tmp, { hook_event_name: 'PostToolUse', session_id: 'a' }), false);
    process.env.HERSE_SESION = '1';
    assert.strictEqual(esSesionHerse(tmp, { hook_event_name: 'PostToolUse', session_id: 'c' }), true);
    delete process.env.HERSE_SESION;
    assert.strictEqual(toEvent({ hook_event_name: 'Stop', agent_type: 'herse:herse' }).agent, 'herse');
    fs.rmSync(tmp, { recursive: true });
    console.log('log-event: OK');
  } else main();
}
