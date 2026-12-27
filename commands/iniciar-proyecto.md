---
description: Prepara un repo para trabajar con Herse (AGENTS.md, specs/, .gitignore).
---

Prepara el repo actual para Herse:

1. Analiza el repo (archivos de build: package.json, pom.xml, *.csproj, etc.) para detectar stack, comandos de build, test y lint. Arma con ellos la línea `- Verificación:` (build, lint y la suite completa, sin modo watch) y comprueba que pasa en la rama de trabajo: si falla, dilo, porque el gate de Herse fallaría en cada feature.
   - **Prueba de humo:** si el proyecto se puede levantar (web, API, escritorio, CLI) y `Verificación` solo tiene build, lint y tests, propón un último comando que arranque la app de verdad, recorra lo esencial (abre, responde, hace su acción principal) y termine solo. Usa lo que el repo ya tiene (su herramienta e2e o un script corto con su propio lenguaje); si hace falta una dependencia nueva, pregúntalo. Usa un puerto libre, cierra la app también si falla y nunca toca datos ni servicios reales. Compruébala rompiendo algo a propósito: debe fallar. Deja el código como estaba. Si no se puede, dilo en el resumen.
   - **CI:** mira si el repo corre esa verificación en cada PR desde una copia limpia. Si no, ofrécelo en el resumen; no lo agregues sin que el usuario lo pida.
2. Crea `AGENTS.md` a partir de `${CLAUDE_PLUGIN_ROOT}/templates/AGENTS.md` con lo detectado. Lo que no puedas detectar, márcalo `TODO` y pregúntalo al usuario.
3. Si no existe `CLAUDE.md`, créalo con una sola línea: `@AGENTS.md`. Si existe, añade esa línea al final.
4. Crea `specs/` y `docs/adr/` (con un `.gitkeep`).
5. Añade `.herse/` a `.gitignore`.
6. Corre `node "${CLAUDE_PLUGIN_ROOT}/bin/herse-board.js" preparar` (los worktrees de los agentes parten de la rama actual, no de `origin`).

No hagas commit. Muestra al usuario un resumen de lo creado.
