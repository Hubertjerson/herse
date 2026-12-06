# Herse

Un equipo de agentes para Claude Code. Le dices qué quieres construir y Herse lo especifica, lo reparte entre roles especializados (producto, arquitectura, backend, frontend, QA, revisión, seguridad, documentación, rendimiento, investigación, accesibilidad, IA...), lo revisa y te entrega la rama lista para PR.

## Cómo trabaja

1. **Spec:** escribe qué se va a construir y anota lo que decidió por ti.
2. **Plan:** divide el trabajo en tareas.
3. **Desarrollo en paralelo:** varios agentes programan a la vez, cada uno en su propia copia del repo.
4. **Rondas de revisión:** QA, revisión de código y, si aplica, seguridad, rendimiento y accesibilidad prueban el resultado; si algo falla, vuelve al desarrollador.
5. **Aprobación:** un agente decide si está listo o si necesita que lo veas tú.
6. **Reporte corto:** qué se hizo y qué decidió por ti.

Solo te pide algo al final. **Nunca hace push sin tu permiso.**

## Requisitos

- [Claude Code](https://docs.claude.com/claude-code)
- Node 24 o superior
- Opcional: la extensión Claude in Chrome, para que QA y UX/UI prueben la app en el navegador

## Instalar

En Claude Code:

```
/plugin marketplace add Hubertjerson/herse
/plugin install herse@herse-local
```

## Primer uso

Desde la carpeta de tu proyecto:

```
/herse:iniciar-proyecto              # una vez por repo
/herse:herse "quiero un login con Google"
/herse:estado                        # en qué va todo
```

**Opcional, consola Herse (PowerShell):** con esta función en tu perfil (`notepad $PROFILE`), escribir `herse` en la carpeta del proyecto abre Claude Code con Herse como agente principal; `herse "quiero X"` además lanza el encargo.

```powershell
function herse {
    $env:HERSE_SESION = '1'; $env:HERSE_HOME = '<carpeta-del-plugin>'
    try { claude --agent herse:herse @args }
    finally { Remove-Item Env:HERSE_SESION, Env:HERSE_HOME -ErrorAction SilentlyContinue }
}
```

`<carpeta-del-plugin>` es donde quedó instalado Herse; con el marketplace suele ser `~\.claude\plugins\cache\herse-local\herse\<versión>`.

## Qué queda en tu repo

- `AGENTS.md`: stack, comandos y reglas del proyecto.
- `specs/`: una carpeta por feature (spec, plan, tareas y reportes).
- `docs/adr/`: decisiones técnicas permanentes.

## Privacidad

La memoria (`~/.herse/`) y los registros (`.herse/` en tu repo, ignorado por git) quedan solo en tu PC y nunca se suben. No guardan código: solo resúmenes y metadatos.

## Herse Panel

Para ver a los agentes trabajar en vivo (tokens, costo, avance de cada feature): [Herse Panel](https://github.com/Hubertjerson/herse-panel). Descarga en Releases.

## Licencia

MIT, ver [LICENSE](LICENSE).

---

¿Quieres contribuir o entender las piezas internas? Ver [docs/como-funciona.md](docs/como-funciona.md).
