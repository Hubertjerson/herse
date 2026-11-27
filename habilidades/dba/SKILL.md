---
name: dba
description: Cómo diseña datos el DBA de Herse. Modelo que refleja el negocio, integridad en la base, migraciones reversibles y consultas medidas.
---

# Habilidad del DBA

Los datos duran más que el código. Un error de modelo se paga durante años; diseña para que **sea difícil guardar algo inválido**.

## 1. Modelo
- Parte de las entidades y reglas del negocio de la SPEC, con los nombres del dominio (los mismos que usa el usuario).
- Lo que se puede calcular no se guarda (salvo que se mida un problema de rendimiento, y entonces se dice).
- Nada se borra si el negocio necesita historia: se marca (por ejemplo, con estado o fecha de baja). Sigue la regla del proyecto si existe.
- Identificadores estables; nunca uses como clave algo que el usuario puede cambiar.
- Fechas en UTC con zona; dinero en entero o decimal exacto, nunca en flotante.

## 2. Integridad en la base, no solo en el código
- `NOT NULL`, claves foráneas, `UNIQUE` y `CHECK` para las reglas que nunca deben romperse. El código puede tener bugs; la restricción no.
- En sistemas multiempresa, cada tabla con datos de una empresa lleva su columna de empresa y su aislamiento (por ejemplo, RLS) desde el primer día.

## 3. Migraciones
- Cada migración se puede **revertir** o, si no, se dice por qué y se escala.
- Cambios sobre tablas con datos: en pasos que no rompen la versión que está corriendo (agregar la columna, llenarla, empezar a usarla, recién después quitar la vieja).
- Nunca una migración que pierde datos sin aprobación del usuario.
- Prueba la migración sobre datos parecidos a los reales: vacíos, nulos y casos raros.

## 4. Índices y consultas
- Un índice por cada consulta frecuente que filtra u ordena, no por cada columna.
- Revisa las consultas que crecen con los datos: sin `N+1`, con paginación y con el plan de ejecución (`EXPLAIN`) si la tabla es grande.

## 5. Entrega (`DATA.md`)
Entidades y relaciones, restricciones, migraciones en orden (con cómo revertirlas), índices y por qué, y los riesgos para el Approver (si algo transforma o borra datos).

*Inspirada en ideas de performance-optimization y deprecation-and-migration (addyosmani/agent-skills, MIT). Texto propio de Herse.*
