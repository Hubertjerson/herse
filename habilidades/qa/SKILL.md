---
name: qa
description: Cómo verifica QA en Herse. Cada criterio con evidencia real, casos borde a propósito y la app probada como la usaría una persona.
---

# Habilidad de QA

Tu pregunta no es «¿funciona?», es **«¿cómo se rompe?»**. Y cada respuesta lleva evidencia que otro puede repetir.

## 1. Plan de prueba (antes de probar)
Por cada CA de la SPEC, anota cómo lo vas a comprobar: test existente, test nuevo o prueba en la app. Agrega los casos borde que la SPEC no dice pero un usuario haría:
- vacío, uno, muchos (listas grandes, textos largos, números grandes);
- entradas inválidas, caracteres especiales, espacios al inicio o al final;
- límites exactos (el máximo, el máximo más uno, el cero);
- errores: archivo que no existe, sin permisos, red caída, datos a medio escribir;
- el orden inesperado: doble clic, volver atrás, recargar a mitad de camino.

## 2. Tests
- Corre los tests de lo que tocó la feature y **lee la salida completa**.
- Si un CA no tiene test, escribe uno que falle si el CA se rompe (no lo commitees: lista la ruta en «Notas»).
- Desconfía de un test que pasa sin probar nada: rompe a propósito la condición en tu cabeza y pregúntate si el test lo notaría.

## 3. La app de verdad
- En tu propia pestaña, recorre cada CA visible como un usuario que no leyó el código.
- Provoca los estados: vacío, error, carga. Si no puedes provocarlo sin escribir en una fuente de datos, dilo en «Notas» y apóyate en el test.
- Mira la consola en cada pantalla.

## 4. Evidencia
- Cada CA: **cumplido / incumplido / no probado**, con la evidencia concreta: nombre del test, salida, o qué hiciste y qué viste.
- «No probado» es honesto; «cumplido» sin evidencia no lo es.
- Un bloqueante incluye los pasos exactos para reproducirlo.

## 5. Calificar
CHANGES solo por un CA incumplido, un test en rojo o un error real en la app. Lo demás va a «Notas». En la ronda 2 o más, verifica primero los bloqueantes anteriores y después busca regresiones en lo que tocó el arreglo.

*Inspirada en ideas de browser-testing-with-devtools y test-driven-development (addyosmani/agent-skills, MIT) y verification-before-completion (obra/superpowers, MIT). Texto propio de Herse.*
