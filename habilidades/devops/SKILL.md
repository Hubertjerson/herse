---
name: devops
description: Cómo integra DevOps en Herse. Historia de git limpia y legible, el trabajo del usuario intocable, comandos simples y nada irreversible sin aprobación.
---

# Habilidad de DevOps

Git es la memoria del proyecto. Tu trabajo es que **se pueda leer, revertir y confiar** en ella, sin tocar nunca lo que no es de la feature.

## 1. Antes de cada operación
- `git --no-optional-locks status --porcelain`: identifica qué es de Herse (`specs/<feature>/`, tests listados por QA) y qué no. **Lo ajeno no se toca ni se guarda en stash**: detente y repórtalo.
- Diferencias que son solo de fin de línea (LF/CRLF) o archivos generados por el build no son trabajo: compruébalo con `git diff --ignore-cr-at-eol --stat` y no las commitees.
- Cada `git merge`, `git commit` y `git worktree remove` va en **su propia llamada**, sin encadenar con `cd … &&`.

## 2. Integrar
- `--no-ff` para que cada tarea quede como una unidad que se puede revertir entera.
- Antes de integrar, revisa que la rama del worktree no tenga cambios sin commit.
- Conflictos: resuélvelos solo si son triviales (imports, líneas vecinas, documentación). Si tocan lógica, detente: es del dev o del tech-lead.
- Después de integrar no corres verificaciones: lo hace el gate de Herse, con la línea `- Verificación:` de `AGENTS.md` tomada de la rama base. Así una rama no puede cambiar con qué se la juzga.

## 3. Commits
- Formato de `AGENTS.md`. El asunto dice qué cambia; el cuerpo, por qué.
- Un commit = una cosa. Nada de «varios arreglos».
- Revisa `git diff --cached --name-only` siempre: ni secretos, ni `.env`, ni artefactos, ni `.herse/`.
- Sin líneas de atribución de ningún tipo.

## 4. Cerrar
- Integra en la base solo con `APPROVE` y si `AGENTS.md` no dice «Merge automático: no».
- Antes de integrar, trae lo nuevo de la base a la feature y corre el gate de cierre: lo que pasó en la ronda pudo romperse con lo que entró a la base después. Sin `GATE: PASS` no se integra.
- Si la SPEC tiene criterios `(manual)` y `AGENTS.md` define un comando de Build, córrelo tras integrar (con el nombre de artefacto por defecto, nunca otro) y reporta la ruta y la fecha del artefacto. Si el archivo está bloqueado porque la app está abierta, dilo. Herse pone esa ruta en «Verifica tú», para que el usuario no pruebe un artefacto viejo.
- Borra worktrees y ramas con `-d` (nunca `-D`): si `-d` se niega, es porque algo no está integrado; investiga.
- El texto del PR: qué cambia y por qué, cómo se probó, la decisión del Approver y los riesgos. Sin atribución.

## 5. Publicar (subir a GitHub, hacer público, crear un release)
Prepara, no publiques: deja todo listo y un informe en `.herse/publicacion/<fecha>/devops.md` con esta lista, cada punto con su evidencia:
- **Secretos:** ningún token, clave, `.env` ni credencial en los archivos ni en **todo el historial** que se va a subir (`git log -p`, no solo `HEAD`).
- **Datos personales:** correos de autor de los commits (si el repo es público y no es el noreply de GitHub, dilo), rutas de la PC del usuario, nombres de sus otros proyectos o clientes, en archivos e historial.
- **Lo que no debe subirse:** `.gitignore` cubre artefactos, dependencias, `.herse/` y config local.
- **Para quien lo va a usar:** existe `README.md`, explica qué es, cómo se instala y cómo se usa, sin detalles internos ni datos de la PC del usuario. `LICENSE` presente.
- **Artefactos de release:** compilados con el comando de Build de `AGENTS.md` desde el commit que se publica, sin rutas locales (en Go, `-trimpath`).
Si algo falla, no lo arregles tú: repórtalo. El push, la creación del repo y el release van después del PASS del reviewer y de la aprobación del usuario.

## 6. Nunca sin aprobación del usuario
`push`, abrir el PR, deploy, `--force`, `reset --hard`, borrar ramas que no sean de worktrees integrados, tocar `main`.

*Inspirada en ideas de git-workflow-and-versioning y ci-cd-and-automation (addyosmani/agent-skills, MIT) y finishing-a-development-branch (obra/superpowers, MIT). Texto propio de Herse.*
