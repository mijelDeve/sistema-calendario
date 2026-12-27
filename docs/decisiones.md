# Decisiones

Decisiones tomadas donde `CALENDARIO.md` deja margen y diferencias con lo que pide.

## Etapa 0

- **Base común.** Misma pila, estructura y reglas de ESLint que Notas (`eslint-plugin-boundaries`), para mantener un solo estilo entre los sistemas.
- **Puertos.** App `3900`, e2e `3901` y PostgreSQL de desarrollo `127.0.0.1:5512`. Los anteriores ya los usan otros sistemas (3700 es Notas y 3800, Tarjetas).
- **Sin login.** La app se publica por defecto solo en `127.0.0.1`; en el servidor, `APP_BIND` lleva la IP de la VPN.
- **`Host` y `Origin`.** `src/proxy.ts` revisa cada petición. Solo acepta `localhost`, `127.0.0.1` y lo que diga `APP_HOSTS`. Las escrituras deben venir de la misma dirección que la app; sin `Origin`, se rechazan. Se compara el host y no el protocolo, porque detrás de un proxy con HTTPS la app recibe HTTP.
- **Migraciones.** Se aplican al arrancar el contenedor. Todavía no hay tablas: llegan con la copia local (etapa 2) y los eventos personales (etapa 3).
- **Menú «Sistemas».** Es una copia del que tienen las otras apps, con Calendario agregado. Falta agregarlo en las copias de las demás.
- **Skills.** `emil-design-eng` está instalada. `design-taste-frontend` está desactivada en la configuración de Claude Code para que el agente la use, así que la propuesta sigue los criterios de §10. `review-animations` no está instalada; Notas ya registró que no existe en el paquete.

## Sin HTTPS ni app instalable (2026-12-27)

**Decisión del usuario:** es un sistema personal y web. Reemplaza lo que `CALENDARIO.md` pide sobre HTTPS y PWA (§3 «Consulta sin conexión», §9 «Sin conexión», §11 «La PWA requiere HTTPS» y las casillas de las etapas 0 y 5).

- No hay manifiesto, service worker ni consulta sin conexión.
- La página sigue adaptándose al ancho del celular, porque se abre también desde su navegador.

## Etapa 1

- **FullCalendar 7 sirve.** Se comprobó con mouse y con el dedo: mover, cambiar duración, soltar desde la barra lateral, mantener presionado para arrastrar y desplazar sin arrastrar. Lo único que no trae es cancelar con `Esc`; lo agrega `rejilla.tsx`, el único archivo que conoce la librería para dibujar (`barra-lateral.tsx` usa solo su `Draggable`). La versión 7 trabaja con zonas horarias con nombre, así que no hay conversiones propias en la rejilla salvo el fin exclusivo.
- **Datos simulados.** Se generan alrededor de la semana actual. Mover, completar y deshacer funcionan en pantalla y se pierden al recargar; la barra izquierda lo avisa. Se guardarán en las etapas 3 (personales) y 4 (tareas).
- **Datos completos al abrir.** El servidor entrega de 1 mes atrás a 3 adelante, y cambiar de vista o de fecha no pide nada más. La dirección se cambia con `history.pushState`.
- **Dónde abre.** `/` es la agenda. En escritorio, un script en el `<head>` lleva a `/calendario` antes de pintar.
- **Color del proyecto con `light-dark()`,** para que un solo valor sirva en ambos temas.
- **Casilla dentro de la rejilla.** Se pulsa con el mouse o el dedo. Con teclado, la tarea se completa desde su detalle, porque un botón dentro de otro no es accesible.
- **Reloj de pruebas.** `APP_AHORA_DE_PRUEBA` detiene la hora del servidor en los e2e. No se usa en Docker.
- **`virtualStoreDirMaxLength` en `pnpm-workspace.yaml`.** En este disco NTFS, el enlace largo de `radix-ui` no se podía leer y el build fallaba.

## Etapa 2

- **Contrato.** Es el de §6 con dos precisiones: `fechaLimite`, opcional, para advertir en la etapa 4 si el nuevo día la supera; y `enlace` puede ser relativo. El calendario lo completa con la dirección pública configurada y descarta el que lleve a otro sitio.
- **Día planeado.** Mis Tareas lo guarda en un campo aparte (aprobado por el usuario), así que Proyectos no lo borra.
- **Sin duplicados.** Las tareas se aceptan solo de Mis Tareas, y lo demás solo de Proyectos. Mis Tareas no envía los hitos que le copia Proyectos.
- **Copia local.** Primero se descargan todas las páginas y después se reemplaza el rango, en una transacción. Una falla deja la copia como estaba. Un evento inválido se omite, se cuenta en Ajustes y conserva su copia anterior.
- **Cuándo se actualiza.** El servidor, cada 5 minutos. La página, al abrir, cada 5 minutos, al volver a ella si pasó más de uno, y con el botón. Al ir a un mes fuera del rango (1 atrás, 3 adelante) se descargan sus meses completos.
- **Una sola sincronización por sistema a la vez,** controlada en memoria: hay un solo proceso.
- **Aviso.** Aparece si el último intento falló o si la copia tiene más de 15 minutos. «Actualizado» se refiere al rango habitual.
- **Solo lectura.** No se arrastra ni se completa nada hasta la etapa 4. `APP_DATOS_DE_EJEMPLO=si` conserva el modo de la etapa 1 para desarrollo y e2e; nunca se activa solo.
- **Dirección del navegador.** `use-direccion.ts` lee la dirección real en vez de confiar en `useSearchParams`: con dos «Atrás» seguidos tras recargar, Next.js se quedaba en la anterior y se veía otra semana.

## Etapa 3

- **Repetición al estilo de Google Calendar (pedido del usuario).** Además de lo que dice §8: «cada N» días, semanas, meses o años, y varios días en la semanal. No están «el tercer martes del mes» ni «terminar tras N veces».
- **Al mover la serie completa** se corren con ella los días de la semana y las fechas eliminadas.
- **Se guarda la hora de reloj y la zona,** no un instante. Las fechas de una serie se calculan al mostrarlas y no se guardan.
- **Fin de mes.** Cada fecha se cuenta desde la original: del 31 de enero pasa al 28 de febrero y vuelve al 31 en marzo.
- **Un clic marca una hora.** Arrastrar marca lo que se arrastre, en pasos de 15 minutos. Otro clic mueve el evento que se está creando sin perder lo escrito.
- **Cerrar sin guardar no pregunta:** un aviso permite recuperar lo escrito.
- **Guardar es reemplazar por `id`,** así que deshacer es guardar lo anterior. Si dos pestañas cambian el mismo evento, queda el último.
- **Actualizar es una ruta (`/api/actualizar`) y no una Server Action.** Next.js las ejecuta de una en una, y con un sistema caído guardar esperaba a que terminaran los reintentos.
- **Un cambio sin confirmar manda sobre lo que llegue del servidor** hasta una lectura pedida después de guardarlo.
- **El aviso de conexión ya no desaparece al actualizar:** movía la rejilla y un clic podía caer en otra hora.

## Etapa 4

- **Solo cambia Mis Tareas.** El calendario pide el cambio y guarda en su copia lo que Mis Tareas responde. Sin Mis Tareas conectado, las tareas no se pueden cambiar.
- **Los cambios de una misma tarea se envían de uno en uno,** cada uno con la versión que dejó el anterior. Si uno falla, los que esperaban detrás se descartan.
- **Sin reintentos automáticos al guardar:** la tarea vuelve a su lugar con el motivo.
- **Un `409` no se sobrescribe:** se muestra la versión actual y se avisa.
- **La copia no retrocede.** Una sincronización que empezó antes del cambio no lo borra: al terminar, el cambio se vuelve a copiar.
- **«Quitar día» no aparece en tareas con fecha límite.** En Mis Tareas borraría también la fecha del proyecto, sin forma de deshacerlo.
- **Deshacer «completada» la deja «Por hacer»,** aunque antes estuviera «En progreso»: el contrato solo tiene hecha o no hecha.
- **Los campos de día y hora esperan 0,7 segundos** antes de guardar, para no enviar una fecha a medio escribir.
- **Es una ruta (`/api/tareas/{id}/planificacion`) y no una Server Action,** por lo mismo que `/api/actualizar`.

## Etapa 5

- **Cambiar una sola fecha de una serie (aprobado por el usuario).** Reemplaza lo que dice §8. Al mover, editar o eliminar se elige «Solo esta fecha» o «Toda la serie». La fecha separada sale de la serie y queda como un evento suelto; las dos cosas se guardan juntas o ninguna. Si se cambia la repetición, es para toda la serie y no se pregunta.
- **Mientras se elige, la fecha se ve en su nuevo lugar.** La pregunta está en el panel, sin tapar el calendario. `Esc` o cancelar la devuelve.
- **El menú de comandos busca en lo ya descargado** (un mes atrás, tres adelante, y los meses visitados) y respeta los filtros. No hay búsqueda en el servidor.
- **Crear desde el menú abre el formulario lleno;** nada se guarda hasta confirmarlo. Lo que se supuso (la hora sin «am» ni «pm», un día sin hora) se dice en la vista previa.
- **Las preferencias se guardan en el dispositivo,** como el tema. El horario visible se amplía si hay algo fuera de él, y ocultar el fin de semana solo afecta a Semana y Mes.
- **Los filtros van en la dirección** y no se agregan al historial: «Atrás» cambia de fecha o de vista, no de filtro.
- **Desplazamiento entre días.** Deslizar con el dedo, o con dos dedos en el panel táctil, cambia de periodo. Es un periodo por gesto, no un desplazamiento continuo: FullCalendar no lo ofrece.
- **El clic derecho es solo del mouse.** Con el dedo, mantener presionado arrastra.
- **Mes con 500 eventos.** Llegar a él toma unos 50 ms. Para lograrlo se recuerdan las conversiones de zona horaria y se calcula cuántos eventos caben por día, en vez de dejar que FullCalendar los dibuje para medir. Una prueba exige menos de 100. Cambiar de vista tarda algo más.
- **Sin PWA:** ver «Sin HTTPS ni app instalable».

## Pendiente de decidir

- **Atrasadas de más de un mes.** §7 descarga solo un mes hacia atrás, así que una tarea sin terminar más antigua no sale en «Atrasadas». Se propone que Mis Tareas ofrezca también `?atrasadas=true`.
