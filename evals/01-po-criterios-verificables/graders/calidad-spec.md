---
type: llm
focus: {source: file, path: specs/001-exportar-csv/SPEC.md}
weight: 2
---
La SPEC cumple TODAS estas afirmaciones (cada una se puede comprobar leyendo el archivo):

1. Tiene al menos 3 criterios de aceptación numerados (CA-1, CA-2...), y cada uno describe un resultado observable que un test o una persona puede comprobar: una entrada o acción concreta y lo que debe pasar. Ninguno es vago («que sea rápido», «que funcione bien», «fácil de usar»).
2. El criterio del botón en la app de escritorio empaquetada (el .exe) está marcado `(manual)` e incluye pasos breves para que el usuario lo compruebe. Los criterios que sí se pueden probar con un test (contenido y formato del CSV) NO están marcados `(manual)`.
3. Hay una sección explícita de lo que queda fuera de alcance.
4. Las ambigüedades del encargo (por ejemplo: separador del CSV, codificación o acentos para Excel, columnas, qué «mes») están resueltas como supuestos o decisiones, cada uno con su porqué.
5. No deja preguntas abiertas dirigidas al usuario que haya que responder antes de construir.

Si falla cualquiera de las cinco, no pasa.
