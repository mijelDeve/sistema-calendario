# Calendario unificado

> Especificación para construir el proyecto con Claude Code.
> Lee el documento completo antes de escribir código. Construye **una etapa a la vez** (sección 13) y detente al final de cada una para que la revise.

## Reglas principales

1. **SIN LOGIN.** No hay inicio de sesión, usuarios, contraseñas, roles ni sesiones. No agregues autenticación ni campos `usuarioId`. Los tokens entre sistemas (sección 6) no son un login: los usa el servidor y yo nunca los veo en la interfaz.
2. **Next.js** con TypeScript.
3. **Arquitectura hexagonal + Screaming Architecture.**
4. **Móvil primero.**
5. **Skills de diseño obligatorias:** Emil Kowalski y Taste Skill.
6. **Usabilidad al estilo de Notion Calendar** (sección 9): rápido, con teclado, arrastrando y sin salir de la vista. Se toma su forma de uso, no su marca ni su apariencia.
7. **Cada dato tiene un solo dueño.** El calendario solo es dueño de los eventos personales. Las tareas se cambian a través de `mis-tareas` y las reuniones, en `proyectos`.

## 1. Objetivo

Ver en un solo lugar todo lo que tiene fecha en mis sistemas y responder:

1. ¿Qué tengo hoy?
2. ¿Cómo viene la semana?
3. ¿Qué día estoy sobrecargado o tengo un cruce?

Y permitir reorganizar el día en segundos, sin abrir formularios.

Aplicación web para una sola persona, en español.

## 2. De dónde sale cada cosa

```text
proyectos ──► tareas ──► mis-tareas ──► tareas ─────────┐
    │                                                   ├──► calendario
    └──► reuniones, hitos, entregas y cobros ───────────┤
                                eventos personales ─────┘
```

| Qué | Dueño único | Qué puedo hacer desde el calendario |
|---|---|---|
| Tareas, sean o no de un proyecto | `mis-tareas` | Mover de día u hora, cambiar duración y completar |
| Reuniones, hitos, fechas límite y cobros | `proyectos` | Ver y abrir en su sistema |
| Eventos personales: citas, cumpleaños, viajes | `calendario` | Crear, editar, mover y eliminar |

**Por qué hay dos fuentes externas:** `mis-tareas` recibe de `proyectos` solo las tareas. Las reuniones no son tareas, así que leer únicamente `mis-tareas` las dejaría fuera.

**Sin duplicados:**
- Las tareas de proyectos se leen **solo** desde `mis-tareas`, nunca también desde `proyectos`.
- Los hitos se leen **solo** desde `proyectos`. Si `mis-tareas` también los guarda, no debe enviarlos al calendario.
- Nunca eliminar duplicados comparando títulos.

## 3. Alcance

### Versión 1
- Vistas de agenda, día, semana, mes y cantidad libre de días
- Uso al estilo de Notion Calendar: arrastrar, panel lateral, menú de comandos y teclado
- Eventos personales propios, con repetición simple
- Planificar tareas arrastrándolas al calendario
- Conexión con `mis-tareas` y `proyectos`
- Filtros por tipo, sistema y proyecto
- Tareas atrasadas y tareas sin día asignado
- Aviso de cruces entre reuniones
- Estado de cada conexión y última actualización
- Consulta sin conexión de lo último descargado

### Versión 2
- Mover reuniones, a través de la API de `proyectos`
- Segunda zona horaria visible junto a las horas
- Resumen diario y recordatorios
- Más fuentes: repasos de tarjetas, Google Calendar
- Suscripción iCalendar de solo lectura

### Fuera de alcance
- **Login y varios usuarios**
- Crear tareas o cambiar su título, proyecto o descripción
- Editar reuniones, hitos o proyectos
- Invitados, enlaces de reserva y correos
- Leer directamente las bases de datos de otros sistemas

## 4. Stack

| Área | Elección |
|---|---|
| Framework | Next.js, última versión estable con parches de seguridad, App Router |
| Lenguaje | TypeScript en modo `strict` |
| Estilos | Tailwind CSS, con tokens propios en variables CSS |
| Componentes base | shadcn/ui, adaptados al diseño del proyecto |
| Vistas de día, semana y mes | FullCalendar, solo complementos de su edición gratuita |
| Vistas de agenda y día en móvil | Componentes propios |
| Base de datos | PostgreSQL 17, como copia local y para los ajustes |
| ORM | Drizzle |
| Validación | Zod, solo en los bordes |
| Pruebas | Vitest y Playwright, en móvil y escritorio |
| Despliegue | Docker Compose en mi servidor |

- Comprueba en la etapa 1 que FullCalendar permite la interacción de la sección 9, sobre todo táctil. Si no alcanza, propón una alternativa antes de seguir.
- FullCalendar es un detalle de interfaz: envuélvelo en un componente propio y aplícale nuestro diseño.
- Consulta la documentación de la versión instalada de cada librería. No asumas APIs de memoria.

## 5. Arquitectura

- **Screaming Architecture:** las carpetas nombran el negocio.
- **Hexagonal:** cada sistema conectado es un adaptador del mismo puerto, `FuenteDeEventos`. Agregar otro no debe cambiar el dominio.

```text
src/
├── app/                          # Rutas delgadas, sin reglas de negocio
│   ├── page.tsx                  # Agenda
│   ├── calendario/
│   └── ajustes/
│
├── modulos/
│   ├── agenda/                   # Lo que veo
│   │   ├── dominio/
│   │   │   ├── evento.ts
│   │   │   ├── agrupar-por-dia.ts
│   │   │   ├── detectar-cruces.ts
│   │   │   └── tareas-atrasadas.ts
│   │   ├── aplicacion/
│   │   │   ├── puertos/
│   │   │   └── ver-agenda.ts
│   │   ├── infraestructura/
│   │   ├── interfaz/
│   │   └── index.ts              # Única API pública del módulo
│   ├── personales/               # Eventos propios del calendario
│   │   ├── dominio/              # EventoPersonal y repeticion
│   │   ├── aplicacion/
│   │   ├── infraestructura/
│   │   ├── interfaz/
│   │   └── index.ts
│   ├── planificacion/            # Mover, redimensionar y completar tareas
│   │   ├── dominio/
│   │   ├── aplicacion/           # Puerto PlanificadorDeTareas
│   │   ├── infraestructura/      # Adaptador de mis-tareas
│   │   └── index.ts
│   └── fuentes/                  # De dónde viene
│       ├── dominio/
│       ├── aplicacion/
│       │   ├── puertos/          # FuenteDeEventos
│       │   └── sincronizar-fuente.ts
│       ├── infraestructura/
│       │   ├── mis-tareas/
│       │   ├── proyectos/
│       │   └── simulada/         # Para desarrollo y pruebas
│       ├── interfaz/
│       └── index.ts
│
├── compartido/                   # Resultado, Reloj, conexión y sistema de diseño
└── composicion/                  # Conecta los puertos con sus adaptadores
```

### Reglas obligatorias
1. Las dependencias apuntan hacia adentro: `infraestructura` e `interfaz` → `aplicacion` → `dominio`.
2. `dominio` es TypeScript puro, sin librerías externas.
3. Un módulo solo importa de otro a través de su `index.ts`.
4. Las particularidades de cada sistema se quedan en su adaptador.
5. Las rutas validan, llaman a un caso de uso y traducen el resultado. Nada más.
6. La fecha actual llega por el puerto `Reloj`.
7. Los errores esperados se devuelven como `Resultado`, no como excepciones.
8. ESLint debe hacer fallar la revisión si se incumplen las reglas 1, 2 o 3.

**Sin exceso de abstracción:** nada de buses de eventos, CQRS ni contenedores de inyección de dependencias.

Nombres de negocio en español, sin tildes ni `ñ` en el código.

## 6. Contrato con los otros sistemas

Ambos ofrecen el mismo endpoint y formato, ya definido en la sección 10.2 de `PROYECTO.md`:

```http
GET /api/v1/eventos?desde=2027-01-01&hasta=2027-01-31&cursor=...
Authorization: Bearer <token>
```

Ejemplo de una tarea enviada por `mis-tareas`:

```json
{
  "eventos": [
    {
      "id": "tarea-581",
      "origen": "mis-tareas",
      "tipo": "tarea",
      "titulo": "Preparar propuesta",
      "todoElDia": true,
      "inicio": "2027-01-14",
      "fin": "2027-01-14",
      "zonaHoraria": "America/Lima",
      "estado": "por_hacer",
      "proyecto": { "id": "p-12", "nombre": "Web Cliente X", "color": "#3B6E8F" },
      "enlace": "https://mis-tareas.ejemplo/tareas/581",
      "modificadoEn": "2027-01-10T20:12:00Z"
    }
  ],
  "siguienteCursor": null
}
```

| Tipo | Sistema | Fecha que se envía |
|---|---|---|
| `tarea` | `mis-tareas` | El **día en que planeo hacerla**, no todo su rango en el proyecto |
| `reunion` | `proyectos` | Inicio y fin con hora, en UTC |
| `hito`, `entrega`, `cobro` | `proyectos` | Día completo |

- Un evento de todo el día usa `YYYY-MM-DD`, con `fin` **inclusivo**. No convertirlo a UTC. FullCalendar trata el fin como exclusivo: hacer la conversión solo en su envoltorio.
- `desde` y `hasta` son inclusivos, en `America/Lima`. Se envía todo lo que toque ese rango.
- `proyecto` es opcional.
- Las tareas sin día asignado se piden con `GET /api/v1/eventos?sinFecha=true`, solo en `mis-tareas`. Llegan sin `inicio` ni `fin`.
- Una tarea puede tener solo día (`todoElDia: true`) o también hora y duración. En ese caso llega con `inicio` y `fin` en UTC.

### Planificar tareas

Único cambio que el calendario puede pedir a `mis-tareas`:

```http
PATCH /api/v1/tareas/{id}/planificacion
Authorization: Bearer <token>
```

```json
{
  "dia": "2027-01-14",
  "horaInicio": "15:00",
  "duracionMinutos": 60,
  "completada": false,
  "modificadoEn": "2027-01-10T20:12:00Z"
}
```

- `id` es el mismo que llegó en el evento. Se envían solo los campos que cambian, además de `modificadoEn`.
- `dia` vacío la devuelve a "Sin día". `horaInicio` vacía la deja como tarea de todo el día.
- `modificadoEn` es la última versión que conoce el calendario. Si la tarea cambió después, se responde `409` con los datos actuales y no se sobrescribe.
- La respuesta devuelve el evento actualizado.
- Mover el día planificado **no cambia** las fechas del proyecto. Si el nuevo día supera la fecha fin de la tarea, se permite y se advierte.

### Cambios necesarios en los otros sistemas

Antes de escribir los adaptadores, revisa el código y la API actual de ambos. Es posible que estos endpoints aún no existan.

- [ ] `mis-tareas`: crear el endpoint anterior
- [ ] `proyectos`: comprobar que exista `/api/v1/eventos` y agregar `proyecto` a la respuesta
- [ ] `mis-tareas`: guardar hora y duración opcionales, y crear el endpoint de planificación
- [ ] Tokens para el calendario: en `proyectos`, solo lectura; en `mis-tareas`, lectura y planificación, nada más

Si falta algo, **no lo resuelvas leyendo su base de datos**. Escribe en `docs/cambios-<sistema>.md` lo que debe agregarse, para hacerlo en su propio repositorio. Mientras tanto, avanza con la fuente simulada.

## 7. Sincronización

De los sistemas externos, el calendario guarda una **copia local desechable**: si se borra, se vuelve a descargar. Los eventos personales **no** son una copia; se guardan en tablas separadas y ninguna sincronización puede tocarlos.

- Se actualiza al abrir la app, con un botón y cada 5 minutos en el servidor.
- En cada actualización se pide completo el rango de 1 mes atrás a 3 meses adelante. Al navegar fuera de ese rango, se descarga el mes que falta.
- Por fuente y rango: guardar lo recibido según `origen` + `id` y quitar lo que ya no venga.
- El reemplazo se hace en una transacción y **solo si llegaron todas las páginas y son válidas**. Un error nunca vacía el calendario.
- Las fuentes son independientes: si una falla, la otra sigue funcionando.
- Tiempo máximo por petición de 10 segundos y reintentos con espera creciente.
- Una sincronización no debe revertir en pantalla un cambio que todavía se está guardando.
- Evitar dos sincronizaciones simultáneas de la misma fuente.
- Un evento individual con datos inválidos se omite, se registra y se cuenta en Ajustes. No debe bloquear al resto ni borrar su copia anterior.

### Cuando algo falla
- Seguir mostrando la última copia, con un aviso discreto: *"mis-tareas: sin conexión, datos de hace 40 min"*.
- Nunca presentar datos antiguos como si fueran actuales.

## 8. Reglas de negocio

- Zona horaria de visualización: `America/Lima`. La semana empieza el lunes.
- Lo cancelado no se muestra, salvo que se active en los filtros.
- Las tareas hechas se ven atenuadas y se pueden ocultar.
- **Atrasada:** tarea sin terminar cuyo día ya pasó. Aparece en una sección propia de Hoy y conserva su fecha original.
- **Sin día:** tareas sin fecha, en una lista aparte.
- **Cruce:** dos reuniones cuyos horarios se superponen. Si una termina justo cuando empieza la otra, no es cruce.
- Un evento de varios días aparece en cada uno de ellos. Una reunión que pasa la medianoche, también.
- Orden en el día: todo el día primero, luego por hora y título.
- El cruce considera reuniones y eventos personales con hora. Las tareas superpuestas no generan aviso.

### Eventos personales
- Campos: título, inicio, fin, todo el día, lugar, notas, color y repetición. Solo el título y la fecha son obligatorios.
- Repetición diaria, semanal, mensual o anual, con fin opcional.
- Al editar una serie, cambia completa. Al eliminar, se elige entre esta fecha o toda la serie.
- Si un mes no tiene ese día (31 o 29 de febrero), se usa el último día del mes.
- La hora se conserva según la zona horaria del evento.

## 9. Usabilidad al estilo de Notion Calendar

Idea central: **todo se hace sobre el calendario, sin cambiar de página ni abrir ventanas que lo tapen.**

### Estructura en escritorio

```text
┌──────────────┬───────────────────────────────┬──────────────┐
│ Mes pequeño  │  ‹ Hoy ›   Enero 2027  Semana │ Panel de     │
│              │                               │ detalle      │
│ Sistemas     │  Todo el día                  │              │
│ y proyectos  │  ───────────────────────────  │ Evento       │
│ (mostrar u   │  09:00                        │ seleccionado │
│  ocultar)    │  10:00   Reunión              │ o lo próximo │
│              │  11:00                        │ que viene    │
│ Tareas sin   │  12:00   ── ahora ──          │              │
│ día          │                               │              │
└──────────────┴───────────────────────────────┴──────────────┘
```

- **Barra izquierda:** mes pequeño para saltar de fecha; sistemas y proyectos que se muestran u ocultan con un clic; tareas sin día y atrasadas, listas para arrastrar.
- **Centro:** la vista ocupa todo el espacio y es la protagonista.
- **Panel derecho:** detalle del evento seleccionado, editable ahí mismo si el calendario puede cambiarlo. Sin selección, muestra lo próximo.
- Ambas barras se pueden ocultar, y se recuerda la elección.

### Vistas

| Vista | Uso |
|---|---|
| **Semana** | Inicial en escritorio |
| **Agenda** | Inicial en móvil: hoy, atrasadas y próximos días |
| **Día** | Detalle de una jornada |
| **Varios días** | De 2 a 9 días, según lo que elija |
| **Mes** | Panorama general |

- Desplazamiento horizontal fluido entre días, sin saltos ni recargas.
- Al abrir, la vista queda a la altura de la hora actual, con una línea que la señala.
- La URL conserva vista, fecha y filtros. "Hoy" está siempre disponible.

### Manejo directo
- **Crear:** hacer clic en un espacio, o arrastrar para definir la duración, crea un evento personal. El título queda enfocado: escribir y `Enter` basta.
- **Mover:** arrastrar a otro día u hora.
- **Cambiar duración:** estirar el borde inferior.
- **Planificar:** arrastrar una tarea sin día o atrasada hacia el calendario. En la franja superior toma solo el día; en el horario toma también la hora, con 60 minutos por defecto.
- **Completar:** casilla visible en cada tarea.
- Ajuste a intervalos de 15 minutos, con la hora visible mientras se arrastra. `Esc` cancela.
- Lo que no se puede mover (reuniones, hitos, entregas y cobros) lo indica antes de intentarlo y ofrece "Abrir en Proyectos".
- El cambio se ve al instante, se puede deshacer y, si el otro sistema lo rechaza, regresa a su lugar con el motivo.
- Clic derecho abre las acciones disponibles; las mismas están en el panel.

### Menú de comandos

`Ctrl/Cmd + K` permite, desde un solo campo:
- Buscar eventos y abrirlos en su fecha
- Ir a una fecha escrita con naturalidad: `mañana`, `viernes`, `15 enero`
- Crear un evento: `Dentista viernes 3pm`, con vista previa de lo interpretado antes de guardar
- Cambiar de vista, tema o filtros, y actualizar las conexiones

Interpretar fechas en español con reglas simples y probadas, sin IA. Si algo es ambiguo, mostrarlo en la vista previa, no adivinar en silencio.

### Teclado

| Tecla | Acción |
|---|---|
| `C` | Crear evento |
| `H` | Ir a hoy |
| `J` / `K` o `←` / `→` | Periodo anterior o siguiente |
| `D` / `S` / `M` / `A` | Día, semana, mes o agenda |
| `2` a `9` | Ver esa cantidad de días |
| `Tab` y `Enter` | Recorrer y abrir eventos |
| `Alt` + flechas | Mover el evento seleccionado |
| `Supr` | Eliminar un evento personal, con deshacer |
| `Ctrl/Cmd + Z` | Deshacer |
| `Ctrl/Cmd + K` | Menú de comandos |
| `?` | Ver todos los atajos |

Los atajos se desactivan al escribir en un campo. Comprobar que no choquen con los del navegador.

### En móvil
- Se abre en **Agenda**, con una franja de la semana arriba. Alternativas: 1 día, 3 días y mes.
- Deslizar cambia de día o periodo, con botones equivalentes.
- Botón `+` al alcance del pulgar, que abre la creación rápida.
- Tocar un evento abre un panel inferior con lo mismo que el panel de escritorio.
- Mantener presionado permite arrastrar, sin interferir con el desplazamiento. La alternativa es "Cambiar fecha" en el panel, con accesos a hoy, mañana y próxima semana.
- El mes muestra puntos por día; al tocar uno, su lista aparece debajo.
- Filtros y tareas sin día se abren en un panel inferior.

### Rapidez
- Abrir un evento, cambiar de periodo ya descargado o iniciar un arrastre: respuesta en menos de 100 ms.
- Descargar por adelantado el periodo anterior y el siguiente.
- Sin pantallas de carga si ya existe una copia: se muestra y se actualiza por detrás.

### Sin conexión
Se puede consultar lo descargado. Crear, mover y completar quedan desactivados, con una explicación breve.

### Ajustes
Estado de conexiones, vista inicial, horario visible, fines de semana, formato de hora y tema.

## 10. Diseño

### Skills

Instálalas antes de crear la interfaz:

```bash
# Emil Kowalski: detalle, componentes y animación
npx skills@latest add emilkowalski/skills

# Taste Skill: dirección visual, sin aspecto genérico
npx skills@latest add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

| Momento | Skill |
|---|---|
| Definir la dirección visual y los tokens | `design-taste-frontend` |
| Construir componentes e interacciones | `emil-design-eng` |
| Revisar las animaciones terminadas | `review-animations` |

`design-taste-frontend` está orientada a landing pages y portafolios. Para esta herramienta diaria usa `VARIANCE` baja, `MOTION` baja y `DENSITY` media.

Prioridad si hay conflicto: este documento → accesibilidad → `emil-design-eng` → `design-taste-frontend`. Si una skill no se puede instalar, avísame y continúa con estos criterios.

### Criterios
- Antes de programar pantallas, propón paleta, tipografía, espaciado y tokens en `docs/diseno.md` y espera mi aprobación.
- El **color** identifica el proyecto; la **forma o el icono**, el tipo. Una tarea y una reunión se distinguen sin depender del color.
- Ajustar el contraste de los colores recibidos en ambos temas.
- Hoy y la hora actual se reconocen de inmediato. Cifras tabulares en las horas.
- Identidad propia, sobria. Que no parezca una plantilla ni copie la apariencia de Notion Calendar o Google Calendar.
- Temas claro y oscuro.
- Evitar degradados morados, tarjetas dentro de tarjetas, emojis como iconos y sombras excesivas.
- Diseñar los estados: cargando, día libre, sin conexión, fuente caída, datos antiguos, muchos eventos y títulos muy largos.

### Movimiento
- Arrastrar sigue al cursor o al dedo sin retraso. Al soltar, el evento se acomoda con una transición breve.
- Menos de 300 ms, solo con `transform` y `opacity`. Ninguna animación al usar el teclado.
- Cambiar de periodo debe sentirse inmediato.
- Respetar `prefers-reduced-motion`.

### Móvil y accesibilidad
- Diseñar primero para 375 px. Sin desplazamiento horizontal de la página entre 320 y 1440 px.
- Áreas táctiles de 44 × 44 px como mínimo. Respetar `safe-area-inset` y usar `dvh`.
- Nada depende de `hover` ni exige arrastrar.
- WCAG 2.2 nivel AA, uso completo con teclado y foco visible.
- Cada evento anuncia tipo, título, fecha, hora y estado al lector de pantalla.

## 11. Seguridad sin login

Al no tener login, **la protección es la red**.

- Accesible solo desde mi red local o mi VPN. **Nunca publicarla en internet.**
- Docker publica el puerto en `127.0.0.1` o en la IP de la VPN, nunca en `0.0.0.0`. Docker puede saltarse el firewall `ufw`.
- Aceptar solo los `Host` configurados y rechazar escrituras cuyo `Origin` no sea el de la app. Sin CORS abierto.
- Los tokens viven solo en el servidor: nunca en el navegador, los registros ni el repositorio.
- Las direcciones de las fuentes se configuran con variables de entorno, no desde la interfaz.
- Tratar los títulos como texto, nunca como HTML. Mostrar solo enlaces `http(s)` hacia los dominios configurados.
- **La PWA requiere HTTPS.** No funciona con `http://IP:puerto` desde el celular. Usar una VPN que ofrezca HTTPS o un dominio que resuelva solo dentro de mi red.

## 12. Servidor

- Proyecto de Docker Compose llamado `calendario`, con base propia. No publicar el puerto de PostgreSQL.
- Definir cómo alcanza a los otros sistemas: por su URL interna o por una red de Docker compartida. Si exige cambiar sus archivos compose, pídeme confirmación.
- `enlace` debe usar una dirección que abra desde mi celular, no un nombre interno de Docker.
- Una sola instancia ejecuta la actualización periódica.
- Entregar `.env.example` y ejecutar las migraciones antes de iniciar.
- **Incluir la base en los respaldos** de la Parte 2 de `PROYECTO.md`: contiene los eventos personales, que no existen en ningún otro lugar.
- Volver a ejecutar `instalar-dbgate.sh` para ver la nueva base.

## 13. Etapas

Al terminar cada etapa: ejecuta las pruebas, muestra capturas en 375 y 1440 px, resume lo hecho y **espera mi aprobación**.

**Etapa 0. Base**
- [ ] Revisión de las APIs de `mis-tareas` y `proyectos`, con los cambios que faltan por escrito
- [ ] Estructura, ESLint, base de datos, Docker y pruebas
- [ ] Skills instaladas y `docs/diseno.md` aprobado
- [ ] App abierta desde mi celular por HTTPS, **sin login** y sin acceso desde internet

**Etapa 1. Calendario con datos simulados**
- [ ] Estructura de tres zonas, Semana, Día, Agenda y panel de detalle
- [ ] Prueba de arrastre con mouse y con el dedo

**Etapa 2. Tareas y reuniones reales, solo lectura**
- [ ] Conexión con `mis-tareas` y `proyectos`, sin duplicados
- [ ] Manejo de fallas, atrasadas, sin día y cruces
- [ ] *Pausa: usarlo unos días*

**Etapa 3. Eventos personales**
- [ ] Crear, editar, mover, repetir, eliminar y deshacer
- [ ] Base incluida en los respaldos, con una restauración probada

**Etapa 4. Planificar tareas**
- [ ] Arrastrar, cambiar duración y completar a través de `mis-tareas`

**Etapa 5. Rapidez**
- [ ] Menú de comandos, todos los atajos, Mes, varios días y filtros
- [ ] PWA con consulta sin conexión

## 14. Calidad

### Pruebas mínimas
- **Fechas:** eventos de todo el día sin correrse un día, varios días, medianoche, cambio de mes y de año, 29 de febrero, y reuniones creadas en otra zona horaria.
- **Sincronización:** segunda página con error, respuesta inválida, tiempo agotado, evento eliminado, evento movido de mes y repetición sin duplicados.
- **Fuentes:** una caída y la otra funcionando; token inválido.
- **Reglas:** atrasadas, sin día, cruces y reuniones consecutivas.
- **Planificación:** mover, quitar día u hora, completar, conflicto `409`, rechazo que regresa a su lugar y deshacer.
- **Eventos personales:** repetición a fin de mes y 29 de febrero, eliminar una fecha, y sincronizar sin alterarlos.
- **Interacción:** crear, mover y cambiar duración con mouse, dedo y solo teclado.
- **Menú de comandos:** fechas en español, incluidos cambio de año y textos ambiguos.
- **Contrato:** las mismas pruebas para ambos adaptadores.
- **Rendimiento:** un mes con 500 eventos.

### Una etapa está terminada cuando
- [ ] Pasan tipos, lint, pruebas y compilación
- [ ] Se respetan las fronteras de arquitectura
- [ ] Funciona en 320, 375, 768 y 1440 px, en ambos temas
- [ ] Se puede usar solo con teclado
- [ ] No existe ningún rastro de login ni de usuarios
- [ ] No hay secretos en el repositorio

## 15. Instrucciones para el agente

1. Empieza por la etapa 0. Presenta un plan breve antes de escribir código.
2. **No agregues login**, aunque una plantilla o librería lo incluya. Elimínalo.
3. No modifiques `mis-tareas` ni `proyectos` desde este repositorio.
4. No agregues funciones fuera del alcance. Si crees que falta algo, proponlo.
5. Pregunta cuando una duda afecte los contratos, las fechas o la red. En lo demás, elige lo más simple y anótalo en `docs/decisiones.md`.
6. No debilites pruebas ni reglas de ESLint para que algo pase.
7. Pide confirmación antes de ejecutar en el servidor cualquier comando que cambie algo.

## 16. Decisiones pendientes

- [ ] Ubicación del código de `mis-tareas` y `proyectos` para revisar sus APIs
- [ ] Si `mis-tareas` guarda un día, una hora o solo el mes de cada tarea
- [ ] Cómo tendrá HTTPS dentro de mi red
- [ ] Nombre del producto
