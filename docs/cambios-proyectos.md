# Cambios necesarios en Proyectos

> **Hecho el 2026-12-27:** hitos, entregas, clave de solo lectura (`CALENDARIO_CLAVE_HASH`) y tipo, `id` y color en lo que envía a Mis Tareas. Lo de abajo se conserva como referencia.
>
> **Falta:** reuniones y cobros, cuando Proyectos los tenga. El calendario ya los acepta.

Para hacerse en su propio repositorio (`proyecto-proyectos`). Revisado el 2026-12-27 sobre su código y su `CLAUDE.md` §10.2.

## Qué hay hoy

| Necesito              | Estado actual                                                                          |
| --------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/v1/eventos` | No existe. Está especificado en §10.2, pero la aplicación no tiene ninguna ruta de API |
| Reuniones             | **No existen todavía:** ni tabla ni pantalla. Son la etapa 3 de Proyectos              |
| Cobros                | No existen. Son la etapa 5                                                             |
| Hitos                 | Existen: tareas de tipo `hito`, con un solo día                                        |
| Entregas              | Existen: `fecha_limite` del proyecto                                                   |
| Color del proyecto    | Un nombre de una paleta de 7 (`naranja`, `aguamarina`…), no un hexadecimal             |
| Tokens                | No existen                                                                             |

Con lo que hay hoy, el calendario podría mostrar **hitos y entregas**. Las reuniones llegarán cuando Proyectos las tenga.

## Problema: los hitos se verían dos veces

Proyectos copia a Mis Tareas **todas** sus tareas, hitos incluidos, y la copia no dice que es un hito. El calendario recibiría cada hito dos veces: como tarea desde Mis Tareas y como hito desde Proyectos. La especificación prohíbe eliminar duplicados comparando títulos.

**Recomendado:** que Proyectos envíe el tipo y Mis Tareas lo guarde, para no incluir los hitos en `/api/v1/eventos`. Siguen viéndose en Mis Tareas como hasta ahora.

## Cambios

1. **`GET /api/v1/eventos?desde&hasta&cursor`,** con el formato de `CALENDARIO.md` §6:

   | Tipo      | De dónde sale                                                   | `id`             |
   | --------- | --------------------------------------------------------------- | ---------------- |
   | `hito`    | Tarea de tipo `hito`, no archivada, en un proyecto no archivado | `hito-<uuid>`    |
   | `entrega` | `fecha_limite` del proyecto                                     | `entrega-<uuid>` |
   | `reunion` | Cuando exista. Inicio y fin en UTC                              | `reunion-<uuid>` |
   - `fin` inclusivo en los de todo el día.
   - No envía tareas comunes: esas llegan solo desde Mis Tareas.
   - `estado`: un hito `hecha` llega como `realizada`; lo demás, como `programada`.

2. **`proyecto: { id, nombre, color }`** en cada evento, con el color en hexadecimal.
3. **Un token de solo lectura** para el calendario, guardado como hash (§10).
4. **En lo que envía a Mis Tareas:** el tipo (`tarea` o `hito`), y el `id` y el color del proyecto. El `id` debe ser el mismo en ambos sistemas para que el calendario reconozca el proyecto.
