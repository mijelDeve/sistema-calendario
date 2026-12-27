# Diseño

> **Estado: aprobado el 2026-12-27.**
> Muestra visual: `docs/muestra/index.html` (ábrela en el navegador; cambia entre escritorio y celular según el ancho y tiene un botón de tema).

## Dirección

Una hoja de horario, no un tablero. La rejilla ocupa el centro y lo único con color fuerte es el presente.

- **El acento significa «ahora».** El azul tinta marca el día de hoy, la hora actual y lo seleccionado. Así, hoy se encuentra de un vistazo aunque la semana esté llena.
- **Lleno o contorno.** Lo que ya está comprometido (reuniones, hitos, entregas, cobros y eventos personales) tiene fondo. Las tareas, que son un plan mío, llevan solo contorno y casilla. Se distinguen sin mirar el color.
- **El color es del proyecto; el icono, del tipo.** Personas para reunión, rombo para hito, bandera para entrega, billete para cobro, una persona para personal y casilla para tarea.
- **Misma familia que los otros sistemas:** Figtree, los mismos radios, la barra lateral y la navegación inferior de Notas, y el menú «Sistemas».
- **Intensidad:** variación baja, movimiento bajo y densidad media (CALENDARIO.md §10).

## Color

Grises fríos y un solo acento.

| Token                  | Claro     | Oscuro    | Uso                                                |
| ---------------------- | --------- | --------- | -------------------------------------------------- |
| `--lienzo`             | `#F7F8F9` | `#121417` | Fondo, barras laterales y fines de semana          |
| `--superficie`         | `#FFFFFF` | `#191C20` | Rejilla, menús, panel inferior                     |
| `--superficie-hundida` | `#ECEEF1` | `#23272C` | Semana visible en el mes pequeño, fila señalada    |
| `--borde`              | `#DFE2E7` | `#2C3137` | Líneas de la rejilla y separadores                 |
| `--borde-fuerte`       | `#7C838E` | `#7A828E` | Bordes de botones y campos (≥ 3:1)                 |
| `--texto`              | `#191C21` | `#E8EAED` | Títulos y texto                                    |
| `--texto-secundario`   | `#464C56` | `#B4BAC3` | Horas de los eventos, metadatos                    |
| `--texto-tenue`        | `#5F6672` | `#929AA5` | Horas de la rejilla, tareas hechas                 |
| `--acento`             | `#2F4FB5` | `#9DB2F5` | Hoy, hora actual, selección, foco, botón principal |
| `--acento-texto`       | `#FFFFFF` | `#0F1833` | Texto sobre el acento                              |
| `--acento-suave`       | `#E5EAF8` | `#1F2947` | Pantalla actual en la navegación                   |
| `--peligro`            | `#B42318` | `#F38A80` | Eliminar, cambio rechazado                         |
| `--aviso`              | `#855600` | `#E7B54A` | Cruces, sin conexión, datos antiguos               |

Contraste medido sobre `--lienzo`, `--superficie` y `--superficie-hundida`: el texto queda entre 4.9:1 y 17:1; los bordes de controles, entre 3.2:1 y 4.8:1.

### Colores de los proyectos

Llegan de los otros sistemas y pueden ser cualquiera. Se conserva el tono y se ajusta la claridad hasta llegar a 4:1 contra la superficie en cada tema (`interfaz/color.ts`).

- **Fondo de lo comprometido:** 15 % del color sobre la superficie en claro y 22 % en oscuro.
- **Texto:** siempre `--texto`, nunca el color del proyecto.
- **Sin proyecto:** gris neutro.

## Tipografía

**Figtree** (OFL), servida por la propia app, con cifras tabulares.

| Uso                          | Tamaño / interlineado   | Peso |
| ---------------------------- | ----------------------- | ---- |
| Título del periodo           | 20 / 28 (móvil 22 / 28) | 640  |
| Número del día               | 17 / 26                 | 600  |
| Interfaz                     | 15 / 22 (móvil 16 / 24) | 450  |
| Título del evento en rejilla | 13 / 17                 | 580  |
| Metadatos y mes pequeño      | 13 / 18                 | 450  |
| Horas de la rejilla          | 12 / 14                 | 450  |

## Medidas

Base de 4 px. Radios: 8 px en controles, 12 px en menús y 18 px en el panel inferior. Sombra solo en lo que flota.

|                 | Celular                | Escritorio (≥ 1024 px)        |
| --------------- | ---------------------- | ----------------------------- |
| Barra izquierda | Panel inferior         | 256 px, se puede ocultar      |
| Panel derecho   | Panel inferior         | 288 px, se puede ocultar      |
| Hora            | 60 px de alto          | 60 px de alto                 |
| Controles       | 44 × 44 px como mínimo | 36 px de alto, filas de 32 px |

Entre 768 y 1023 px se usa la estructura de celular.

## Navegación

- **Celular:** Agenda, Calendario, Crear, Ajustes y Sistemas. Filtros y tareas sin día se abren desde la cabecera.
- **Escritorio:** mes pequeño, sistemas y proyectos, atrasadas y sin día a la izquierda. Junto al nombre, el menú de sistemas. La vista se cambia arriba de la rejilla.
- «Crear» está en el centro de la barra del celular y arriba de la barra izquierda en escritorio.
- La vista se elige entre Día, de 2 a 9 días, Semana, Mes y Agenda en escritorio, y entre Día, 3 días y Mes en el celular, que tiene la agenda en su propia pantalla.
- En el celular, el mes muestra hasta tres puntos por día y debajo la lista del día tocado.
- `Ctrl K` abre el menú de comandos, la única ventana sobre el calendario junto con la ayuda de atajos (`?`). En el celular se abre desde el panel de filtros.

## Movimiento

- Al soltar un evento, se acomoda en 160 ms. El panel inferior entra en 240 ms.
- `cubic-bezier(0.23, 1, 0.32, 1)`, solo `transform` y `opacity`.
- Cambiar de periodo, abrir un evento y todo lo que se hace con el teclado no se anima.
- Con `prefers-reduced-motion`, sin desplazamientos.

## Estados

- **Cargando:** la rejilla vacía aparece enseguida. Si hay copia, se muestra y se actualiza por detrás.
- **Día libre:** «Nada para hoy», y debajo los próximos días.
- **Fuente caída o datos antiguos:** «Proyectos: sin conexión, datos de hace 40 min», al pie de la barra izquierda y arriba de la agenda en el celular.
- **Sin conexión:** crear, mover y completar se desactivan con «Sin conexión: solo puedes consultar».
- **Cambio rechazado:** el evento vuelve a su lugar y un aviso dice el motivo.
- **Muchos eventos:** en la franja y en el mes, tres y «N más». En el horario, los superpuestos se escalonan para que se lea el título de ambos.
- **Títulos largos:** una línea con elipsis en la franja, los que quepan en el horario y completos en el panel.
- **Cruce:** «Se cruza con otra reunión» en la agenda y el detalle completo en el panel, con icono y texto.
