# Features en paralelo — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que varias consolas de Herse trabajen features distintas del mismo repo sin pisarse: cada una en su worktree, con un registro compartido, consulta cuando se cruzan e integración por turnos.

**Architecture:** Un script nuevo `bin/herse-coord.js` (Node, sin dependencias, como los demás `bin/`) maneja el registro en `<raíz>/.herse/`: reservas de número, features activas con sus módulos, cruces y turno de integración. `herse-board sync` aprende a leer las specs dentro de los worktrees de features. El resto es texto de instrucciones para Herse y sus roles.

**Tech Stack:** Node 24 (fs, path, child_process), git, Claude Code (`claude --bg`, `claude agents --json`, `SendMessage`, `EnterWorktree`).

**Spec:** `docs/superpowers/specs/2026-12-06-features-en-paralelo-design.md`

## Global Constraints

- Sin dependencias npm; tests como `--test` dentro de cada script (patrón del repo).
- Máximo **3** features activas.
- Worktree de feature: `.claude/worktrees/feature-<NNN>-<slug>`, rama `feature/<NNN>-<slug>`. Nombre de consola: `herse-<NNN>-<slug>`.
- La carpeta principal del proyecto queda en la rama base; solo ahí se integra.
- Puerto de la app por feature: `<Puerto de la app> + (NNN mod 50)`.
- Lock vencido: su consola no aparece en `claude agents --json`, o (si ese comando falla) tiene más de 3 h.
- Commits `tipo(ámbito): qué (ID)` + cuerpo, **sin Co-Authored-By**. Nunca push.

## Review Focus

1. Dos consolas reservan número a la vez → números distintos (test con dos reservas seguidas sobre el mismo estado).
2. Un lock de integración de una consola muerta no deja a las demás esperando para siempre (test de lock vencido).
3. Módulos escritos distinto (`src\Clientes\`, `` `src/clientes` ``, `src/clientes/x.ts`) se reconocen como el mismo módulo (test de normalización y prefijo).
4. `sync` desde un worktree de feature ve la feature aunque la carpeta principal no la tenga (test con worktree falso).
5. `soltar` de una feature que no tiene el turno no libera el turno ajeno (test).

---

### Task 1: Comprobar que la consola principal puede trabajar en su worktree

**Files:** ninguno (prueba en herse-panel con worktree y rama desechables).

- [ ] **Step 1:** En herse-panel: `git worktree add .claude/worktrees/feature-999-prueba -b feature/999-prueba develop` y un commit marcador.
- [ ] **Step 2:** Abrir desde la carpeta principal `claude --bg -n herse-prueba-enter --model haiku --permission-mode auto --settings '{"worktree":{"baseRef":"head"}}' "<usa EnterWorktree con path a ese worktree, luego un subagente con isolation worktree que haga git log -1 y ls del marcador; manda el resultado a jerso-f0>"`.
- [ ] **Step 3:** Esperado: el subagente ve el commit marcador. Si no → plan B del diseño (la principal abre una consola también para su propia feature) y se ajustan los textos de la Task 4.
- [ ] **Step 4:** Limpiar: detener la sesión, `git worktree remove`, dejar anotado borrar la rama.

### Task 2: `bin/herse-coord.js` — registro, reservas, cruces y turno

**Files:**
- Create: `bin/herse-coord.js`
- Modify: `bin/herse-board.js` (exportar `raizProyecto`)

**Interfaces:**
- Produces (exportados y CLI):
  - `reservar(raiz, slug, consola) -> fid` (`"006-exportar"`); escribe `.herse/activas/<fid>.json`. CLI: `herse-coord reservar <slug> [consola]` imprime el fid.
  - `actualizar(raiz, fid, campos) -> objeto`. CLI: `herse-coord actualizar <fid> clave=valor ...` (`espera=-` borra).
  - `ocupar(raiz, fid, modulos[])`. CLI: `herse-coord ocupar <fid> <módulo>...`
  - `normalizar(modulo) -> string` (minúsculas, `\`→`/`, sin backticks ni espacios extremos).
  - `cruces(raiz, fid) -> { nivel: 'ninguno'|'leve'|'fuerte', con: [{ feature, consola, nivel, comunes: string[] }] }`. CLI imprime una línea por cruce y el nivel.
  - `tomarTurno(raiz, fid, consola, vivas: string[]|null, ahora=Date.now()) -> { ok: boolean, dueno: object|null }`; `soltarTurno(raiz, fid) -> boolean`. CLI: `herse-coord turno tomar|soltar <fid>` (vivas = nombres de `claude agents --json`; null si falla).
  - `esperan(raiz, fid) -> [{feature, consola}]` (activas con `espera === fid`). CLI igual.
  - `activas(raiz) -> object[]`. CLI imprime tabla `fid · etapa · consola · espera`.
  - `terminar(raiz, fid)`: borra `activas/<fid>.json` y `reservas/<NNN>`.

- [ ] **Step 1: Tests en `test()`** (tmp con `specs/001-a/` y `specs/004-b/`):
  - `reservar(tmp,'x','c1')` → `'005-x'`; otra `reservar(tmp,'y','c2')` → `'006-y'` (Review Focus 1); un `reservas/007` existente hace que la siguiente sea `008`.
  - `normalizar(' \`SRC\\Clientes\\\` ')` → `'src/clientes/'`.
  - Cruces: A ocupa `['src/clientes/', 'tabla: clientes', 'package.json']`; B `['src/clientes/form.ts']` → fuerte (prefijo); C `['package.json']` → leve; D `['src/pagos/']` → ninguno; `cruces(A).nivel === 'fuerte'` y lista B y C.
  - Turno: A toma → ok; B toma con vivas `['c1']` → no ok, dueño A; `soltarTurno(B)` → false y sigue de A (Review Focus 5); B toma con vivas `[]` → ok (vencido, Review Focus 2); con vivas `null` y lock de 4 h → ok; con vivas `null` y lock de 1 h → no.
  - `esperan`: B con `espera='005-x'` aparece en `esperan(tmp,'005-x')`.
  - `terminar` borra activa y reserva.
- [ ] **Step 2:** `node bin/herse-coord.js --test` → falla (no existe).
- [ ] **Step 3:** Implementar. Siguiente número = máx(NNN de `specs/*`, ramas `feature/NNN-*` vía `git branch --list`, `reservas/*`, `activas/*`) + 1, reservado con `fs.openSync(.., 'wx')`; si `EEXIST`, probar el siguiente. Leve = todos los comunes coinciden con `COMUNES = /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|go\.(mod|sum)|routes?\.[a-z]+|router\.[a-z]+|index\.[a-z]+)$|(^|\/)(i18n|locales?)(\/|$)/`; fuerte = igualdad o prefijo de carpeta en algo no común. Raíz = `raizProyecto(process.cwd())` de herse-board.
- [ ] **Step 4:** `node bin/herse-coord.js --test` → `herse-coord: OK`; `node bin/herse-board.js --test` → OK.
- [ ] **Step 5:** Commit `feat(herse): registro de features en paralelo (herse-coord)`.

### Task 3: `herse-board sync` ve las features de los worktrees

**Files:** Modify `bin/herse-board.js` (`sync`, `test`).

**Interfaces:** Consumes nada nuevo. `sync(raiz)` además recorre `<raiz>/.claude/worktrees/feature-*/specs/<id>/` y usa esa versión (más fresca) para ese id.

- [ ] **Step 1: Test:** tmp sin `specs/005-x` pero con `.claude/worktrees/feature-005-x/specs/005-x/SPEC.md` → `sync(tmp)` lista `005-x` en etapa `plan`; si la principal también tiene `specs/005-x` sin SPEC, gana la del worktree (Review Focus 4).
- [ ] **Step 2:** Correr → falla.
- [ ] **Step 3:** Implementar: `feature(dirWorktree, id, …)` para esos ids; `sync` devuelve null solo si no hay `specs/` ni worktrees de feature.
- [ ] **Step 4:** `--test` → OK.
- [ ] **Step 5:** Commit `feat(herse): el tablero ve las features de cada worktree`.

### Task 4: Instrucciones de Herse y de los roles

**Files:**
- Modify: `commands/herse.md` (paso 1, paso 2, paso 6, nueva sección «Varias features a la vez»), `agents/product-owner.md`, `agents/arquitecto.md`, `agents/devops.md`, `habilidades/devops/SKILL.md` si repite el cierre, `templates/PLAN.md`, `templates/AGENTS.md`, `commands/estado.md`, `docs/como-funciona.md`, `mejoras/registro.md` (M-19), corrección de nombres en el diseño (`herse-coord` en vez de `herse-board` para reservar/ocupar/cruces).

**Contenido que debe quedar (decisiones del diseño):**
- Paso 1: `herse-coord reservar <slug> <consola>` → fid; `git worktree add .claude/worktrees/feature-<fid> -b feature/<fid> <base>`; entrar con `EnterWorktree` (path) — o plan B de la Task 1; `herse-coord actualizar <fid> worktree=… rama=… etapa=spec`. Prompt del product-owner con las rutas de las SPEC activas (`herse-coord activas`); si responde `SOLAPA CON <NNN>` o `DEPENDE DE <NNN>`, sumar como feedback a esa feature o poner en cola.
- Paso 2: después del PLAN, `herse-coord ocupar <fid> <módulos de «## Módulos que toca»>` y `herse-coord cruces <fid>`; fuerte → `SendMessage` a la consola de la otra («voy a tocar X para Y; ¿qué cambias tú ahí?»), con la respuesta el arquitecto ajusta PLAN o se marca `espera=<otra>` y se termina el turno «esperando a <otra>».
- Paso 6: `herse-coord turno tomar <fid>`; si no, terminar turno «esperando turno de integración» y `SendMessage notify_when_idle` a la consola dueña. Devops integra en la carpeta principal con `git -C <raíz>` (sin `cd &&`), comprobando que esté limpia y en la base. Después `turno soltar`, avisar a la principal y a cada una de `herse-coord esperan <fid>`, `herse-coord terminar <fid>`.
- Al recibir «<NNN> integrada»: traer la base a la feature (`git merge <base>`), volver a correr `cruces`, `actualizar espera=-` y replanificar si estaba esperando.
- Sección «Varias features a la vez»: criterio para abrir consola (chico → cola; 3 activas → cola; solapa → feedback o cola; si no, abrir con `claude --bg -n herse-<fid> --agent herse:herse --permission-mode <el actual> "<encargo> (eres consola de feature de <principal>)"` desde el worktree ya creado); revisar `claude logs <id>` por diálogos de arranque; cola en `.herse/cola.md`; preguntas de arranque de otra consola → avisar al usuario; puerto por feature; una línea al usuario por consola abierta y por feature terminada.
- `agents/product-owner.md`: leer SPEC activas; `SOLAPA CON`/`DEPENDE DE` en la respuesta.
- `agents/arquitecto.md` + `templates/PLAN.md`: sección `## Módulos que toca` (carpetas/archivos, `tabla: <x>`, `contrato: <método ruta>`).
- `agents/devops.md`: cerrar en la carpeta principal con `git -C`; limpiar worktrees `feature-*` integrados cuya consola no esté viva.
- `templates/AGENTS.md`: `- Puerto de la app: <n>` (opcional).
- `commands/estado.md`: incluir `herse-coord activas`.

- [ ] **Step 1:** Editar los archivos.
- [ ] **Step 2:** Verificar: `grep -c "herse-coord" commands/herse.md` ≥ 6; todas las pruebas `--test` OK.
- [ ] **Step 3:** Commit `feat(herse): varias features a la vez, una consola por feature (M-19)`.

### Task 5: Prueba de punta a punta con dos consolas

**Files:** ninguno (repo de prueba dentro de herse-panel o uno nuevo de confianza).

- [ ] **Step 1:** Con dos consolas Haiku simuladas (sin construir features reales): A reserva y ocupa `src/clientes/`; B reserva, ocupa `src/clientes/form.ts`, corre `cruces` → fuerte, manda la consulta a A por `SendMessage` y A contesta.
- [ ] **Step 2:** A toma el turno; B intenta y espera; A suelta y avisa a B (`esperan`).
- [ ] **Step 3:** Limpiar sesiones, worktrees y `.herse/activas`.
