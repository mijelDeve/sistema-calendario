# Cambios necesarios en Mis Tareas

> **Hecho el 2026-12-27.** El contrato final está en `docs/api.md` de Mis Tareas. Diferencias con lo propuesto abajo, que se conserva como referencia:
>
> - La clave va en `API_KEYS` con el nombre reservado `calendario`, no en una variable aparte. Solo sirve para el calendario.
> - `enlace` es relativo (`/?tarea=<uuid>`), así que no hace falta otra variable con la dirección pública.
> - `?sinFecha=true` devuelve solo las pendientes.
>
> `PATCH …/planificacion` ya existe; el calendario lo usará en la etapa 4.

Para hacerse en su propio repositorio (`proyecto-organizacion-diaria`). Revisado el 2026-12-27 sobre su código y `docs/api.md`.

## Qué hay hoy

| Necesito                | Estado actual                                                                |
| ----------------------- | ---------------------------------------------------------------------------- |
| `GET /api/v1/eventos`   | No existe. Solo hay `/api/v1/tasks` y `/api/v1/categories`                   |
| Leer todas las tareas   | No se puede: cada clave de `API_KEYS` ve solo las tareas de su propio origen |
| `PATCH …/planificacion` | No existe                                                                    |
| Hora y duración         | No existen. La tarea guarda solo un día, `due_date` (`date`)                 |
| Permisos por clave      | No existen: toda clave puede crear, cambiar y eliminar lo suyo               |
| Proyecto de la tarea    | Solo el nombre, en `source_group`. No hay `id` ni color                      |
| Enlace a una tarea      | No hay dirección que abra una tarea concreta                                 |
| Control de versión      | `updated_at` existe, pero ningún cambio lo comprueba                         |

## Decisión previa: el día planeado necesita su propio campo

Revisado en Proyectos (`sincronizacion.ts`):

- **No lee `dueDate` de vuelta.** De Mis Tareas solo toma el estado, así que mover una tarea aquí no cambia el proyecto.
- **Pero lo vuelve a escribir.** Envía `dueDate = fechaFin` cada vez que cambia algo de la tarea en Proyectos (título, estado, nombre del proyecto). Si el calendario guardara el día planeado en `due_date`, **un cambio de título en Proyectos borraría la planificación**.

**Recomendado:** agregar `planned_date`. `due_date` queda como fecha límite, que además sirve para advertir cuando el día elegido la supera. El día de una tarea pasa a ser `planned_date`, o `due_date` si no se ha planificado; con esa regla, las vistas de Mis Tareas siguen funcionando igual.

## Cambios

1. **Migración en `tasks`:** `planned_date` (`date`, opcional), `start_time` (`time`, opcional) y `duration_minutes` (`integer`, opcional). Restricciones: los dos juntos o ninguno, solo si hay día, y duración entre 15 y 1440.
2. **Clave propia para el calendario,** aparte de `API_KEYS`, por ejemplo `CALENDAR_API_KEY`. Lee tareas de todos los orígenes y planifica. No sirve en `/api/v1/tasks`.
3. **`GET /api/v1/eventos?desde&hasta&cursor`** y **`?sinFecha=true`,** con el formato de `CALENDARIO.md` §6:

   | Campo                        | De dónde sale                                                                                 |
   | ---------------------------- | --------------------------------------------------------------------------------------------- |
   | `id`                         | `tarea-<uuid>`                                                                                |
   | `origen`, `tipo`             | `mis-tareas`, `tarea`                                                                         |
   | `todoElDia`, `inicio`, `fin` | Sin hora: el día, en ambos. Con hora: inicio e inicio + duración, en UTC desde `APP_TIMEZONE` |
   | `estado`                     | `todo` → `por_hacer`, `in_progress` → `en_progreso`, `done` → `hecha`                         |
   | `proyecto`                   | `sourceGroup`. Ver el punto 6                                                                 |
   | `enlace`                     | Dirección pública de la app más la tarea. Ver el punto 5                                      |
   | `modificadoEn`               | `updated_at`                                                                                  |

   `desde` y `hasta` son inclusivos. Los hábitos y los hitos no se envían. Hoy los hitos de Proyectos llegan como tareas comunes, sin nada que los distinga: ver `docs/cambios-proyectos.md`.

4. **`PATCH /api/v1/tareas/{id}/planificacion`:** acepta `dia`, `horaInicio`, `duracionMinutos`, `completada` y `modificadoEn`.
   - `dia: null` borra también la hora. `horaInicio: null` la deja de todo el día.
   - Si `modificadoEn` no coincide con `updated_at`, responde `409` con el evento actual. La comprobación va en el mismo `UPDATE`, para que dos cambios simultáneos no se pisen.
   - `completada: false` devuelve la tarea a `todo`.
   - Responde el evento actualizado.
5. **Abrir una tarea por dirección,** por ejemplo `/?tarea=<uuid>`, y una variable con la dirección pública de la app para construir `enlace`.
6. **Proyecto con `id` y color.** Proyectos tendría que enviarlos al crear la tarea, o el calendario mostraría el nombre con un color derivado de él. El mismo `id` debe llegar desde ambos sistemas para que el filtro por proyecto los una.
