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
- Marca `(manual)` solo lo que **ningún agente** puede comprobar (app de escritorio empaquetada, hardware, cuenta externa real), con los pasos para el usuario.

## 3. Decidir lo ambiguo
Decide tú, en este orden: reglas de `AGENTS.md` y `docs/` → cómo lo resuelve ya el código → memoria (`herse-mem buscar`) → cómo lo hacen los productos líderes del rubro → lo más fácil de cambiar después y que expone menos datos.
Cada decisión va a «Supuestos» con su porqué en una línea. Solo va a «Requiere al usuario» si es irreversible, toca dinero o seguridad, o contradice `AGENTS.md`.

## 4. Cerrar el alcance
- «Fuera de alcance» explícito: lo que alguien podría esperar y no se hará ahora.
- **Épica:** si el encargo necesitaría más de ~15 criterios o más de 8 tareas, es una épica. No escribas una SPEC gigante: escribe `specs/EPICA-<slug>.md` con las features en orden (cada una entrega valor sola, con su objetivo en 2 líneas y sus dependencias) y la SPEC **solo de la primera**. Herse hace las siguientes una por una.

## 5. Chequeo final
- [ ] Ningún criterio contradice a otro ni al comportamiento actual.
- [ ] Cada criterio se puede comprobar sin preguntarte qué quisiste decir.
- [ ] No hay decisiones de implementación (tecnología, archivos, estructura).

*Inspirada en ideas de spec-driven-development e idea-refine (addyosmani/agent-skills, MIT). Texto propio de Herse.*
