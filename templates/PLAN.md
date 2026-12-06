# PLAN <NNN> — <Nombre de la feature>

## Enfoque
<Cómo se resuelve, en 3-6 líneas. Qué se reutiliza del código existente.>

## Contratos
<!-- Lo que backend y frontend acuerdan antes de trabajar en paralelo. -->
```
POST /api/...   body: {...}   →  200 {...} | 400 {error}
```

## Archivos
| Archivo | Cambio |
|---|---|
| `src/...` | nuevo / modificado: ... |

## Módulos que toca
<!-- Una línea por módulo: carpeta o archivo principal, `tabla: <nombre>`, `contrato: <método ruta>`. Herse lo compara con las otras features en curso. -->
- `src/...`
- tabla: ...

## Riesgos
- <Qué puede salir mal y cómo se mitiga.>

## Decisiones
- <Decisión> → ADR `docs/adr/NNNN-...md` (si aplica)
