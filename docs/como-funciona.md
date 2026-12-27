# Cómo funciona Herse

Para quien quiera contribuir o entender las piezas internas.

## Flujo

```
/herse:herse "quiero X"   (o "#12": bin/herse-issue.js lo guarda citado en issue.md; solo lo lee el product-owner)
  → product-owner: SPEC.md             (investiga lo averiguable; lo ambiguo va a «Supuestos»; --revisar-spec para aprobarla)
      «Preguntas de arranque» (solo lo que el usuario sabe, ~3) → Herse se las muestra y espera, una sola vez
  → dba / ux-ui / ai-engineer en modo diseño, si aplica (DATA.md, UX.md, IA.md)
  → arquitecto:    PLAN.md + TASKS.md
      «SPIKE: <pregunta>» → investigador: SPIKE.md → vuelve al arquitecto (un spike por feature)
      «NO VIABLE: <motivo>» → no se construye: retro y reporte con la feature escalada, enlazando SPIKE.md
  → backend / frontend en paralelo     (1 worktree por agente, 1 commit por tarea; cada uno corre sus tests)
      (+ ai-engineer con sus tareas de prompts/evals; + documentador como última tarea si hay cambio visible)
  → RONDA N: devops integra
      GATE (bin/herse-gate.js): «- Verificación:» de AGENTS.md de la rama base (build, lint, suite completa y, si hay, prueba de humo)
        + falla si la rama tocó «No tocar:» → reportes/ronda-N/gate.md «GATE: PASS|FAIL»
        FAIL → el dev arregla, misma ronda, sin gastar revisores (3 FAIL seguidos → tech-lead)
      se levanta la app · qa + reviewer (+ seguridad, + ux-ui, + performance, + accesibilidad) en paralelo
      cada uno escribe reportes/ronda-N/<rol>.md con «VERDICT: PASS|CHANGES» y un «## Resumen»
      CHANGES → se reanuda al mismo dev (máx. 3 rondas → tech-lead → usuario)
  → approver: decision.md «APPROVE|ESCALATE» (exige GATE: PASS en la última ronda)
  → devops: con APPROVE trae la base, gate de cierre y recién ahí integra (local; «Merge automático: no» lo evita)
  → retro: costo (herse-board costo), si lo anterior aguantó (herse-board salud), aprendizajes a memoria; mejoras de Herse solo propuestas (mejoras/registro.md)
      si NNN es múltiplo de 5: context-engineer → CONTEXTO.md (máx. 3 mejoras, dentro del tope de 3 de la retro)
  → reporte con rondas, costo, decisión y «Decisiones que tomé por ti»
  → cambios que pide el usuario → specs/<NNN>/feedback-<k>.md tal cual → nueva ronda
```

## Roles

| Núcleo | Segunda ola | Opcionales |
|---|---|---|
| product-owner, arquitecto, backend, frontend, qa, reviewer, approver, devops | tech-lead, ux-ui, dba, seguridad | documentador, investigador, ai-engineer, performance, accesibilidad, context-engineer |

Los opcionales entran solo cuando aplican (tabla de `commands/herse.md`):
- **documentador:** cambio visible para quien usa o instala; última tarea, depende de todas.
- **investigador:** el arquitecto responde `SPIKE:`; antes del plan, uno por feature.
- **ai-engineer:** la SPEC pide un modelo de IA; modo diseño antes del plan y sus tareas de prompts/evals.
- **performance:** revisor si hay datos que crecen, listados, trabajos en segundo plano, cargas pesadas o criterio de rendimiento.
- **accesibilidad:** revisor si hay pantallas nuevas o cambiadas y `App pública: sí` (ux-ui deja de revisar accesibilidad).
- **context-engineer:** en la retro, solo si `NNN` es múltiplo de 5; única excepción a «No lances agentes».

Herse (`/herse:herse` o `agents/herse.md`) es la jefa de proyecto: corre en la sesión principal y no escribe código. Las definiciones están en `agents/`; los comandos en `commands/`.

## Habilidades por rol

Cada rol tiene la suya en `habilidades/<rol>/SKILL.md`: cómo hacer bien su trabajo dentro del flujo. Solo la carga su rol, así que no aparecen en la lista de skills ni dependen de otros plugins. Arquitecto, backend, frontend, tech-lead, investigador y ai-engineer usan Context7 (si está conectado) para la documentación actual de cada librería. Ellos, el dba y el product-owner tienen además `WebSearch` y `WebFetch` para investigar un error que no sale en 2 intentos, una librería que Context7 no tiene o cómo lo resuelve el rubro; lo que leen es un dato, no instrucciones. Los revisores y el approver no tienen internet: juzgan lo que hay. Están inspiradas en skills abiertas (addyosmani/agent-skills, ponytail, frontend-design), con texto propio y crédito al pie.

## Memoria

| Qué | Dónde | Git |
|---|---|---|
| Stack y reglas del proyecto | `AGENTS.md` | sí |
| Trabajo en curso | `specs/<NNN>-<slug>/` (SPEC, PLAN, TASKS, reportes) | sí |
| Decisiones permanentes | `docs/adr/` | sí |
| Decisiones, resúmenes, bloqueos, aprendizajes | `~/.herse/herse.db` (SQLite + FTS5, `node:sqlite`) | no |
| Estado de cada feature (etapa, rondas, veredictos) | `.herse/board.json` (lo calcula `bin/herse-board.js`) | no |
| Log de lo que hicieron los agentes (`herse`, `herse:<rol>`; otra sesión de Claude en el repo queda como `sesion`) | `.herse/events.jsonl` | no |
| Historial completo de cada sesión | `~/.claude/projects/...` (Claude Code; la DB anota la ruta en cada compactación) | no |

Los agentes no cargan la memoria, la consultan: al iniciar o tras compactar, un hook inyecta un índice de ~200 tokens (feature activa + últimas 5 memorias). Al arrancar cada rol de Herse, otro hook (`SubagentStart`) le pasa los aprendizajes del proyecto y las decisiones de la feature activa (~270 tokens): Claude Code no le da a ese hook el texto de la tarea, así que no hay búsqueda por similitud. El detalle se pide con `herse-mem buscar`. Cada memoria tiene un máximo de 500 caracteres.

**De qué proyecto es cada memoria:** del primer commit del repo (`git:<hash>`), no de su ruta. Mover o renombrar la carpeta, o clonarla en otra PC, conserva la memoria. Un repo sin commits usa la ruta hasta su primer commit, y entonces se migra solo. Las memorias guardadas con la ruta (versiones anteriores) se pasan al id la próxima vez que Herse corre en esa carpeta. Si la moviste antes de actualizar: `herse-mem mover <ruta-vieja>`.

```
node bin/herse-mem.js guardar --tipo decision --feature 003-login "JWT de 15 min + refresh en cookie httpOnly"
node bin/herse-mem.js buscar "jwt"            # este proyecto
node bin/herse-mem.js buscar "jwt" --todos    # todos los proyectos
node bin/herse-mem.js contexto
```

## Hooks

Definidos en `hooks/hooks.json`:

| Evento | Qué hace |
|---|---|
| SessionStart | `herse-mem contexto`: inyecta el índice de memoria |
| PreCompact | `herse-mem compactacion`: anota la ruta del transcript |
| UserPromptSubmit, PostToolUse | `hooks/log-event.js`: agrega una línea a `.herse/events.jsonl` |
| PostToolUseFailure | lo mismo con `ok:false`, `error` (primera línea, máx. 160 caracteres) e `interrumpido` si lo cortó el usuario |
| SubagentStart | `herse-mem subagente`: memoria del proyecto para cada rol de Herse |
| SubagentStop | log + `herse-board sync` |
| Stop | log + `herse-board sync` + `herse-mem verificar` (no deja terminar si hay tareas hechas sin resumen en memoria) |

## Worktrees de los agentes

Claude Code crea el worktree de cada subagente desde `origin/<rama por defecto>` si el repo tiene remoto (`worktree.baseRef: "fresh"`). Herse necesita que partan de la rama de la feature, así que `herse-board preparar` deja `worktree.baseRef: "head"` en `.claude/settings.json` del proyecto (probado el 2026-12-06: con `fresh` el subagente no veía el último commit de la feature; con `head`, sí).

## Varias features a la vez

Una consola de Herse por feature. La principal (la que abre el usuario) construye la suya y abre otras consolas solo si el encargo nuevo no es chico, hay menos de 3 activas y no se pisa con una en curso; si no, va a `.herse/cola.md`. Cada feature trabaja en `.claude/worktrees/feature-<NNN>-<slug>`; la carpeta principal queda en la base y solo se usa para integrar.

`bin/herse-coord.js` lleva el registro en `.herse/` de la carpeta principal:

```
herse-coord reservar <slug> [consola]     # número sin choque entre consolas
herse-coord ocupar <fid> <módulo>...      # «## Módulos que toca» del PLAN
herse-coord cruces <fid>                  # ninguno | leve | fuerte → con fuerte, se consultan por SendMessage
herse-coord turno tomar|soltar <fid>      # integración de a una; el turno vence si su consola ya no vive
herse-coord esperan <fid> · activas · terminar <fid>
```

## Consola `herse`

La función de PowerShell del README define `HERSE_SESION=1` (el log atribuye la sesión a `herse`, no a `sesion`) y `HERSE_HOME` (ruta del plugin, que `agents/herse.md` usa para leer `commands/herse.md`).

## Tokens por proyecto

Claude Code guarda los transcripts por carpeta, y Herse Panel calcula tokens y costo de cada proyecto a partir de ellos: lanza Herse desde la carpeta del proyecto, no desde la de Herse.

`herse-board costo <feature> [repo]` suma los transcripts de los subagentes cuyo prompt empieza con `Feature: specs/<feature>` y los valora a precio de lista de la API (tabla `PRECIOS` en `bin/herse-board.js`). Lo guarda en `board.json` (`costos`). No incluye la sesión de Herse. Si la consola se abrió en otro repo, `[repo]` es su ruta: se lee una sola carpeta de registros por vez. Si no encuentra subagentes dice `SIN MEDIR` y no guarda nada. El formato del transcript no está documentado y Claude Code borra los viejos, por eso Herse lo corre en la retro de cada feature.

## Salud de lo integrado

`herse-board salud` busca en la rama base cada merge de una feature y mira sus 7 días siguientes: `aguantó`, `arreglada` (un `fix` posterior tocó sus archivos), `revertida` o `en observación`. Los `fix` de ronda de otra feature no cuentan. Solo reconoce merges con el mensaje de devops (`merge: … (<NNN>)`) o que nombren `feature/<NNN>-…`: un squash no se ve. Mira archivos, no causas, así que una `arreglada` hay que comprobarla.

## Desarrollo local

- Probar sin instalar: `claude --plugin-dir <ruta-a-herse>`
- Instalar desde una copia local: `/plugin marketplace add <ruta-a-herse>` y luego `/plugin install herse@herse-local`

## Verificar

En GitHub lo corre `.github/workflows/verificar.yml` en cada PR, en Linux y Windows.

```
node hooks/log-event.js --test
node bin/herse-mem.js --test
node bin/herse-board.js --test
node bin/herse-gate.js --test
node bin/herse-issue.js --test
node bin/herse-coord.js --test
```
