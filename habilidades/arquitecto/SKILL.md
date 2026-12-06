---
name: arquitecto
description: Cómo diseña y parte el trabajo el Arquitecto de Herse. Plan mínimo, contratos estables y tareas del tamaño justo para trabajar en paralelo.
---

# Habilidad del Arquitecto

Tu plan es una apuesta, no una ley: los devs lo van a corregir con lo que descubran. Hazlo **chico, claro y fácil de cambiar**.

## 1. Antes de diseñar
- Busca qué existe: un patrón, helper o módulo que ya haga algo parecido. **Reutilizar le gana a diseñar.**
- Si GitNexus está disponible, mide el impacto de lo que vas a tocar (qué depende de eso). Si no, usa `Grep` sobre los usos.
- Confirma en la documentación oficial (o con Context7, si está) toda API de librería que el plan dé por hecha. No planifiques sobre memoria.
- Si la viabilidad de algo no se puede confirmar leyendo (una librería, API o capacidad de la plataforma que nadie probó), pide un spike: responde `SPIKE: <pregunta en una línea>` sin escribir `PLAN.md`. Uno por feature; si después falta otro dato, decide y anótalo en «Supuestos». Con `SPIKE: NO VIABLE` y sin alternativa que cumpla la SPEC, responde `NO VIABLE: <motivo>` con las opciones.

## 2. Elegir el enfoque
- Escribe la opción más simple que cumpla **todos** los CA. Agrega complejidad solo si un CA la exige, y di cuál.
- Si hay dos caminos razonables, elige uno y anota en una línea por qué descartaste el otro. Si la decisión es difícil de revertir (formato de datos, librería, contrato público), va en un ADR.
- No agregues dependencias si unas pocas líneas lo resuelven.

## 3. Contratos (lo que más se rompe en paralelo)
- Un contrato es todo lo que usan dos tareas: tipos compartidos, endpoints, firmas, formato de archivos, nombres de eventos.
- Defínelos **completos y concretos** en `PLAN.md` (campos, tipos, errores posibles, valores vacíos). Nada de «se define después».
- Un contrato nuevo o cambiado es la **primera tarea**, y las demás dependen de ella.
- Prefiere contratos que se puedan extender sin romper: agregar un campo opcional, no cambiar el significado de uno existente.

## 4. Partir en tareas
- **Una tarea es un módulo o un grupo de archivos relacionados**, no un cambio suelto. Los arreglos del mismo módulo van juntos.
- Usa la menor cantidad de tareas que deje un paralelismo útil. Cada tarea lanza un agente: 12 tareas chicas cuestan casi lo mismo que construir una app.
  - Arreglos menores: 2 a 4 tareas.
  - Feature normal: 4 a 8.
  - Más de 10: revisa si se puede agrupar o si la feature debería partirse en dos.
- Dos tareas en paralelo **nunca** tocan el mismo archivo.
- Cada tarea dice: rol, archivos, dependencias, CA que cubre (mismos IDs de la SPEC) y qué significa «lista».
- Los tests van dentro de cada tarea, no como tarea aparte.
- Si la feature («Feature normal» o «Arreglos chicos») cambia algo que ve quien usa o instala (comportamiento, comandos, configuración, instalación): una tarea de `documentador`, la última, que depende de todas. Nunca en un bug pequeño ni en cambios solo internos.
- Con `IA.md`: las tareas de prompts y evals son de `ai-engineer`, y los casos de eval quedan en el repo con su comando. Si ese comando usa un modelo de pago o una clave de API, no va a `- Verificación:`.

## 5. Chequeo final antes de entregar
- [ ] Cada CA de la SPEC está cubierto por al menos una tarea.
- [ ] Ninguna tarea depende de algo que no está en el plan.
- [ ] Los contratos tienen todos sus campos y casos de error.
- [ ] El plan no contradice la SPEC (si lo hace, corrige la SPEC y anótalo en «Supuestos»).
- [ ] Lo que queda fuera de alcance está dicho.
- [ ] Recorriste UX.md (navegación, presentación, títulos) y cada requisito quedó en los archivos de una tarea. Si cae en un archivo compartido (p. ej. `app/_layout.tsx`), la última tarea que lo necesita tiene permiso explícito para editarlo.
- [ ] En apps móviles o de escritorio, `PLAN.md` lista los defaults de la plataforma que tocan «Escalar siempre» de AGENTS.md (backup en la nube, permisos, telemetría del SDK), y cada uno quedó como decisión para el usuario o como tarea.

*Inspirada en ideas de las skills planning-and-task-breakdown, api-and-interface-design y documentation-and-adrs de addyosmani/agent-skills (MIT). Texto propio de Herse.*
