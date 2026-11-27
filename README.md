# Herse

> *Herse: la que hace realidad el encargo de Hermes.*

Nombre completo de su autor, Hubert Jerson: "la mente brillante que es peregrina". En el mito, Herse es la amada de Hermes, el mensajero y peregrino. Tú traes el encargo, Herse lo hace realidad.

Equipo multiagente **spec-driven** para Claude Code. Le dices qué quieres; Herse escribe la spec, delega a roles especializados (en paralelo cuando se puede), verifica con QA y review, integra y te entrega un PR.

## Flujo

```
/herse "quiero X"
  → product-owner: SPEC.md            (decide lo ambiguo → «Supuestos»; --revisar-spec para aprobarla)
  → arquitecto:    PLAN.md + TASKS.md   (+ dba / ux-ui en modo diseño si aplica)
  → backend / frontend en paralelo (1 worktree por agente, 1 commit por tarea)
  → RONDA N: devops integra · la app se levanta · qa + reviewer (+ seguridad, + ux-ui) EN PARALELO
      cada uno escribe reportes/ronda-N/<rol>.md con «VERDICT: PASS|CHANGES» · se espera a todos
      CHANGES → se REANUDA al mismo dev (máx. 3 rondas → tech-lead → tú)
  → approver: decision.md «APPROVE|ESCALATE» según criterios y riesgo
  → devops: con APPROVE integra en la rama de trabajo (local; «Merge automático: no» lo evita), limpia worktrees
  → retro (siempre, en silencio): aprendizajes del proyecto a memoria; mejoras de Herse solo propuestas (mejoras/registro.md)
  → reporte con rondas, decisión y «Decisiones que tomé por ti»   ✋ único punto donde apruebas
```

## Roles

| Núcleo | Segunda ola |
|---|---|
| product-owner, arquitecto, backend, frontend, qa, reviewer, approver, devops | tech-lead, ux-ui, dba, seguridad |

Herse (el comando `/herse`) es la jefa de proyecto: corre en tu sesión principal y no escribe código.

## Habilidades por rol

Cada rol tiene su propia habilidad en `habilidades/<rol>/SKILL.md` (formato de skill): cómo hacer bien su trabajo, adaptado al flujo de Herse. Solo la carga su rol, así que no aparecen en tu lista de skills ni dependen de otros plugins. Los 12 roles tienen la suya. Arquitecto, backend, frontend y tech-lead además usan Context7 (si está conectado) para consultar la documentación actual de cada librería. Están inspiradas en skills abiertas (addyosmani/agent-skills, ponytail, frontend-design), con texto propio y el crédito al pie de cada una.

## Instalar

Desde GitHub:

```
/plugin marketplace add Hubertjerson/herse
/plugin install herse@herse-local
```

Desde una copia local: `/plugin marketplace add <ruta-a-herse>`, y luego el mismo `install`.
Para probar sin instalar: `claude --plugin-dir <ruta-a-herse>`.

Requisitos: Claude Code y Node 24 o superior (la memoria usa `node:sqlite`). Para que QA y UX/UI prueben la app en el navegador, la extensión Claude in Chrome.

**Lanza `/herse:herse` desde la carpeta del proyecto**, no desde la de Herse. Claude Code guarda los transcripts por carpeta, y el panel calcula los tokens y el costo de cada proyecto a partir de ellos.

## Usar

**Modo consola Herse (recomendado):** agrega a tu perfil de PowerShell la función `herse` (ver más abajo). En la carpeta del proyecto, `herse` abre Claude Code con Herse como agente principal: todo lo que escribas en esa consola lo atiende Herse hasta cerrarla. `herse "quiero X"` además lanza el encargo. Para Claude sin Herse, usa `claude`.

```powershell
function herse {
    $env:HERSE_SESION = '1'; $env:HERSE_HOME = '<ruta-a-herse>'
    try { claude --agent herse:herse @args }
    finally { Remove-Item Env:HERSE_SESION, Env:HERSE_HOME -ErrorAction SilentlyContinue }
}
```

Con el comando de barra:

```
/herse:iniciar-proyecto        # una vez por repo: crea AGENTS.md, specs/, docs/adr/
/herse "quiero un login con Google"
/herse:estado                  # en qué va todo
```

## Memoria

| Qué | Dónde | Git |
|---|---|---|
| Stack y reglas del proyecto | `AGENTS.md` | ✅ |
| Trabajo en curso | `specs/<NNN>-<slug>/` (SPEC, PLAN, TASKS, reportes) | ✅ |
| Decisiones permanentes | `docs/adr/` | ✅ |
| Decisiones, resúmenes, bloqueos, aprendizajes | `~/.herse/herse.db` (SQLite + búsqueda FTS5) | ❌ |
| Estado de cada feature (etapa, rondas, veredictos), lo lee el panel | `.herse/board.json` (lo calcula `bin/herse-board.js`) | ❌ |
| Log de todo lo que hicieron los agentes (`herse`, `herse:<rol>`; otra sesión de Claude abierta en el repo queda como `sesion`) | `.herse/events.jsonl` | ❌ |
| Historial completo de cada sesión | `~/.claude/projects/...` (lo guarda Claude Code; la DB anota la ruta en cada compactación) | ❌ |

**Para no gastar tokens:** los agentes no cargan la memoria, la consultan. Al iniciar o tras compactar, un hook inyecta un índice de ~200 tokens (feature activa + últimas 5 memorias). El detalle se pide con `herse-mem buscar`, que devuelve fragmentos cortos con su fuente. Cada memoria tiene un máximo de 500 caracteres.

```
node bin/herse-mem.js guardar --tipo decision --feature 003-login "JWT de 15 min + refresh en cookie httpOnly"
node bin/herse-mem.js buscar "jwt"            # este proyecto
node bin/herse-mem.js buscar "jwt" --todos    # todos tus proyectos
node bin/herse-mem.js contexto
```

Ni el log ni la DB guardan código: solo resúmenes y metadatos, para que nada de un proyecto o empresa se filtre a otro.

## Verificar

```
node hooks/log-event.js --test
node bin/herse-mem.js --test
node bin/herse-board.js --test
```

## Licencia

MIT, ver [LICENSE](LICENSE).
