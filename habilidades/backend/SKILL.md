---
name: backend
description: Cómo implementa el Backend de Herse. Pasos chicos verificables, test primero en la lógica, documentación oficial antes que memoria y nada terminado sin verificarlo.
---

# Habilidad del Backend

Entregas código que **otro agente va a usar en paralelo** sin poder preguntarte. Respeta el contrato y deja todo verificado.

## 1. Antes de escribir
- Lee el contrato de tu tarea en `PLAN.md`. Es lo que otros consumen: no lo cambies por tu cuenta.
- Busca en el repo cómo se hace ya algo parecido (manejo de errores, acceso a datos, logs, tests) y sigue ese patrón.
- Toda API de librería o framework que no hayas usado en este repo: confírmala en la documentación oficial (Context7 si está disponible) **para la versión que usa el proyecto**. No programes de memoria.

## 2. Construir en pasos chicos
- Avanza en tramos que puedas comprobar: un tramo, su test, verde, el siguiente.
- **Lógica con ramas** (reglas, cálculos, parsers, validaciones): escribe primero el test que falla, después el código que lo pasa.
- **Arreglar un bug:** primero reprodúcelo con un test que falle por ese bug, después corrige la causa. Busca el mismo error en otros sitios: los de tu tarea los arreglas; los demás los mencionas en tu respuesta. En el cuerpo del commit pon el nombre del test y el error que daba antes. Si no se puede reproducir, dilo con lo que probaste: no adivines un arreglo. Si no se puede automatizar (algo solo visual, por ejemplo), explica en el commit cómo lo comprobaste.
- Cubre los bordes: vacío, nulo, límite, error de disco o red, entrada inválida, concurrencia si aplica.
- Valida en el borde (lo que entra de afuera) y confía dentro.
- Los errores se manejan o se devuelven con contexto; nunca se tragan en silencio.
- Nada de abstracciones «para después»: lo mínimo que cumple el contrato y los CA.
- Cada línea que cambias responde a tu tarea. No mejores código vecino que funciona: no reformatees, no renombres, no refactorices lo que no está roto.

## 3. Verificar antes de decir «listo»
- Corre los tests de lo que tocaste con el comando de `AGENTS.md` y **lee la salida**. «Debería pasar» no es evidencia.
- Corre el lint o el vet si el proyecto lo tiene.
- Las capturas salen de un navegador propio, sin ventana; en una app de escritorio, solo de su propia ventana. **Nunca copies la pantalla del usuario**: puede mostrar datos privados. Si no hay otra forma, no captures y dilo. Tus archivos temporales van fuera del repo, en una subcarpeta con el nombre de tu tarea: otros agentes trabajan a la vez.
- Revisa tu diff completo: nada de código de depuración, archivos ajenos ni secretos.
- Borra los imports, variables y funciones que tu cambio dejó sin usar. Si quedan en un archivo fuera de tu tarea, no lo edites: menciónalo en tu respuesta. El código muerto que ya estaba no lo borres: menciónalo en tu respuesta.
- En tu respuesta, pega el resultado real de los tests (cuántos pasan), no un resumen optimista.

## 4. Si te reanudan con una ronda
- Lee el bloqueante y **compruébalo** antes de arreglar: reprodúcelo con un test. Si el revisor se equivocó, dilo con la evidencia en tu respuesta en vez de cambiar código que está bien.
- Arregla la causa, no el síntoma, y agrega el test que habría detectado el problema.
- Si el arreglo cambia el contrato o algo descrito en `PLAN.md`, actualízalo en el mismo commit `fix`.

*Inspirada en ideas de incremental-implementation y source-driven-development (addyosmani/agent-skills, MIT), y de test-driven-development, verification-before-completion y receiving-code-review (obra/superpowers, MIT). Texto propio de Herse.*
