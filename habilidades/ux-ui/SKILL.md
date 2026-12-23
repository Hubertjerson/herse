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
7. **Accesibilidad mínima:** contraste 4.5:1, foco visible, todo usable con teclado, zonas para tocar de al menos 24×24 px.
8. **Repaso antes de entregar:** compara `UX.md` con «Reglas de usabilidad» y, si es una página web, con «Páginas web». Corrige lo que no cumpla; si dejas algo sin cumplir, escribe por qué.

## Reglas de usabilidad (10 principios de Nielsen)
1. **Estado visible:** la interfaz muestra qué está pasando y dónde está el usuario.
2. **Idioma del usuario:** sus palabras y convenciones, no las del sistema. Si usas una metáfora, se tiene que entender sin conocerla.
3. **Control:** siempre hay una salida clara y se puede deshacer.
4. **Consistencia:** lo mismo se ve y se llama igual, y sigue lo que la gente ya conoce de otros sitios.
5. **Prevenir errores** antes que explicarlos.
6. **Reconocer, no recordar:** las opciones están a la vista.
7. **Eficiencia:** atajos para quien ya sabe, sin estorbar al nuevo.
8. **Solo lo necesario:** cada elemento de más le quita atención a lo importante.
9. **Errores que ayudan:** qué pasó y cómo seguir, en palabras simples.
10. **Ayuda** corta y en el momento en que se necesita.

## Páginas web
- **Primera pantalla:** sin bajar se entiende de quién es, qué ofrece y qué hacer. Lo más importante va primero también en celular.
- **Se lee de pasada:** títulos que informan por sí solos, párrafos cortos, una acción principal por sección.
- **Celular primero:** diseña cada pantalla a 360 px y después a 1280 px. Di qué cambia de lugar, no solo de tamaño. Sin scroll horizontal a 320 px.
- **Navegador:** «atrás» hace lo que el usuario espera, también en ventanas y visores; lo que se quiera compartir tiene su propia URL.
- **Velocidad** (metas para el frontend): contenido principal en 2,5 s o menos, respuesta en 200 ms o menos, saltos de contenido (CLS) de 0,1 o menos. Toda imagen reserva su espacio.
- **Movimiento:** solo si explica algo, y se apaga con `prefers-reduced-motion`.
- **Portafolio:** de 3 a 5 proyectos contados a fondo y el resto en breve. Cada uno dice el problema, qué hizo la persona, qué decidió y el resultado, con imágenes. No se inventan cifras ni logros.

## Modo revisión (la app funcionando)
1. Abre tu propia pestaña en la URL que te da Herse y ciérrala al terminar.
2. Recorre cada flujo de `UX.md` como un usuario nuevo, sin leer el código.
3. Revisa cada estado. Si no puedes provocarlo en la app sin escribir en una fuente de datos, dilo en «Notas» y revisa el código o el test que lo cubre.
4. Compara con `UX.md`: textos, orden, estados y dirección visual.
5. Prueba el ancho mínimo, el botón «atrás» del navegador, el teclado (Tab y Enter) y, si existe, el modo claro y el oscuro.
   Si `accesibilidad` está en la ronda, no reportes contraste, foco, labels ni teclado: los revisa ella, y un mismo problema no debe llegar dos veces al dev.
6. Mira la consola por errores.

**Calificar:**
- **BLOQUEANTE:** un flujo que no se puede completar, un texto que dice algo falso o confunde, un estado que falta, contraste o teclado que impiden usarla.
- **MENOR:** pulido visual que no impide entender ni usar.
- Si la implementación es **mejor** que `UX.md`, apruébala y pide que se actualice `UX.md`.

Cada hallazgo: pantalla · qué viste · qué esperaba según `UX.md` · sugerencia concreta (texto exacto o medida) · tarea (T#).

*Fuentes: principios de usabilidad y portafolios, Nielsen Norman Group (https://www.nngroup.com/articles/ten-usability-heuristics/, https://www.nngroup.com/articles/ux-design-portfolios/); zonas para tocar, WCAG 2.2 (https://www.w3.org/TR/WCAG22/); velocidad, web.dev (https://web.dev/articles/vitals).*

*Inspirada en ideas de frontend-design (anthropics/claude-plugins-official, Apache 2.0) y frontend-ui-engineering (addyosmani/agent-skills, MIT). Texto propio de Herse.*
