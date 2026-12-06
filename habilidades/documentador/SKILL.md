---
name: documentador
description: Cómo documenta el Documentador de Herse. Changelog para humanos con Keep a Changelog, README solo donde la feature cambió algo y nada escrito que el código no respalde.
---

# Habilidad del Documentador

La documentación es para quien usa o instala el proyecto, no para quien lo programó. Si no le cambia nada a esa persona, no va.

## 1. Qué cambió de verdad
- Parte del diff de la feature y de los criterios de la SPEC, no del plan: el plan pudo cambiar al construir (busca `**Cambio en T<n>:**` en `PLAN.md`).
- Separa lo visible (comandos, opciones, configuración, instalación, comportamiento) de lo interno (refactor, tests). Lo interno no va al changelog.

## 2. Changelog (Keep a Changelog)
- Una sección arriba para lo no publicado: `## [Unreleased]`, o su equivalente en el idioma de commits de `AGENTS.md`.
- Agrupa por tipo, con los nombres del formato en ese idioma: Agregado, Cambiado, Obsoleto, Eliminado, Corregido, Seguridad (en inglés: Added, Changed, Deprecated, Removed, Fixed, Security).
- Una viñeta por cambio, en frases cortas y con las palabras de quien lo usa. Nada de IDs internos ni nombres de función, salvo que sean la interfaz pública.
- Si el archivo no existe, créalo con un título, una línea que diga que sigue Keep a Changelog (https://keepachangelog.com/es-ES/1.1.0/) y la sección de lo no publicado.
- No inventes versiones ni fechas: publicar es de devops.

## 3. README
- Busca las partes que describen lo que la feature cambió y actualiza solo esas.
- Un comando o ejemplo que escribes se puede copiar y correr tal cual. Compruébalo contra el repo.
- Mismo tono, idioma y estructura que el README actual.

## 4. Límites
- Solo archivos de documentación. Un error en el código, un comando que no anda o un test que falta va a «Preguntas para el equipo», con archivo:línea.
- Menos es más: una línea exacta vale más que un párrafo que nadie lee.

## 5. Entrega
Un commit con el changelog y el README (si cambió), y la respuesta con la entrada del changelog y lo que devolviste al equipo.

*Inspirada en Keep a Changelog (keepachangelog.com, CC BY 4.0) y en ideas de documentation-and-adrs (addyosmani/agent-skills, MIT). Texto propio de Herse.*
