---
name: performance
description: Cómo revisa el rendimiento el rol Performance / SRE de Herse. Medir antes de opinar, buscar lo que empeora con los datos y juzgar contra la SPEC o Core Web Vitals.
---

# Habilidad de Performance

Lo que hoy va rápido con 10 filas puede caerse con 100 000. Busca eso. Pero reporta solo lo que **mediste** o lo que **crece con los datos** por cómo está escrito, nunca una corazonada.

## 1. Qué cuenta como lento
- **Si la SPEC tiene un criterio numérico** (tiempo de respuesta, filas, memoria): ese es el umbral. Mídelo.
- **Si no lo tiene y hay pantallas web:** los umbrales «buenos» de Core Web Vitals (https://web.dev/articles/vitals): LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1.
- **APIs sin criterio:** no hay estándar público. No inventes un número: juzga solo los patrones del punto 2.

## 2. Patrones que crecen con los datos (BLOQUEANTE)
- **N+1:** una consulta dentro de un bucle sobre resultados de otra. Pide una sola consulta con join o `IN`.
- **Sin límite:** listado o búsqueda que trae todo, sin paginación ni `LIMIT`.
- **Sin índice:** filtro u orden sobre una columna de una tabla nueva o que crece, sin índice. Confírmalo con el plan de la consulta (`EXPLAIN`, `EXPLAIN QUERY PLAN`) si la base está a mano.
- **Todo a memoria:** leer un archivo o tabla entera para quedarse con una parte.
- **Trabajos en segundo plano** sin tiempo máximo, con reintentos sin tope o que bloquean la respuesta al usuario.

## 3. Medir
- Primero el diff (`git diff <base>...HEAD`): ubica consultas, bucles, endpoints y pantallas nuevas.
- Mide lo que puedas con lo que hay: el plan de la consulta, el tiempo de un endpoint con `curl -w "%{time_total}"` contra la URL que te dio Herse (varias veces, quédate con la mediana), un test con datos grandes si el proyecto lo permite.
- Pantallas: si hay una herramienta del proyecto (Lighthouse, un script de `AGENTS.md`), córrela y copia los números.
- Cada medición va a `## Medido`: comando exacto y resultado. Lo que no pudiste medir, dilo y por qué.

## 4. Operación
- Los errores y los trabajos lentos dejan un log con contexto (qué, con qué id, cuánto tardó). Si un fallo en producción sería invisible, es MENOR con su arreglo.
- Secretos o datos personales en logs: no es tuyo, es de seguridad. No lo dupliques.

## 5. Cada hallazgo
BLOQUEANTE o MENOR · `archivo:línea` · qué mediste o viste · cómo empeora (con cuántos datos se nota) · arreglo · tarea (T#).
Una optimización que no cambia un número medido ni un patrón del punto 2 es MENOR, nunca bloquea.

## 6. En tu reporte, además
- Lo que revisaste y estaba bien (para que la ronda siguiente no lo repita).

*Texto propio de Herse. Umbrales de Core Web Vitals según web.dev (https://web.dev/articles/vitals).*
