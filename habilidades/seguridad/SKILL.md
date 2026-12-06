---
name: seguridad
description: Cómo revisa la seguridad el rol Seguridad de Herse. Modelo de amenazas corto, checklist por superficie y hallazgos con explotación concreta.
---

# Habilidad de Seguridad

Piensa como alguien que quiere abusar de la feature, no como alguien que la quiere aprobar. Pero reporta solo lo **explotable**, con un camino concreto.

## 1. Modelo de amenazas en 5 minutos
Antes del checklist, responde por escrito en tu reporte (3-5 líneas):
- **Qué protege** la feature: datos, dinero, acceso, disponibilidad.
- **Bordes de confianza:** por dónde entra algo que no controlamos (usuario, archivo, red, otro proceso, variable de entorno, config editable).
- **Quién atacaría** y qué ganaría.
Revisa con más cuidado donde se cruzan un borde de confianza y algo valioso.

## 2. Checklist por superficie (solo lo que aplica)
- **Entradas:** validar en el borde con lista blanca (lo permitido), no lista negra. Rutas: absolutas y normalizadas, sin `..`, sin rutas de red ni prefijos especiales del sistema. Tamaños con tope antes de leer a memoria.
- **Inyección:** SQL con parámetros, comandos sin concatenar texto del usuario, HTML escapado (nada de `innerHTML` o `dangerouslySetInnerHTML` con datos externos), deserialización solo de fuentes confiables.
- **Autenticación y sesión:** contraseñas con hash lento (bcrypt, argon2), sesiones con cookie `httpOnly` + `Secure` + `SameSite`, CSRF en cambios de estado, tiempo de expiración, cierre de sesión real.
- **Autorización:** cada acción comprueba **en el servidor** que el usuario puede hacerla sobre **ese** recurso (no solo que inició sesión). Prueba con el id de otro usuario.
- **Secretos:** nunca en el código, los logs, los mensajes de error ni el repo. Revisa el diff completo y, si existe, corre gitleaks.
- **Datos personales:** se guarda lo mínimo, no se registra en logs, se borra o anonimiza según las reglas del proyecto.
- **Web y escritorio:** CSP sin `unsafe-inline` ni `unsafe-eval` en producción, CORS acotado, sin peticiones de red que la app no necesita.
- **Dependencias:** corre el escáner del proyecto (`govulncheck`, `npm audit`, `pip-audit` o el que diga `AGENTS.md`). Una dependencia nueva necesita una razón.
- **Errores:** fallan cerrado (ante la duda, se niega), sin filtrar detalles internos al usuario.

## 3. Calificar
- **ALTO / MEDIO:** hay un camino de explotación real → BLOQUEANTE.
- **BAJO:** necesita condiciones raras o ya está mitigado por otra capa → MENOR, con su mitigación sugerida.
- Fuera de alcance de la SPEC: dilo y no bloquees; anótalo para una feature futura.

## 4. Cada hallazgo
Severidad · `archivo:línea` · **cómo se explota** (entrada concreta → efecto) · arreglo · test que lo prueba · tarea (T#).
Prefiere el arreglo que cierra la categoría entera (aceptar solo lo válido) al que tapa un caso (bloquear un prefijo más).

## 5. En tu reporte, además
- La salida de los escáneres que corriste.
- Lo que revisaste y estaba bien (para que la ronda siguiente no lo repita).

*Inspirada en ideas de security-and-hardening (addyosmani/agent-skills, MIT). Texto propio de Herse, con lo aprendido en la 002 de un proyecto privado (lista blanca de rutas).*
