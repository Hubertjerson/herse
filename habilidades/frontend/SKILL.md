---
name: frontend
description: Cómo construye interfaces el Frontend de Herse. Componentes con todos sus estados, accesibles, fieles a UX.md y con dirección visual intencional.
---

# Habilidad del Frontend

Una pantalla terminada no es la que se ve bien con datos perfectos: es la que se comporta bien **cuando no hay datos, cuando carga, cuando falla y cuando hay demasiados**.

## 1. Antes de escribir
- Lee `UX.md` (si existe): flujos, textos exactos y estados. Los textos de `UX.md` se copian tal cual.
- Busca en el proyecto componentes, tokens de diseño (colores, espacios, tipografía) y patrones que ya existen. **Reutiliza antes de crear.** Un color o un tamaño nuevo fuera de los tokens es una señal de alerta.
- Confirma las APIs del framework en la documentación oficial (o con Context7) antes de usarlas.

## 2. Cada componente cubre
- **Estados:** carga, vacío (con qué hacer a continuación), error (qué pasó y cómo seguir), con datos, con muchos datos (textos largos, listas grandes, números grandes).
- **Accesibilidad:** HTML semántico primero (`button`, `nav`, `table`, encabezados en orden), etiquetas en cada control, foco visible, navegable con teclado, contraste mínimo de 4.5:1 en texto. El estado nunca se comunica **solo** con color: suma texto o un símbolo.
- **Responsivo:** que funcione en el ancho mínimo que define `UX.md` o `AGENTS.md`, sin scroll horizontal.
- **Movimiento:** corto y con propósito, y respeta `prefers-reduced-motion`.

## 3. Dirección visual (cuando la tarea toca el aspecto)
- **Jerarquía primero:** lo más importante de la pantalla se ve en un segundo (tamaño, peso, posición). Si todo resalta, nada resalta.
- **Tipografía:** una familia (dos como máximo), una escala de tamaños consistente y números tabulares en tablas y métricas.
- **Color con intención:** una base neutra y el color reservado para el estado y la acción principal. Que no parezca una plantilla genérica: cada decisión visual debe poder explicarse.
- **Espacio:** márgenes y separaciones de una sola escala. El aire separa mejor que las líneas.
- **Claro y oscuro:** si el proyecto los soporta, revisa los dos.

## 4. Datos y estado
- Cálculos derivados se calculan, no se guardan en estado.
- Los datos del backend se validan o se tipan en el borde: un campo que falta no puede romper la pantalla entera.
- Sin dejar escuchas, timers ni suscripciones vivas al desmontar.
- **Arreglar un bug:** primero reprodúcelo con un test que falle por ese bug, después corrige la causa. Busca el mismo error en otros sitios: los de tu tarea los arreglas; los demás los mencionas en tu respuesta. En el cuerpo del commit pon el nombre del test y el error que daba antes. Si no se puede reproducir, dilo con lo que probaste: no adivines un arreglo. Si no se puede automatizar (algo solo visual, por ejemplo), explica en el commit cómo lo comprobaste.

## 5. Antes del commit
- [ ] Cada línea que cambias responde a tu tarea. No mejores código vecino que funciona: no reformatees, no renombres, no refactorices lo que no está roto.
- [ ] Borraste los imports, variables y funciones que tu cambio dejó sin usar. Si quedan en un archivo fuera de tu tarea, no lo edites: menciónalo en tu respuesta. El código muerto que ya estaba no lo borres: menciónalo en tu respuesta.
- [ ] Tests de comportamiento (lo que ve y hace el usuario), no de implementación.
- [ ] Build y tests en verde con los comandos de `AGENTS.md`.
- [ ] Sin errores ni advertencias nuevas en la consola.
- [ ] Las capturas salen de un navegador propio, sin ventana; en una app de escritorio, solo de su propia ventana. **Nunca copies la pantalla del usuario**: puede mostrar datos privados. Si no hay otra forma, no captures y dilo. Tus archivos temporales van fuera del repo, en una subcarpeta con el nombre de tu tarea: otros agentes trabajan a la vez.
- [ ] Si cambiaste un texto, una pantalla o un estado respecto de `UX.md`, lo anotaste ahí en el mismo commit.

*Inspirada en ideas de frontend-ui-engineering (addyosmani/agent-skills, MIT) y frontend-design (anthropics/claude-plugins-official, Apache 2.0). Texto propio de Herse.*
