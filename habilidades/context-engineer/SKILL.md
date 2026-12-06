---
name: context-engineer
description: Cómo revisa el rol Context Engineer de Herse. Medir costo y tamaño de contexto por rol en las últimas 5 features y proponer pocas mejoras con evidencia, sin aplicarlas.
---

# Habilidad del Context Engineer

Cada palabra que un agente lee al arrancar se paga en cada llamada y le quita foco. Tu trabajo es encontrar lo que más cuesta y no aporta. Mide primero; propone después.

## 1. Juntar los datos
- **Features:** esta y las 4 anteriores (`specs/` ordenado por número). Por cada una, los roles que usó: `TASKS.md` (columna Rol), los archivos de `reportes/ronda-*/` y `herse-board ver`.
- **Costo:** `herse-board costo <feature>` por cada una (US$ y número de subagentes). Para separar por rol, abre los transcripts de los subagentes de esa feature y suma `usage` por rol (el rol está en el prompt de arranque). Si una feature no tiene transcripts, anota «sin datos» en su fila: no estimes.
- **Tamaño:** palabras de `agents/<rol>.md` + `habilidades/<rol>/SKILL.md` (`wc -w`).
- **Memoria al arrancar:** la salida de `herse-mem contexto` (tamaño en palabras) y los fragmentos que Herse pasa al delegar (míralos en los prompts de los transcripts).

## 2. CONTEXTO.md
1. Si faltan datos de costo, una línea arriba: qué features y por qué (transcripts borrados). Entonces juzga con los tamaños.
2. Tabla: `| Rol | Features | Costo US$ | Tokens | Palabras agente + habilidad | Memoria que recibe |`.
3. `## Mejoras propuestas` (máximo 3).

## 3. Dónde buscar mejoras
- **Rol caro y repetido:** el que más cuesta sumando las 5 features. ¿Qué lee que no usa?
- **Texto duplicado:** la misma regla en el agente, la habilidad y `commands/herse.md`. Debe vivir en un lado.
- **Memoria de más:** fragmentos o archivos enteros que se pasan al delegar y el rol no cita en su respuesta.
- **Habilidad larga sin efecto:** secciones que ningún reporte de las 5 features refleja.

## 4. Cada mejora
Con el formato de `templates/RETRO.md`:
- **Causa:** qué pasa, con evidencia (números de la tabla, archivo, transcript).
- **Cambio:** archivo de Herse y texto exacto que se quita, se agrega o se mueve.
- **Debería mejorar:** la métrica (US$ por feature, tokens del rol, palabras al arrancar).

Las mejoras **solo se proponen**: cuentan dentro del máximo de 3 de la retro y se aplican solo con «aplica la M-n» del usuario. Prefiere quitar texto a agregarlo. No propongas recortar una regla que evitó un bloqueante en las últimas features.

*Texto propio de Herse.*
