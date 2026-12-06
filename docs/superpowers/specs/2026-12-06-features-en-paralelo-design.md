# Diseño: features en paralelo en Herse

**Fecha:** 2026-12-06 · **Estado:** aprobado y construido (registro en `bin/herse-coord.js`)

## Intención

El usuario quiere avanzar varias features de un mismo proyecto a la vez, **sin que se estorben**: que dos features no hagan la misma pega, que no se pisen los archivos, y que cuando hacen algo parecido se consulten antes de decidir. Una consola de Herse por feature. La primera consola que se abrió es la **principal**: coordina, sabe en qué está cada feature y le dice al usuario si todo va bien. Las consolas nuevas se abren **solo cuando el agente lo ve necesario**, no por abrir.

## Objetivos

1. Varias features activas en el mismo repo, cada una con su propia consola, su rama, sus agentes y su reporte.
2. Antes de construir, cada feature sabe qué está tocando cada una de las demás. Si se cruzan, se consultan; si el cruce es fuerte, la segunda espera y se replanifica sobre la primera.
3. Una feature nunca integra encima de otra a ciegas: se integran de a una y la siguiente se vuelve a verificar con el gate.
4. Herse decide cuándo abrir una consola nueva (criterio abajo); el usuario no tiene que coordinar a mano.
5. Si se cierra la consola principal, las demás siguen funcionando y respetando el orden.

## No objetivos (v1)

- Una base de datos de desarrollo por feature. Si las features comparten base de datos, sus migraciones cuentan como cruce fuerte.
- Vistas nuevas en Herse Panel para esto (se hace después; el panel ya lee `board.json`).
- Features en otra computadora o en la nube.
- Más de 3 features activas a la vez.

## Antiobjetivos (sería un fracaso aunque funcione)

- Dos features que cambian lo mismo y una borra en silencio el trabajo de la otra al integrar.
- Consolas abiertas para encargos chicos que se harían igual de rápido en cola.
- Que el usuario tenga que hacer de mensajero entre consolas.
- Que la base quede rota porque dos integraciones se cruzaron.

## Lo que se comprobó en Claude Code (2026-12-06)

| Pregunta | Resultado |
|---|---|
| ¿Una consola puede abrir otra con un encargo? | **Sí.** `claude --bg -n <nombre> --agent herse:herse "<encargo>"` desde la carpeta de la feature. Queda en segundo plano; se ve con `claude agents` y se abre con `claude attach <id>`. |
| ¿Las sesiones se pueden mandar mensajes? | **Sí, en las dos direcciones.** `SendMessage` al nombre de la sesión; la respuesta volvió por el mismo canal. |
| ¿Una sesión abierta dentro de un worktree crea los worktrees de sus subagentes desde esa rama? | **Solo con `worktree.baseRef: "head"`.** Con el valor por defecto partían de `origin/main`. Ya corregido para todo Herse (`herse-board preparar`, M-18). |
| ¿Dónde quedan los worktrees de los subagentes? | En `.claude/worktrees/` del repo principal, junto a los demás, aunque la sesión esté en un worktree. |
| ¿Algo puede trabar una consola en segundo plano? | **Sí: los diálogos de arranque.** Una carpeta sin confianza no arranca, y un `.mcp.json` nuevo deja la sesión esperando «¿uso este servidor MCP?». Los worktrees dentro de un repo de confianza sí arrancan. |

Falta comprobar (primera tarea del plan): que la consola principal pueda entrar a su propio worktree con `EnterWorktree` y que sus subagentes partan de ahí.

## Enfoques considerados

1. **Una consola por feature, cada una en su worktree, coordinadas por un registro compartido y mensajes.** Cada feature trabaja aislada; las reglas duras (números, quién toca qué, quién integra) viven en archivos que todas leen; la principal vigila y avisa. **Elegido.**
2. **Un solo Herse que lleva varias features en la misma consola.** Descartado por el usuario: los reportes, las rondas y el contexto de varias features se mezclan en una conversación.
3. **Clonar el repo una vez por feature.** Descartado: no hay registro compartido, cada clon tiene su propio `.herse/` y la integración pasa por el remoto.
4. **Turnarse la misma carpeta.** Imposible: una carpeta solo tiene una rama activa; cambiarla le cambia la rama a la otra consola.

## Diseño

### Roles de las consolas

- **Principal:** la consola que el usuario abrió con `herse`. Recibe los encargos, construye su propia feature como hoy, decide si un encargo nuevo va a cola o a una consola nueva, y mantiene al usuario informado del conjunto.
- **De feature:** consola abierta por la principal con un solo encargo. Hace el flujo completo de Herse (SPEC → rondas → aprobación → integración → retro → reporte) para esa feature y nada más. Nombre: `herse-<NNN>-<slug>`.

Todas son el mismo agente (`herse:herse`); cambia solo lo que se les pide.

### Cada feature en su propia carpeta

- La rama de trabajo del repo principal (la carpeta del proyecto) **se queda en la rama base** (`develop`). Ahí solo se integra.
- Cada feature trabaja en un worktree `.claude/worktrees/feature-<NNN>-<slug>` en la rama `feature/<NNN>-<slug>`, creado con `git worktree add` desde la base.
- La principal entra al suyo con `EnterWorktree` (con `path`). Una consola de feature se abre directamente con su carpeta como directorio de trabajo.
- Los devs crean sus worktrees como hoy; con `baseRef: "head"` parten de la rama de la feature.
- Plan B si `EnterWorktree` no sirve para la principal: la principal no construye y abre una consola también para su propia feature.

### Registro compartido (`.herse/` del repo principal)

`herse-board` ya resuelve la raíz del proyecto aunque se lo llame desde un worktree (`raizProyecto` quita `.claude/worktrees/...`), así que todas las consolas leen y escriben el mismo `.herse/`. Se agrega:

- `.herse/activas/<NNN>-<slug>.json`: consola (nombre de sesión), worktree, rama, etapa, `modulos` que toca, `espera` (feature por la que espera, si hay) y fecha de la última actualización.
- **Números sin choque:** `herse-coord reservar <slug>` toma el siguiente NNN libre mirando `specs/` de la base, las ramas `feature/*` y `.herse/activas/`, y lo reserva creando el archivo con `wx` (si dos consolas piden a la vez, solo una gana; la otra toma el siguiente).
- **Turno de integración:** `.herse/integrando.lock` creado con `wx`, con la feature y el nombre de su consola. Si la consola dueña ya no aparece en `claude agents --json`, el lock está vencido y se libera.
- `herse-board sync` también lee las carpetas `specs/` de los worktrees de features activas (hoy solo lee las de la carpeta principal), para que `board.json` y el panel vean todas.

Las reglas duras están en el registro, no en la memoria de la principal: si la principal se cierra, nada se rompe.

### Cuándo abrir una consola nueva

La principal, al recibir un encargo nuevo mientras trabaja en otro:

1. Si es chico (un arreglo o un pendiente de la tabla de tamaños de Herse) → **a la cola**, lo hace después.
2. Si ya hay 3 features activas → **a la cola**.
3. Si el product-owner, al leer las SPEC activas, dice que solapa con una feature en curso → no se abre nada: o se suma a esa feature como `feedback-<k>.md` (si es parte de lo mismo) o va a la cola detrás de ella.
4. Si no, **abre una consola**: reserva el número, crea el worktree, corre `claude --bg -n herse-<NNN>-<slug> --agent herse:herse --permission-mode <el de la principal> "<encargo>"` dentro del worktree, y le dice al usuario cómo verla (`claude attach <id>`).
5. Tras abrirla, revisa `claude logs <id>`: si está trabada en un diálogo de arranque (confianza o servidor MCP), le pide al usuario que la abra una vez y acepte.

La cola es una lista en `.herse/cola.md`; al cerrar una feature, la principal toma el siguiente encargo de la cola y aplica este mismo criterio.

### No hacer la misma pega

- El product-owner recibe las rutas de las SPEC activas (del registro) y las lee antes de escribir la suya. Si el encargo ya está cubierto o depende de otra feature, lo dice en su respuesta (`SOLAPA CON <NNN>: …` o `DEPENDE DE <NNN>: …`) y Herse aplica el punto 3 de arriba.
- El arquitecto agrega a `PLAN.md` una sección `## Módulos que toca`: carpetas o archivos principales, tablas y contratos (endpoints, eventos). Herse la registra con `herse-coord ocupar <feature> <módulo>...`.

### Revisar el cruce antes de construir

`herse-coord cruces <feature>` compara sus módulos con los de las demás activas y devuelve uno de tres niveles:

| Nivel | Cuándo | Qué hace la feature |
|---|---|---|
| Ninguno | Nada en común | Sigue. |
| Leve | Solo archivos que todas tocan (rutas, traducciones, `package.json`, índices) | Sigue. Al integrar, quien llega segundo resuelve el conflicto. |
| Fuerte | Mismo módulo, misma tabla o mismo contrato | **Consulta** a la otra consola con `SendMessage` («voy a tocar X para Y; ¿qué cambias tú ahí?»). Con la respuesta, el arquitecto decide: si los cambios son compatibles, sigue y deja el acuerdo en `PLAN.md`; si cambian lo mismo, **espera** a que la otra se integre, trae la base y replanifica sobre ella. |

La consulta es el mecanismo para «que se consulten para no toparse». La respuesta la da la consola consultada en su siguiente pausa entre pasos; mientras tanto la que pregunta no construye la parte en cruce.

### Integrar de a una

En el paso 6 (cerrar) de Herse, antes de que devops integre:

1. Toma el turno (`integrando.lock`). Si está ocupado, la consola termina su turno con «esperando turno de integración» y se suscribe al aviso de la otra consola (`notify_when_idle`).
2. Trae la base a la feature, corre el gate de cierre e integra **en la carpeta principal**, que está en la base (como hoy).
3. Libera el turno y avisa con `SendMessage` a la principal y a cada feature que la esperaba (campo `espera` del registro): «<NNN> integrada en develop».
4. Una feature que esperaba trae la base, vuelve a correr `cruces` y, si estaba en espera por cruce fuerte, replanifica.

El aviso lo manda la feature que integra, no la principal: así funciona aunque la principal esté cerrada.

### Puertos

Si `AGENTS.md` del proyecto tiene `- Puerto de la app: <n>`, cada feature usa `<n> + (NNN mod 50)` para levantar la app en las rondas; QA y ux-ui lo reciben en el prompt. Si no lo tiene, la segunda feature que necesita levantar la app espera a que la primera termine su ronda (turno de app, igual que el de integración).

### Lo que ve el usuario

- En la principal: al abrir una consola, una línea («abrí 006-exportar en otra consola: `claude attach <id>`»); y `/herse:estado` lista todas las features activas con su etapa, su consola y por quién esperan.
- Cada consola de feature entrega su propio reporte; la principal resume en una línea cada feature que termina.
- Las preguntas de arranque de una feature se muestran en su propia consola; la principal avisa «la 006 tiene preguntas para ti».

## Restricciones

- Permisos: las consolas de feature se abren con el mismo modo de permisos que la principal; así los mensajes entre ellas no quedan retenidos para aprobación.
- Todo Opus, como hoy. Más consolas = más costo: el límite de 3 y la cola lo contienen.
- Commits sin coautor; nunca push ni deploy sin aprobación (sin cambios).

## Lo que queda para quien construya

- Formato exacto de los archivos del registro y de los mensajes.
- Cómo `sync` descubre los worktrees de features (`git worktree list --porcelain` es lo natural).
- Textos de las instrucciones nuevas en `commands/herse.md`, `agents/herse.md`, `agents/product-owner.md`, `agents/arquitecto.md` y `agents/devops.md`.
- Tests de `reservar`, `ocupar`, `cruces` y del lock en `herse-board.js --test`.

## Decisiones que tomé yo (para revisar)

1. Las consolas de feature se abren **en segundo plano** (`--bg`) y se miran con `claude attach`: es lo que está probado. Abrirlas como pestaña visible de Windows Terminal (`wt`) es posible pero no lo probé.
2. Máximo **3** features activas.
3. Con cruce fuerte e incompatible, la segunda **espera y replanifica** sola; el usuario lo ve en el reporte.
4. La principal **sí construye** su propia feature (no queda solo de coordinadora), para no abrir una consola de más en el caso normal de una sola feature.
