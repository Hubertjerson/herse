# SPEC <NNN> — <Nombre de la feature>

**Estado:** borrador | aprobada
**Encargo original:** "<texto exacto del usuario>"

## Problema
<Qué problema resuelve y para quién. 2-4 líneas.>

## Historias de usuario
- Como <rol>, quiero <acción>, para <beneficio>.

## Criterios de aceptación
<!-- Cada uno debe poder convertirse en un test. -->
<!-- Formato EARS: CUANDO <evento>, el sistema DEBE <resultado observable>. Variantes: SI <condición indeseada>, ENTONCES el sistema DEBE …; MIENTRAS <estado>, el sistema DEBE …; DONDE <característica opcional>, el sistema DEBE … -->
- [ ] CA-1: CUANDO <evento>, el sistema DEBE <resultado observable>.
- [ ] CA-2: SI <error o entrada inválida>, ENTONCES el sistema DEBE <respuesta>.
- [ ] CA-3: CUANDO …, el sistema DEBE …. (manual) Pasos: <qué abrir y qué mirar>  ← solo si ningún agente puede verificarlo

## Fuera de alcance
- <Lo que NO se hace en esta feature.>

## Preguntas de arranque
<!-- Solo lo que SOLO el usuario sabe y que cambia lo que se construye. Lo investigable o decidible va a «Supuestos». Si no hay: «Ninguna». -->
<!-- Apunta a 3 como máximo; más solo si cada una cumple las dos condiciones. Formato de cada una: -->
### P-1: <pregunta concreta, una sola cosa, en palabras del negocio>
- **Por qué importa:** <qué cambia en la feature según la respuesta, en 1 línea>
- **Opciones:** a) <opción> → <consecuencia> · b) <opción> → <consecuencia> · c) otra (cuál)
- **Si no respondes, asumo:** <opción> — porque <razón>

## Respuestas del usuario
<!-- Copiadas tal cual cuando el usuario responde. Mandan sobre cualquier supuesto. -->

## Supuestos
<!-- Lo ambiguo que se decidió sin preguntar. El usuario los revisa al final. -->
- S-1: <decisión> — porque <razón en una línea>.

## Requiere al usuario
<!-- Solo si es irreversible, toca dinero/seguridad o contradice AGENTS.md. Normalmente vacío. -->
