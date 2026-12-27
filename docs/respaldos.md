# Respaldos de Calendario

Los eventos personales viven solo en esta base. Lo copiado de Mis Tareas y Proyectos se vuelve a descargar solo.

| Qué                               | Dónde está en el servidor                                                       |
| --------------------------------- | ------------------------------------------------------------------------------- |
| Base `calendario` (PostgreSQL 17) | Contenedor `calendario-db-1`, volumen `calendario_pgdata`. No publica su puerto |

## Respaldar y restaurar

```sh
scripts/respaldo/respaldar.sh /ruta/de/respaldos
scripts/respaldo/restaurar.sh calendario-FECHA.dump
```

Restaurar pide escribir `RESTAURAR`, detiene la app y reemplaza la base completa.

## Prueba de restauración

`scripts/respaldo/probar-restauracion.sh` hace el recorrido completo en un proyecto de Docker aparte (`calendario-prueba-respaldo`, puerto 3950), sin tocar la instalación real: crea un evento, respalda, borra todo, restaura y comprueba que vuelve igual. Se ejecutó con éxito el 27 de diciembre de 2026 en Docker local.

## Falta en el servidor

Cambian el servidor, así que se hacen con confirmación, paso a paso:

- **Databasus:** agregar la base `calendario` (servidor `calendario-db-1`, puerto 5432, red `calendario_default`), diaria, con las otras.
- **DbGate:** volver a ejecutar `instalar-dbgate.sh` para ver la base nueva.
