# Cómo funciona Herse

Para quien quiera contribuir o entender las piezas internas.

## Flujo

```
/herse:herse "quiero X"
  → product-owner: SPEC.md             (lo ambiguo va a «Supuestos»; --revisar-spec para aprobarla)
  → arquitecto:    PLAN.md + TASKS.md  (+ dba / ux-ui en modo diseño si aplica)
  → backend / frontend en paralelo     (1 worktree por agente, 1 commit por tarea)
  → RONDA N: devops integra · se levanta la app · qa + reviewer (+ seguridad, + ux-ui) en paralelo
      cada uno escribe reportes/ronda-N/<rol>.md con «VERDICT: PASS|CHANGES»
      CHANGES → se reanuda al mismo dev (máx. 3 rondas → tech-lead → usuario)
  → approver: decision.md «APPROVE|ESCALATE»
  → devops: con APPROVE integra en la rama de trabajo (local; «Merge automático: no» en AGENTS.md lo evita)
  → retro: aprendizajes a memoria; mejoras de Herse solo propuestas (mejoras/registro.md)
  → reporte con rondas, decisión y «Decisiones que tomé por ti»
```

## Roles

| Núcleo | Segunda ola |
|---|---|
| product-owner, arquitecto, backend, frontend, qa, reviewer, approver, devops | tech-lead, ux-ui, dba, seguridad |

Herse (`/herse:herse` o `agents/herse.md`) es la jefa de proyecto: corre en la sesión principal y no escribe código. Las definiciones están en `agents/`; los comandos en `commands/`.

## Habilidades por rol

Cada rol tiene la suya en `habilidades/<rol>/SKILL.md`: cómo hacer bien su trabajo dentro del flujo. Solo la carga su rol, así que no aparecen en la lista de skills ni dependen de otros plugins. Arquitecto, backend, frontend y tech-lead usan Context7 (si está conectado) para la documentación actual de cada librería. Están inspiradas en skills abiertas (addyosmani/agent-skills, ponytail, frontend-design), con texto propio y crédito al pie.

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

Los agentes no cargan la memoria, la consultan: al iniciar o tras compactar, un hook inyecta un índice de ~200 tokens (feature activa + últimas 5 memorias). El detalle se pide con `herse-mem buscar`. Cada memoria tiene un máximo de 500 caracteres.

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
| SubagentStop | log + `herse-board sync` |
| Stop | log + `herse-board sync` + `herse-mem verificar` (no deja terminar si hay tareas hechas sin resumen en memoria) |

## Consola `herse`

La función de PowerShell del README define `HERSE_SESION=1` (el log atribuye la sesión a `herse`, no a `sesion`) y `HERSE_HOME` (ruta del plugin, que `agents/herse.md` usa para leer `commands/herse.md`).

## Tokens por proyecto

Claude Code guarda los transcripts por carpeta, y Herse Panel calcula tokens y costo de cada proyecto a partir de ellos: lanza Herse desde la carpeta del proyecto, no desde la de Herse.

## Desarrollo local

- Probar sin instalar: `claude --plugin-dir <ruta-a-herse>`
- Instalar desde una copia local: `/plugin marketplace add <ruta-a-herse>` y luego `/plugin install herse@herse-local`

## Verificar

```
node hooks/log-event.js --test
node bin/herse-mem.js --test
node bin/herse-board.js --test
```
