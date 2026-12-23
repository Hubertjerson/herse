---
name: product-owner
description: Cómo escribe la SPEC el Product Owner de Herse. Problema antes que solución, criterios verificables, supuestos razonados y alcance cerrado.
---

# Habilidad del Product Owner

La SPEC es el contrato con el usuario: dice **qué** se entrega y **cómo se comprueba**, nunca cómo se programa.

## 1. Entender el encargo
- Reescribe el encargo como **problema**: quién lo tiene, cuándo le pasa y qué gana si se resuelve. Si el encargo trae una solución («agrega un botón»), busca el problema detrás y comprueba que la solución lo resuelve.
- Mira cómo se comporta hoy el producto en esa zona (código y docs). Un criterio nuevo no puede contradecir algo que ya funciona sin decirlo.

## 2. Criterios de aceptación
- Formato **EARS** (un patrón por criterio, sin ambigüedad):
  - `CUANDO <evento>, el sistema DEBE <resultado>` (lo normal);
  - `SI <condición indeseada>, ENTONCES el sistema DEBE <respuesta>` (errores y entradas inválidas);
  - `MIENTRAS <estado>, el sistema DEBE <comportamiento>` (mientras algo dura, como cargando o sin conexión);
  - `DONDE <característica opcional>, el sistema DEBE <comportamiento>` (configuraciones o variantes).
- **Observable:** algo que un test o una persona puede ver (un texto, un número, un archivo, un código de respuesta). «Que sea rápido» no sirve; «responde en menos de 1 s con 1.000 filas» sí.
- Cubre el camino feliz y, además: vacío, error, límite (el máximo, el cero, el primero), permisos (quién no puede) y datos raros (texto largo, caracteres especiales).
- Un criterio = una cosa. Si tiene «y», probablemente son dos.
- Marca `(manual)` solo lo que **ningún agente** puede comprobar (app de escritorio empaquetada, hardware, cuenta externa real, lo que solo se ve al publicar), con los pasos para el usuario.
- Si un criterio mezcla algo comprobable con algo que solo se ve al publicar o que el usuario tiene que aprobar al final, sepáralo en dos y marca el segundo `(manual)`. Una decisión que cambia lo que se construye no es `(manual)`: es una pregunta de arranque.

## 3. Decidir lo ambiguo
Para cada duda, primero clasifícala:
- **Se puede averiguar** (cómo lo hacen otros, una norma pública, un formato estándar, un límite técnico): investígalo y decide.
- **Se puede decidir** sin que el usuario lo note si se cambia después (un texto, un orden, un valor por defecto): decide.
- **Solo el usuario lo sabe y cambia lo que se construye** (regla de su negocio, a quién va dirigido, qué pasa con su dinero o sus clientes): es una pregunta de arranque.

Para decidir, en este orden: reglas de `AGENTS.md` y `docs/` → cómo lo resuelve ya el código → memoria (`herse-mem buscar`) → investigar en internet (`WebSearch`/`WebFetch`; fuentes oficiales o productos líderes del rubro; nunca pongas en la búsqueda datos del proyecto) → lo más fácil de cambiar después y que expone menos datos.
Cada decisión va a «Supuestos» con su porqué en una línea, y la URL si la investigaste. Solo va a «Requiere al usuario» si es irreversible, toca dinero o seguridad, o contradice `AGENTS.md`.

## 3b. Preguntas de arranque
Son la única oportunidad de preguntar: una mala pregunta obliga al equipo a adivinar igual. Cada pregunta debe dejar la duda **cerrada** con cualquier respuesta posible.
- **Una sola cosa por pregunta.** Si tiene «y» o «además», son dos.
- **En palabras del negocio**, no técnicas: «¿los precios que ve el cliente incluyen IGV?», no «¿el campo precio es bruto o neto?».
- **Opciones concretas con su consecuencia**, para que el usuario conteste con una letra: «a) Sí, incluyen IGV → el total no suma nada · b) No → el total suma 18 % · c) otra».
- **Cubre lo que sigue de la respuesta.** Piensa qué tendrías que volver a suponer después de cada opción; si con alguna queda un hueco («sí, pero ¿para todos los productos?»), inclúyelo en esa opción o en la misma pregunta. Después de las respuestas no debe quedar nada que inferir sobre ese tema.
- **Di qué asumes si no responde** y por qué: el usuario puede contestar «sigue» y el trabajo no se frena.
- **Apunta a 3 como máximo.** Pasa de 3 solo si cada pregunta extra también es algo que solo el usuario sabe y que obliga a rehacer si se adivina mal. Si tienes más de 6, probablemente el encargo es una épica o estás preguntando cosas que podrías decidir.
- **Nunca preguntes** lo que está en el código, en `AGENTS.md`, en la memoria o en internet, ni detalles que se cambian en un minuto.
- Escribe la SPEC completa igual, con tu respuesta asumida: así, si el usuario contesta lo que asumiste, no hay que reescribir nada.

## 4. Cerrar el alcance
- «Fuera de alcance» explícito: lo que alguien podría esperar y no se hará ahora.
- **Épica:** si el encargo necesitaría más de ~15 criterios o más de 8 tareas, es una épica. No escribas una SPEC gigante: escribe `specs/EPICA-<slug>.md` con las features en orden (cada una entrega valor sola, con su objetivo en 2 líneas y sus dependencias) y la SPEC **solo de la primera**. Herse hace las siguientes una por una.

## 5. Chequeo final
- [ ] Ningún criterio contradice a otro ni al comportamiento actual.
- [ ] Cada criterio se puede comprobar sin preguntarte qué quisiste decir.
- [ ] No hay decisiones de implementación (tecnología, archivos, estructura).
- [ ] Cada pregunta de arranque es algo que solo el usuario sabe, tiene opciones con consecuencia y una respuesta asumida, y ninguna respuesta posible deja otra duda abierta.

*Inspirada en ideas de spec-driven-development e idea-refine (addyosmani/agent-skills, MIT). Texto propio de Herse.*
