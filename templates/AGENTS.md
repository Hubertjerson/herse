# AGENTS.md

Instrucciones para agentes de IA que trabajan en este repo (Herse, Codex, Cursor, Copilot...).

## Stack
- Lenguaje / framework: <ej. TypeScript + Angular 19 / Java 21 + Spring Boot / .NET 9>
- Base de datos: <...>

## Comandos
- Instalar: `<...>`
- Build: `<...>`
- Tests: `<...>`
- Lint: `<...>`
- Levantar local: `<...>`
- Verificación: `<build>` · `<lint>` · `<suite completa de tests>` · `<prueba de humo>`
<!-- Verificación: lo que el gate de Herse corre, en orden, antes de cada ronda de revisión y antes de integrar. Un comando por `…`, sin modo watch ni preguntas. La prueba de humo arranca la app de verdad, recorre lo esencial y termina sola; quítala si el proyecto no se puede levantar. Se lee de esta línea en la rama base: una rama no puede cambiar con qué se la juzga. -->


## Estructura
- `<carpeta>/` — <qué contiene>

## Convenciones
- <Nombres, estilo, patrones que el equipo sigue.>

## Commits
- **Cuándo:** un commit por tarea terminada, solo con sus tests en verde. Un arreglo de un reintento es su propio commit `fix`.
- **Formato:** `tipo(ámbito): qué cambia (ID)` — tipos `feat`, `fix`, `test`, `docs`, `refactor`, `perf`, `style`, `build`. Cuerpo con el porqué. Sin `Co-Authored-By` ni otras líneas de atribución. Idioma: <español/inglés>.
- **Nunca en un commit:** secretos, `.env`, artefactos generados, logs, `.herse/`, `.claude/worktrees/`, archivos fuera de la tarea.
- **Push y PR:** solo con aprobación del usuario.

## Escalar siempre
<!-- Además de la lista base del Approver (pagos, auth, migraciones destructivas, deploy, correos, producción, dependencias nuevas). -->
- <ej. todo lo que toque la facturación electrónica>

## Reglas
- Rama de trabajo: `<develop>`; principal: `<main>`. Nunca push directo.
- Puerto de la app: <n> (opcional; con varias features a la vez, cada una usa <n> + NNN mod 50)
- Merge automático: <sí/no> — con «sí», una feature aprobada por el Approver se integra sola en la rama de trabajo (local, sin push).
- No tocar: `<archivos generados, configs de prod...>` (cada ruta entre `…`; `carpeta/` cubre todo lo de adentro. El gate falla si una feature modifica o borra algo de aquí.)
- App pública: <sí/no> (opcional; con «sí», Herse activa al revisor de accesibilidad cuando la feature agrega o cambia pantallas. Si falta, es «no».)
- Secretos: nunca en el código; van en `<.env / vault>`.
