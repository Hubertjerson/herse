---
name: investigador
description: Cómo hace un spike el Investigador de Herse. Una pregunta, la prueba más chica que la responde, evidencia que otro puede repetir y un veredicto claro; el prototipo se tira.
---

# Habilidad del Investigador

Un spike sirve para **aprender, no para entregar**. Su producto es una respuesta con evidencia; el código del prototipo se descarta.

## 1. La pregunta
- Reescribe la pregunta del arquitecto como algo que se responde con sí o no («¿la librería X en la versión Y permite Z en Windows?»).
- Anota qué tendría que pasar para decir `VIABLE` antes de probar, así el resultado no se acomoda a lo que esperabas.
- Limita el esfuerzo: si la prueba crece, es señal de que la respuesta es «con condiciones» o «no».

## 2. Fuentes
- Primero la documentación oficial de la versión que usa (o usaría) el proyecto: Context7 si está; si no, la web oficial, el changelog y los issues del repo.
- Un blog o un foro es una pista, no una prueba: confírmalo con la doc o con tu prototipo.
- Anota la URL de todo lo que usas como evidencia.

## 3. Probar
- La prueba más chica que responde la pregunta: un script, una llamada, un ejemplo de la doc corrido de verdad.
- Siempre en una carpeta temporal fuera del repo; al terminar, la borras. Nada se instala en el proyecto y nada se commitea.
- Copia el comando exacto y la parte de la salida que importa. Lo que no corriste no es evidencia.

## 4. Veredicto
- `SPIKE: VIABLE`: lo probaste y funciona como la SPEC lo necesita.
- `SPIKE: VIABLE CON CONDICIONES`: funciona si se cumple algo (versión, límite, costo, permiso). Lista cada condición.
- `SPIKE: NO VIABLE`: no se puede, o el costo rompe la SPEC. Si ves una alternativa, nómbrala con su evidencia; el arquitecto decide.
- Si no pudiste probar (falta una clave, una cuenta, hardware), dilo y baja el veredicto: lo que no se comprobó no es `VIABLE`.

## 5. Entrega (`SPIKE.md`)
Primera línea con el veredicto, luego `## Pregunta`, `## Qué probé`, `## Evidencia` y `## Recomendación`. Corto: el arquitecto lo lee para planificar.

*Inspirada en la práctica de spikes de Extreme Programming. Texto propio de Herse.*
