---
description: Muestra en qué va Herse (etapa de cada feature, rondas, veredictos, memorias y últimas acciones).
---

No modifiques nada. Muestra:

1. Corre `node "${CLAUDE_PLUGIN_ROOT}/bin/herse-board.js" sync` y luego `... ver`. Por cada feature: etapa (spec → plan → build → review → approve → merged | needs-human), tareas hechas/total, y la tabla de veredictos de cada ronda.
2. La salida de `node "${CLAUDE_PLUGIN_ROOT}/bin/herse-mem.js" contexto`.
3. Si existe `.herse/events.jsonl`, sus últimas 10 líneas resumidas (agente, herramienta, objetivo).
