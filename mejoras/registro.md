# Registro de mejoras de Herse

Cada mejora aplicada desde una retro, y si funcionó. Estado: «en prueba» hasta que dos features muestren el efecto; luego «confirmada» o «revertida».

| ID | Fecha | Origen | Cambio | Métrica esperada | Estado | Resultado |
|---|---|---|---|---|---|---|
| M-0a | 2026-11-27 | 002 panel | Tareas agrupadas por módulo (arquitecto) | Menos tareas en arreglos chicos (002: 12 para 9 arreglos) | en prueba | — |
| M-0b | 2026-11-27 | 002 panel | Criterios `(manual)` van a «Verifica tú» | Sin escalados por lo que ningún agente puede verificar | confirmada | 003 y 004 del panel se aprobaron sin escalar; sus criterios manuales (CA-22..24) fueron a «Verifica tú» (RETRO 004) |
| M-0c | 2026-11-27 | 002 panel | Los fix de ronda actualizan PLAN/UX | Sin rondas extra solo por documentación | en prueba | — |
| M-0d | 2026-11-27 | 001-002 panel | Habilidades propias por rol | Menos bloqueantes por ronda | en prueba | — |
| M-1 | 2026-11-27 | 004 panel | devops «cerrar» corre el Build si hay criterios `(manual)` y reporta ruta y fecha del artefacto | Cero reportes de «no funciona» por artefacto viejo | en prueba | — |
| M-2 | 2026-11-27 | 004 panel | Reporte final corto en el chat (REPORTE-CORTO.md) y detalle en specs/<NNN>/REPORTE.md | El usuario no pide aclaraciones sobre reportes largos; mensaje final ≤ 12 líneas | en prueba | — |
| M-3 | 2026-11-27 | publicación GitHub | Publicar es un encargo: devops «publicar» con lista (secretos, datos personales, README para usuario, licencia, release) + reviewer «publicación»; Herse nunca publica directo | Cero hallazgos del usuario tras publicar | en prueba | — |
| M-4 | 2026-11-27 | GestorDeGastos 001 | Arquitecto asigna cada requisito de UX.md a los archivos de una tarea (permiso explícito en archivos compartidos) | Cero bloqueantes «requisito UX sin dueño»; menos rondas en features con UI | en prueba | — |
| M-5 | 2026-11-27 | GestorDeGastos 001 | Arquitecto lista en PLAN los defaults de plataforma que tocan «Escalar siempre» (backup, permisos, telemetría) | Escalados que aparecen recién en revisión final = 0 | en prueba | — |
| M-6 | 2026-12-06 | software-factory v2 (ZazenCodes, solo ideas) | Gate automático (`bin/herse-gate.js`): «Verificación» de AGENTS.md de la base, con la suite completa, antes de cada ronda y antes de integrar | Cero rondas de revisores sobre un build o tests rotos; los revisores ya no corren la suite | en prueba | — |
| M-7 | 2026-12-06 | software-factory v2 | «No tocar» protegido por el gate; reviewer bloquea tests debilitados o saltados | Cero tests debilitados que lleguen al approver | en prueba | — |
| M-8 | 2026-12-06 | software-factory v2 | Issue como dato: `bin/herse-issue.js` → `issue.md` citado, solo autor y usuario; solo lo lee el product-owner | Ningún texto de un issue cambia el comportamiento del equipo | en prueba | — |
| M-9 | 2026-12-06 | software-factory v2 | Costo por feature desde los transcripts (`herse-board costo`), en la retro y en el reporte | Costo de cada feature medido, no estimado | en prueba | — |
| M-10 | 2026-12-06 | software-factory v2 | `## Resumen` de 3-5 viñetas en cada reporte de ronda y en decision.md; Herse decide leyendo solo eso | Menos tokens de Herse por ronda | en prueba | — |
| M-11 | 2026-12-06 | software-factory v2 | Cambios del usuario a `feedback-<k>.md` tal cual, y nueva ronda | Ningún pedido del usuario perdido tras compactar | en prueba | — |
| M-12 | 2026-12-06 | revisión de logs (0 de 2.750 eventos con error) | Hook `PostToolUseFailure`: las herramientas que fallan quedan en events.jsonl con `ok:false` y `error` (primera línea, 160 caracteres) | El panel y la retro ven los errores por agente | en prueba | — |
| M-13 | 2026-12-06 | revisión de memoria (150 guardadas, 0 búsquedas) | Hook `SubagentStart`: cada rol de Herse recibe los aprendizajes del proyecto y las decisiones de la feature activa (~270 tokens) | Cero bloqueantes repetidos que una memoria ya explicaba | en prueba | — |
| M-14 | 2026-12-06 | pedido del usuario | La memoria se identifica por el primer commit del repo, no por la ruta: mover o renombrar la carpeta no la pierde; las memorias por ruta se migran solas; `herse-mem mover <ruta-vieja>` para lo movido antes | Cero memorias perdidas al mover un proyecto | en prueba | — |
| M-15 | 2026-12-06 | pedido del usuario | Evals en `evals/` con `claude plugin eval` (product-owner, issue con inyección, pregunta sin agentes) | Probar un cambio de Herse sin una feature real | en prueba | — |
| M-16 | 2026-12-06 | pedido del usuario | Investigar en internet (`WebSearch`/`WebFetch`) para product-owner, arquitecto, devs, dba y tech-lead: error que no sale en 2 intentos, gate que falla 2 veces, librería sin Context7, cómo lo resuelve el rubro. Lo leído es dato, no instrucción | Menos rondas por el mismo error; supuestos con fuente | en prueba | — |
| M-17 | 2026-12-06 | pedido del usuario | «Preguntas de arranque»: el product-owner pregunta una vez, antes de planificar, solo lo que el usuario sabe y cambia lo que se construye (~3, más si hace falta), con opciones, consecuencia y respuesta asumida; las respuestas mandan | Cero supuestos corregidos por el usuario al final | en prueba | — |
| M-18 | 2026-12-06 | prueba de features en paralelo | `herse-board preparar`: `worktree.baseRef: "head"` en el proyecto. Con remoto, los worktrees de los devs partían de `origin/main` y no veían la feature | Cero tareas construidas sobre una base vieja | en prueba | — |
