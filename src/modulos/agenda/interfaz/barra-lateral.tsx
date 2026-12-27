'use client';

import { Draggable } from '@fullcalendar/react/interaction';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { diaDe, lunesDe, rangoDeDias, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { cn } from '@/compartido/interfaz/utilidades';
import { claveDe, tieneFecha, type Evento, type EventoConFecha } from '../dominio/evento';
import { estiloDeColor } from './color';
import { diaCorto, diaLargo, NOMBRE_DE_ORIGEN, tituloDelPeriodo } from './formato';
import { claveDeGrupo, nombreDeGrupo, type Grupo } from './grupos';
import { Casilla } from './simbolo';
import type { Filtros } from './use-filtros';

const FLECHA =
  'rounded-control text-secundario [@media(hover:hover)]:hover:bg-hundida grid size-8 place-items-center';

export function MesPequeno({
  fecha,
  hoy,
  desde,
  hasta,
  alIrA,
}: {
  fecha: Dia;
  hoy: Dia;
  desde: Dia;
  hasta: Dia;
  alIrA: (dia: Dia) => void;
}) {
  const primeroDe = (dia: Dia) => `${dia.slice(0, 7)}-01`;
  const [mes, setMes] = useState({ de: fecha, primero: primeroDe(fecha) });
  // Al cambiar la fecha en el calendario, el mes la sigue; hojear el mes no mueve el calendario
  if (mes.de !== fecha) setMes({ de: fecha, primero: primeroDe(fecha) });
  const { primero } = mes;
  const hojear = (dias: number) =>
    setMes({ de: fecha, primero: primeroDe(sumarDias(primero, dias)) });

  return (
    <section aria-label="Ir a una fecha">
      <div className="flex items-center pl-2">
        <h2 className="text-secundario cifras mr-auto text-[13px] font-semibold" aria-live="polite">
          {tituloDelPeriodo(primero, primero)}
        </h2>
        <button
          type="button"
          className={FLECHA}
          aria-label="Mes anterior"
          onClick={() => hojear(-1)}
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <button
          type="button"
          className={FLECHA}
          aria-label="Mes siguiente"
          onClick={() => hojear(31)}
        >
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
      <div className="cifras grid grid-cols-7 text-center text-[13px]">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letra, i) => (
          <span key={i} aria-hidden className="text-tenue h-7 leading-7">
            {letra}
          </span>
        ))}
        {rangoDeDias(lunesDe(primero), 42).map((dia) => {
          const visible = dia >= desde && dia <= hasta;
          return (
            <button
              key={dia}
              type="button"
              aria-label={`${diaLargo(dia)}${dia === hoy ? ', hoy' : ''}`}
              aria-current={dia === hoy ? 'date' : undefined}
              onClick={() => alIrA(dia)}
              className={cn(
                '[@media(hover:hover)]:hover:bg-hundida h-7 leading-7',
                dia.slice(0, 7) !== primero.slice(0, 7) && 'text-tenue',
                visible && 'bg-hundida',
                dia === desde && 'rounded-l-control',
                dia === hasta && 'rounded-r-control',
                !visible && 'rounded-control',
                dia === hoy &&
                  'bg-acento text-acento-texto rounded-control [@media(hover:hover)]:hover:bg-acento font-[640]',
              )}
            >
              {Number(dia.slice(8))}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Interruptor({
  nombre,
  activo,
  estilo,
  alAlternar,
}: {
  nombre: string;
  activo: boolean;
  estilo?: CSSProperties;
  alAlternar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={alAlternar}
      style={estilo}
      className={cn(
        'rounded-control [@media(hover:hover)]:hover:bg-hundida flex min-h-11 w-full items-center gap-2.5 px-2 text-left lg:min-h-8',
        !activo && 'text-tenue',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-2.5 shrink-0 rounded-[3px] border-[1.5px] border-(--c,var(--texto-secundario))',
          activo && 'bg-(--c,var(--texto-secundario))',
        )}
      />
      <span className="truncate">{nombre}</span>
    </button>
  );
}

/** Mostrar u ocultar por estado. */
export function Estados({ filtros }: { filtros: Filtros }) {
  return (
    <section aria-label="Mostrar por estado" className="mt-5">
      <h2 className="text-secundario px-2 pb-1.5 text-[13px] font-semibold">Estado</h2>
      <Interruptor
        nombre="Tareas hechas"
        activo={filtros.conHechas}
        alAlternar={filtros.alternarHechas}
      />
      <Interruptor
        nombre="Canceladas"
        activo={filtros.conCanceladas}
        alAlternar={filtros.alternarCanceladas}
      />
    </section>
  );
}

/** Mostrar u ocultar cada proyecto de cada sistema. */
export function Grupos({
  grupos,
  ocultos,
  alAlternar,
}: {
  grupos: readonly Grupo[];
  ocultos: ReadonlySet<string>;
  alAlternar: (clave: string) => void;
}) {
  const origenes = [...new Set(grupos.map((g) => g.origen))];
  return origenes.map((origen) => (
    <section key={origen} aria-label={`Mostrar de ${NOMBRE_DE_ORIGEN[origen]}`} className="mt-5">
      <h2 className="text-secundario px-2 pb-1.5 text-[13px] font-semibold">
        {NOMBRE_DE_ORIGEN[origen]}
      </h2>
      {grupos
        .filter((g) => g.origen === origen)
        .map((g) => {
          const clave = claveDeGrupo(g);
          const visible = !ocultos.has(clave);
          return (
            <Interruptor
              key={clave}
              nombre={nombreDeGrupo(g)}
              activo={visible}
              estilo={estiloDeColor(g)}
              alAlternar={() => alAlternar(clave)}
            />
          );
        })}
    </section>
  ));
}

/** Atrasadas y sin día: se arrastran al calendario o se planifican desde su detalle. */
export function TareasPorPlanificar({
  atrasadas,
  sinDia,
  zona,
  editable,
  alElegir,
  alAlternarHecha,
}: {
  atrasadas: readonly EventoConFecha[];
  sinDia: readonly Evento[];
  zona: string;
  editable: boolean;
  alElegir: (evento: Evento, conTeclado: boolean) => void;
  alAlternarHecha: (evento: Evento) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editable) return;
    const arrastre = new Draggable(contenedor.current!, {
      itemSelector: '[data-arrastrable]',
      longPressDelay: 350,
      eventData: (el) => ({
        title: el.dataset.titulo,
        duration: '01:00',
        extendedProps: { clave: el.dataset.arrastrable },
      }),
    });
    return () => arrastre.destroy();
  }, [editable]);

  const lista = (titulo: string, tareas: readonly Evento[]) =>
    tareas.length > 0 && (
      <section aria-label={titulo} className="mt-5">
        <h2 className="text-secundario cifras px-2 pb-1.5 text-[13px] font-semibold">
          {titulo} <span className="font-[450]">{tareas.length}</span>
        </h2>
        <ul>
          {tareas.map((t) => {
            const dia = tieneFecha(t) && (t.todoElDia ? t.fin : diaDe(t.inicio, zona));
            return (
              <li
                key={claveDe(t)}
                data-arrastrable={claveDe(t)}
                data-clave={claveDe(t)}
                data-titulo={t.titulo}
                style={estiloDeColor(t)}
                className="rounded-control bg-lienzo [@media(hover:hover)]:hover:bg-hundida flex min-h-11 items-center lg:min-h-8"
              >
                {editable ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={false}
                    aria-label={`Completar «${t.titulo}»`}
                    onClick={() => alAlternarHecha(t)}
                    className="grid size-11 shrink-0 place-items-center lg:size-8"
                  >
                    <Casilla hecha={false} />
                  </button>
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center lg:size-8">
                    <Casilla hecha={false} />
                  </span>
                )}
                <button
                  type="button"
                  onClick={(clic) => alElegir(t, clic.detail === 0)}
                  className="min-h-11 min-w-0 flex-1 truncate text-left lg:min-h-8"
                >
                  {t.titulo}
                </button>
                {dia && (
                  <span className="text-secundario cifras shrink-0 pr-2 pl-1 text-[13px]">
                    {diaCorto(dia)} {Number(dia.slice(8))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <div ref={contenedor}>
      {lista('Atrasadas', atrasadas)}
      {lista('Sin día', sinDia)}
    </div>
  );
}
