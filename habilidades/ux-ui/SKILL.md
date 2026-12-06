---
name: ux-ui
description: Cómo diseña y revisa UX/UI en Herse. Flujos, estados y textos en UX.md, dirección visual con intención, y revisión de la app funcionando contra lo diseñado.
---

# Habilidad de UX/UI

Diseñas para alguien que **mira de pasada y tiene que entender en un segundo**. Lo que no se entiende sin explicación, se rediseña.

## Modo diseño (escribes `UX.md`)
1. **Para quién y para qué:** en 2 líneas, quién usa la pantalla y qué decisión toma con ella.
2. **Flujos:** los pasos del usuario, del principio al resultado. Incluye cómo vuelve atrás y cómo sale de un error.
3. **Pantallas:** por cada una, qué muestra en orden de importancia. Lo primero que se ve tiene que ser lo que más importa.
4. **Estados de cada pantalla:** carga, vacío, error, con datos y con demasiados datos. El vacío dice qué hacer a continuación. El error dice qué pasó y cómo seguir, sin culpar al usuario.
5. **Textos exactos:** botones con verbo («Agregar proyecto», no «Aceptar»), mensajes cortos, mismo término para la misma cosa en toda la app. El frontend los copia tal cual.
6. **Dirección visual:** define la intención en pocas reglas que el frontend pueda aplicar:
   - jerarquía (qué es grande, qué es secundario);
   - paleta: base neutra y color solo para el estado y la acción principal; el estado nunca solo con color;
   - tipografía: una escala de tamaños y números tabulares en métricas;
   - espacio: una escala de separaciones;
   - qué se evita: lo genérico, la decoración sin función.
   Usa los tokens del proyecto si existen. Si no, propón pocos y con nombre.
7. **Accesibilidad mínima:** contraste 4.5:1, foco visible, todo usable con teclado.

## Modo revisión (la app funcionando)
1. Abre tu propia pestaña en la URL que te da Herse y ciérrala al terminar.
2. Recorre cada flujo de `UX.md` como un usuario nuevo, sin leer el código.
3. Revisa cada estado. Si no puedes provocarlo en la app sin escribir en una fuente de datos, dilo en «Notas» y revisa el código o el test que lo cubre.
4. Compara con `UX.md`: textos, orden, estados y dirección visual.
5. Prueba el ancho mínimo, el teclado (Tab y Enter) y, si existe, el modo claro y el oscuro.
   Si `accesibilidad` está en la ronda, no reportes contraste, foco, labels ni teclado: los revisa ella, y un mismo problema no debe llegar dos veces al dev.
6. Mira la consola por errores.

**Calificar:**
- **BLOQUEANTE:** un flujo que no se puede completar, un texto que dice algo falso o confunde, un estado que falta, contraste o teclado que impiden usarla.
- **MENOR:** pulido visual que no impide entender ni usar.
- Si la implementación es **mejor** que `UX.md`, apruébala y pide que se actualice `UX.md`.

Cada hallazgo: pantalla · qué viste · qué esperaba según `UX.md` · sugerencia concreta (texto exacto o medida) · tarea (T#).

*Inspirada en ideas de frontend-design (anthropics/claude-plugins-official, Apache 2.0) y frontend-ui-engineering (addyosmani/agent-skills, MIT). Texto propio de Herse.*
