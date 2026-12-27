'use client';

import FullCalendar, {
  joinClassNames,
  useCalendarController,
  type EventApi,
  type EventInput,
} from '@fullcalendar/react';
import interactionPlugin from '@fullcalendar/react/interaction';
import es from '@fullcalendar/react/locales/es';
import '@fullcalendar/react/skeleton.css';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import { useEffect, useMemo, useRef } from 'react';
import { diaDe, diasEntre, minutosDe, minutosEntre, type Dia } from '@/compartido/dominio/fechas';
import {
  claveDe,
  diasQueToca,
  estaHecha,
  finExclusivo,
  sePuedeCambiar,
  type EventoConFecha,
} from '../dominio/evento';
import type { LugarNuevo } from '@/modulos/personales';
import { DURACION_POR_DEFECTO, type Lugar } from '../dominio/mover-evento';
import { colorDelEvento, estiloDeColor } from './color';
import { describir, diaCorto, horaDe, horaVisible, NOMBRE_DE_ORIGEN } from './formato';
import { Simbolo } from './simbolo';
import { PRESION, useDeslizar } from './use-deslizar';
import { useEventosPorDia } from './use-eventos-por-dia';
import { CANTIDADES, esVariosDias, periodoDe, type Vista } from './vistas';

const VISTAS_DE_VARIOS_DIAS = Object.fromEntries(
  CANTIDADES.map((n) => [`dias${n}`, { type: 'timeGrid', duration: { days: Number(n) } }]),
);
const NOMBRE_EN_FULLCALENDAR = {
  dia: 'timeGridDay',
  semana: 'timeGridWeek',
  mes: 'dayGridMonth',
} as const;

const FOCO = 'focus-visible:outline-2 focus-visible:outline-acento focus-visible:outline-offset-1';
const AJUSTE = 15;

export interface PropsDeRejilla {
  vista: Exclude<Vista, 'agenda'>;
  fecha: Dia;
  zona: string;
  /** Horario a la vista, en horas, y si se ven sábado y domingo. */
  preferencias: { desde: number; hasta: number; finesDeSemana: boolean; reloj12: boolean };
  /** ¿Se cambian las tareas? Lo propio se cambia siempre. */
  editable: boolean;
  ahora: string;
  eventos: readonly EventoConFecha[];
  cruces: ReadonlyMap<string, readonly EventoConFecha[]>;
  elegido: string | null;
  alElegir: (evento: EventoConFecha, conTeclado: boolean) => void;
  alAlternarHecha: (evento: EventoConFecha) => void;
  /** `false` si el cambio no se acepta: el evento vuelve a su lugar. */
  alMover: (clave: string, lugar: Lugar) => boolean;
  alCambiarDePeriodo: (sentido: 1 | -1) => void;
  alIrAlDia: (dia: Dia) => void;
  /** Clic en un espacio libre, o arrastrar para definir la duración. */
  alCrear: (lugar: LugarNuevo) => void;
}

/**
 * Único archivo que conoce FullCalendar. Traduce sus fechas (el fin de todo el día es exclusivo)
 * y le da nuestro aspecto a través de sus opciones de clases, sin tema propio de la librería.
 */
export default function Rejilla(props: PropsDeRejilla) {
  const { vista, fecha, zona, editable, ahora, eventos, cruces, elegido, preferencias } = props;
  const controlador = useCalendarController();
  const esMes = vista === 'mes';
  const nombreDeVista = esVariosDias(vista) ? `dias${vista}` : NOMBRE_EN_FULLCALENDAR[vista];
  const contenedor = useRef<HTMLDivElement>(null);
  const caben = useEventosPorDia(contenedor);
  const arrastrando = useRef(false);
  const cancelado = useRef(false);
  const gestos = useDeslizar(props.alCambiarDePeriodo, () => arrastrando.current);

  const porClave = useMemo(() => new Map(eventos.map((e) => [claveDe(e), e])), [eventos]);
  const deFullCalendar = useMemo<EventInput[]>(
    () =>
      eventos.map((e) => ({
        id: claveDe(e),
        title: e.titulo,
        allDay: e.todoElDia,
        start: e.inicio,
        end: finExclusivo(e),
        editable: sePuedeCambiar(e, editable),
        // Una tarea sin hora ocupa un solo día
        durationEditable:
          sePuedeCambiar(e, editable) && (e.todoElDia ? e.tipo !== 'tarea' : !esMes),
        color: colorDelEvento(e),
      })),
    [eventos, editable, esMes],
  );

  useEffect(() => {
    controlador.changeView(nombreDeVista);
    controlador.gotoDate(fecha);
  }, [controlador, nombreDeVista, fecha]);

  // Esc cancela el arrastre: se suelta el puntero y el cambio se devuelve
  useEffect(() => {
    const alPulsar = (tecla: KeyboardEvent) => {
      if (tecla.key !== 'Escape' || !arrastrando.current) return;
      tecla.stopPropagation();
      cancelado.current = true;
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    };
    window.addEventListener('keydown', alPulsar, true);
    return () => window.removeEventListener('keydown', alPulsar, true);
  }, []);

  const alEmpezar = () => {
    arrastrando.current = true;
    cancelado.current = false;
  };
  const alTerminar = () => {
    arrastrando.current = false;
  };

  function lugarDe(evento: EventApi, conDuracion: boolean): Lugar {
    if (evento.allDay) {
      const dia = evento.startStr.slice(0, 10);
      const duracion =
        conDuracion && evento.endStr ? diasEntre(dia, evento.endStr.slice(0, 10)) : undefined;
      return { dia, minutos: null, ...(duracion && { duracion }) };
    }
    const inicio = evento.start!.toISOString();
    return {
      dia: diaDe(inicio, zona),
      minutos: minutosDe(inicio, zona),
      ...(conDuracion &&
        evento.end && { duracion: minutosEntre(inicio, evento.end.toISOString()) }),
    };
  }

  function alSoltar(info: { event: EventApi; revert: () => void }, conDuracion: boolean) {
    if (cancelado.current || !props.alMover(info.event.id, lugarDe(info.event, conDuracion)))
      info.revert();
    cancelado.current = false;
  }

  /** El horario elegido, ampliado si algo a la vista queda fuera: nada se esconde. */
  const horario = useMemo(() => {
    if (esMes) return {};
    let { desde, hasta } = preferencias;
    const periodo = periodoDe(vista, fecha);
    for (const e of eventos) {
      if (e.todoElDia) continue;
      const { primero, ultimo } = diasQueToca(e, zona);
      if (primero > periodo.hasta || ultimo < periodo.desde) continue;
      // Si pasa la medianoche, ocupa el final de un día y el comienzo del otro
      const cruza = primero !== ultimo;
      desde = Math.min(desde, cruza ? 0 : Math.floor(minutosDe(e.inicio, zona) / 60));
      const fin = minutosDe(e.fin, zona) || 1440;
      hasta = Math.max(hasta, cruza ? 24 : Math.ceil(fin / 60));
    }
    return { slotMinTime: { hours: desde }, slotMaxTime: { hours: hasta } };
  }, [eventos, preferencias, esMes, vista, fecha, zona]);

  /** FullCalendar entrega instantes: el día se lee en la zona del calendario. */
  const diaDeFecha = (fecha: Date) => diaDe(fecha.toISOString(), zona);
  const esFinDeSemana = (fecha: Date) =>
    [0, 6].includes(new Date(`${diaDeFecha(fecha)}T00:00:00Z`).getUTCDay());
  const hoy = diaDe(ahora, zona);
  const minutosAhora = minutosDe(ahora, zona);

  return (
    <div ref={contenedor} className="h-full overscroll-x-none" {...gestos}>
      <FullCalendar
        controller={controlador}
        plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
        initialView={nombreDeVista}
        initialDate={fecha}
        views={VISTAS_DE_VARIOS_DIAS}
        // Un día suelto siempre se ve, aunque sea domingo
        weekends={preferencias.finesDeSemana || (vista !== 'semana' && !esMes)}
        {...horario}
        headerToolbar={false}
        height="100%"
        locale={es}
        firstDay={1}
        timeZone={zona}
        now={ahora}
        nowIndicator
        events={deFullCalendar}
        // La rejilla abre a la altura de la hora actual y no salta al cambiar de periodo
        scrollTime={{ minutes: Math.max(0, minutosAhora - 150) }}
        scrollTimeReset={false}
        slotDuration="01:00"
        snapDuration="00:15"
        slotMinHeight={60}
        eventMinHeight={22}
        eventShortHeight={48}
        dayNarrowWidth={90}
        dayRowClass={esMes ? 'border-borde border-b' : ''}
        dayMaxEvents={esMes ? caben : 3}
        navLinks={esMes}
        navLinkDayClick={(dia) => props.alIrAlDia(diaDeFecha(dia))}
        forceEventDuration
        defaultTimedEventDuration="01:00"
        slotEventOverlap
        longPressDelay={PRESION}
        dragRevertDuration={180}
        droppable={editable}
        eventInteractive
        selectable
        selectMirror
        select={({ start, end, startStr, endStr, allDay, view }) => {
          view.calendar.unselect();
          if (allDay) {
            const dia = startStr.slice(0, 10);
            const duracion = diasEntre(dia, endStr.slice(0, 10));
            props.alCrear({ dia, minutos: null, duracion });
            return;
          }
          const [inicio, fin] = [start.toISOString(), end.toISOString()];
          const elegidos = minutosEntre(inicio, fin);
          props.alCrear({
            dia: diaDe(inicio, zona),
            minutos: minutosDe(inicio, zona),
            // Un clic marca un solo intervalo: es una hora, no quince minutos
            duracion: elegidos <= AJUSTE ? DURACION_POR_DEFECTO : elegidos,
          });
        }}
        slotHeaderContent={({ date }) => horaDe(date.toISOString(), zona)}
        eventTimeFormat={
          preferencias.reloj12
            ? { hour: 'numeric', minute: '2-digit', hour12: true }
            : { hour: '2-digit', minute: '2-digit', hour12: false }
        }
        // Eventos
        eventDragStart={alEmpezar}
        eventDragStop={alTerminar}
        eventResizeStart={alEmpezar}
        eventResizeStop={alTerminar}
        eventDrop={(info) => alSoltar(info, false)}
        eventResize={(info) => alSoltar(info, true)}
        eventReceive={(info) => {
          // Una tarea que llega de la barra lateral: la lista propia es la que manda
          const { clave } = info.event.extendedProps as { clave: string };
          const lugar = lugarDe(info.event, false);
          info.event.remove();
          props.alMover(clave, lugar);
        }}
        eventClick={({ event, jsEvent }) => {
          const evento = porClave.get(event.id);
          if (!evento) return;
          if (editable && (jsEvent.target as HTMLElement).closest('[data-casilla]'))
            props.alAlternarHecha(evento);
          else props.alElegir(evento, jsEvent.detail === 0);
        }}
        eventContent={({ event, timeText, isShort, isMirror }) => {
          const evento = porClave.get(event.id);
          if (!evento)
            // Lo que llega de la barra lateral, o el espacio que se está marcando
            return (
              <span className="cifras min-w-0 px-1.5 py-1">
                {event.title && <b className="block truncate font-[580]">{event.title}</b>}
                {timeText && <span className="block text-[12px]">{timeText}</span>}
              </span>
            );
          return (
            <span
              data-clave={event.id}
              className="flex min-w-0 flex-1 gap-1.5"
              style={estiloDeColor(evento)}
              title={
                sePuedeCambiar(evento, editable)
                  ? undefined
                  : `${evento.titulo}. Se cambia en ${NOMBRE_DE_ORIGEN[evento.origen]}.`
              }
            >
              <span className="sr-only">{describir(evento, zona, cruces.has(event.id))}</span>
              {evento.tipo === 'tarea' ? (
                <span
                  data-casilla
                  className={joinClassNames('-m-1.5 h-fit p-1.5', editable && 'cursor-pointer')}
                  aria-hidden
                >
                  <Simbolo evento={evento} className="mt-[1.5px] size-3.5 rounded-[4px]" />
                </span>
              ) : (
                <Simbolo evento={evento} className="mt-[1.5px] size-3.5" />
              )}
              <span aria-hidden className="min-w-0 flex-1">
                <b
                  className={joinClassNames(
                    'block font-[580]',
                    (event.allDay || isShort || esMes) && 'truncate',
                    (estaHecha(evento) || evento.estado === 'cancelada') &&
                      'text-tenue font-[450] line-through',
                  )}
                >
                  {esMes && !event.allDay && (
                    <span className="text-secundario cifras mr-1 inline-block font-[450]">
                      {horaDe(evento.inicio, zona)}
                    </span>
                  )}
                  {event.title}
                </b>
                {!esMes && !event.allDay && (!isShort || isMirror) && (
                  <span className="text-secundario cifras block text-[12px]">
                    {/* Mientras se arrastra, el horario completo */}
                    {isMirror ? timeText : horaDe(evento.inicio, zona)}
                  </span>
                )}
              </span>
            </span>
          );
        }}
        eventClass={({ event, isMirror }) => {
          const evento = porClave.get(event.id);
          const esTarea = !evento || evento.tipo === 'tarea';
          return joinClassNames(
            'group relative rounded-[7px] text-[13px] leading-[17px] text-texto',
            FOCO,
            esTarea
              ? 'bg-superficie border border-[color-mix(in_srgb,var(--fc-event-color)_60%,var(--superficie))]'
              : 'border border-superficie bg-[color-mix(in_srgb,var(--fc-event-color)_var(--tinte),var(--superficie))]',
            event.id === elegido && 'outline-acento outline-2 outline-offset-1',
            isMirror && 'shadow-flotante',
          );
        }}
        rowEventClass="mx-[3px] mb-[3px]"
        rowEventInnerClass={joinClassNames('flex min-w-0 px-1.5', esMes ? 'py-px' : 'py-1')}
        listItemEventClass="mx-[3px] mb-[3px]"
        listItemEventInnerClass="flex min-w-0 px-1.5 py-px"
        columnEventInnerClass={({ isShort }) =>
          joinClassNames('flex h-full overflow-clip px-1.5', isShort ? 'py-0.5' : 'py-1')
        }
        columnEventAfterClass={({ isEndResizable, isSelected }) =>
          isEndResizable &&
          (isSelected
            ? 'absolute left-1/2 -bottom-1.5 -ml-1.5 size-3 rounded-full border-2 border-acento bg-superficie'
            : 'absolute inset-x-0 -bottom-1 hidden h-2.5 group-hover:block')
        }
        highlightClass="bg-acento-suave/60"
        // Cabecera de los días
        dayHeaderAlign="start"
        dayHeaderClass="border border-transparent"
        dayHeaderContent={({ date, inPopover }) => {
          const dia = diaDeFecha(date);
          if (esMes && !inPopover)
            return (
              <span className="text-secundario block px-2 pt-1 pb-2 text-[13px]">
                {diaCorto(dia)}
              </span>
            );
          const esHoy = dia === hoy;
          return (
            <span
              className={joinClassNames(
                'cifras flex items-center gap-1 px-2 pt-1 pb-2 text-[13px]',
                esHoy ? 'text-acento font-[640]' : 'text-secundario',
              )}
            >
              {diaCorto(dia)}
              <span
                className={joinClassNames(
                  'text-[17px] leading-6 font-semibold',
                  esHoy ? 'bg-acento text-acento-texto rounded-control px-[7px]' : 'text-texto',
                )}
              >
                {Number(dia.slice(8))}
              </span>
              {esHoy && <span className="sr-only">, hoy</span>}
            </span>
          );
        }}
        // Mes
        dayCellTopContent={({ date, isOther, inPopover }) => {
          if (!esMes || inPopover) return null;
          const dia = diaDeFecha(date);
          return (
            <span
              className={joinClassNames(
                'cifras m-1 inline-block min-w-6 rounded-[6px] px-1 text-center text-[13px] leading-6 font-semibold',
                dia === hoy ? 'bg-acento text-acento-texto' : isOther && 'text-tenue font-[450]',
              )}
            >
              {Number(dia.slice(8))}
            </span>
          );
        }}
        // Franja de todo el día
        allDayHeaderClass="items-start justify-end"
        allDayHeaderInnerClass="text-tenue py-1.5 pr-2 pl-1 text-end text-[12px] leading-[14px]"
        allDayText="Día"
        allDayDividerClass="border-borde border-b"
        dayCellClass={({ date, isToday }) =>
          joinClassNames(
            'border-borde border',
            esMes && !isToday && esFinDeSemana(date) && 'bg-lienzo',
          )
        }
        dayCellBottomClass={esMes ? '' : 'min-h-2'}
        moreLinkClass={joinClassNames('mx-[3px] rounded-[7px] text-[12px] text-secundario', FOCO)}
        moreLinkInnerClass="px-1.5 py-0.5"
        popoverClass="bg-superficie border-borde rounded-panel shadow-flotante z-50 border p-2"
        popoverCloseClass={joinClassNames('absolute top-1 right-1 size-8 rounded-control', FOCO)}
        // Horas
        slotHeaderDividerClass="border-e border-transparent"
        slotHeaderClass="justify-end border border-transparent"
        slotHeaderInnerClass={({ isFirst }) =>
          joinClassNames(
            'text-tenue cifras relative -top-[7px] min-w-12 pr-2 text-end text-[12px] leading-[14px]',
            isFirst && 'invisible',
          )
        }
        slotLaneClass="border-borde border"
        dayLaneClass={({ isToday, date }) =>
          joinClassNames('border-borde border', !isToday && esFinDeSemana(date) && 'bg-lienzo')
        }
        dayLaneInnerClass="mx-[2px]"
        nowIndicatorLineClass="border-acento -mt-px border-t-2"
        nowIndicatorDotClass="border-acento size-0 -m-[5px] rounded-full border-5"
        nowIndicatorHeaderClass="flex justify-end"
        nowIndicatorHeaderContent={() => (
          <span className="bg-superficie text-acento cifras -mt-[8px] py-0.5 pr-2 pl-1 text-[12px] leading-[12px] font-[640]">
            {horaVisible(minutosAhora)}
          </span>
        )}
      />
    </div>
  );
}
