---
description: Prepara un repo para trabajar con Herse (AGENTS.md, specs/, .gitignore).
---

Prepara el repo actual para Herse:

1. Analiza el repo (archivos de build: package.json, pom.xml, *.csproj, etc.) para detectar stack, comandos de build, test y lint. Arma con ellos la línea `- Verificación:` (build, lint y la suite completa, sin modo watch) y comprueba que pasa en la rama de trabajo: si falla, dilo, porque el gate de Herse fallaría en cada feature.
2. Crea `AGENTS.md` a partir de `${CLAUDE_PLUGIN_ROOT}/templates/AGENTS.md` con lo detectado. Lo que no puedas detectar, márcalo `TODO` y pregúntalo al usuario.
3. Si no existe `CLAUDE.md`, créalo con una sola línea: `@AGENTS.md`. Si existe, añade esa línea al final.
4. Crea `specs/` y `docs/adr/` (con un `.gitkeep`).
5. Añade `.herse/` a `.gitignore`.
6. Corre `node "${CLAUDE_PLUGIN_ROOT}/bin/herse-board.js" preparar` (los worktrees de los agentes parten de la rama actual, no de `origin`).

No hagas commit. Muestra al usuario un resumen de lo creado.
