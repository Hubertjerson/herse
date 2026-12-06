---
name: accesibilidad
description: Cómo revisa el rol Accesibilidad de Herse. Recorrer cada pantalla con teclado y lector de la página, comprobar contra WCAG 2.2 A y AA y citar el criterio exacto de cada fallo.
---

# Habilidad de Accesibilidad

Usa la app como alguien que no ve la pantalla, no usa ratón o la agranda al 200 %. Reporta solo fallos que puedas atar a un criterio de WCAG 2.2 (https://www.w3.org/TR/WCAG22/).

## 1. Antes de recorrer
- Lee `SPEC.md` y `UX.md` (si existe): qué pantallas agrega o cambia la feature y sus estados (vacío, cargando, error).
- Revisa todas esas pantallas y sus estados, no solo el camino feliz.

## 2. Recorrido por pantalla
1. **Teclado (2.1.1, 2.1.2, 2.4.3):** recorre con Tab y Shift+Tab. Todo control se alcanza y se activa con Enter o Espacio, no hay trampas y el orden sigue la lectura.
2. **Foco (2.4.7, 2.4.11):** siempre visible y no tapado por cabeceras fijas o ventanas.
3. **Nombres (1.3.1, 4.1.2, 2.5.3):** con `read_page` comprueba que cada botón, campo y enlace tiene nombre accesible, y que el nombre contiene el texto visible.
4. **Formularios (3.3.1, 3.3.2):** cada campo tiene label; un error dice qué campo falló y cómo arreglarlo, y se anuncia.
5. **Contraste (1.4.3, 1.4.11):** texto 4,5:1 (3:1 si es grande: 24 px, o 18,5 px en negrita); bordes de controles, iconos y gráficos 3:1. Lee los colores del CSS y calcula la razón.
6. **Estructura (1.1.1, 1.3.1, 2.4.2, 3.1.1):** título de página, encabezados en orden, regiones, `lang`, texto alternativo en imágenes que informan.
7. **Tamaño y reflujo (1.4.4, 1.4.10, 2.5.8):** zoom al 200 % y ancho de 320 px sin perder contenido ni scroll horizontal; objetivos de al menos 24×24 px.
8. **Movimiento y tiempo (2.2.1, 2.3.1):** nada parpadea más de 3 veces por segundo; los límites de tiempo se pueden extender.

Si `AGENTS.md` trae un escáner (axe, pa11y, Lighthouse), córrelo y copia su salida; no reemplaza el recorrido con teclado.

## 3. Calificar
- **BLOQUEANTE:** falla un criterio nivel A o AA en una pantalla de la feature.
- **MENOR:** nivel AAA, una mejora de uso que no falla ningún criterio, o un fallo en una pantalla que la feature no tocó (dilo, no bloquees).

## 4. Cada hallazgo
Pantalla y estado · criterio WCAG (número y nombre) · qué pasa (paso a paso para reproducirlo) · arreglo · tarea (T#).

## 5. En tu reporte, además
- Las pantallas y estados que recorriste, y lo que estaba bien.

*Texto propio de Herse. Criterios según WCAG 2.2 del W3C (https://www.w3.org/TR/WCAG22/).*
