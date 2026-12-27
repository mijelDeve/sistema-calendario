'use client';

import { useMemo, type ReactNode } from 'react';
import { diaDe, lunesDe, rangoDeDias, type Dia } from '@/compartido/dominio/fechas';
import { cn } from '@/compartido/interfaz/utilidades';
import { agruparPorDia } from '../dominio/agrupar-por-dia';
import { claveDe, estaHecha, type EventoConFecha } from '../dominio/evento';
import { estiloDeColor } from './color';
import {
  describir,
  diaCorto,
  diaLargo,
  diaRelativo,
  horaDe,
  horaVisible,
  NOMBRE_DE_TIPO,
} from './formato';
import { Simbolo } from './simbolo';

const DIAS_A_LA_VISTA = 14;

export interface ComunDeLinea {
  zona: string;
  editable: boolean;
  cruces: ReadonlyMap<string, readonly EventoConFecha[]>;
  elegido: string | null;
  alElegir: (evento: EventoConFecha, conTeclado: boolean) => void;
  alAlternarHecha: (evento: EventoConFecha) => void;
}

export function Linea({
  evento,
  margen,
  zona,
  editable,
  cruces,
  elegido,
  alElegir,
  alAlternarHecha,
}: ComunDeLinea & { evento: EventoConFecha; margen: string }) {
  const clave = claveDe(evento);
  const seCruza = cruces.has(clave);
  const hecha = estaHecha(evento);
  const detalles = [
    NOMBRE_DE_TIPO[evento.tipo],
    evento.proyecto?.nombre,
    !evento.todoElDia && `hasta ${horaDe(evento.fin, zona)}`,
    evento.lugar,
  ].filter(Boolean);
  return (
    <li
      data-clave={clave}
      style={estiloDeColor(evento)}
      className={cn(
        'border-borde grid grid-cols-[52px_44px_minmax(0,1fr)] items-start border-b',
        clave === elegido && 'bg-acento-suave',
      )}
    >
      <span className="text-secundario cifras pt-2.5 text-[14px]" aria-hidden>
        {margen}
      </span>
      {editable && evento.tipo === 'tarea' ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={hecha}
          aria-label={`Completar «${evento.titulo}»`}
          onClick={() => alAlternarHecha(evento)}
          className="pulsable -ml-2.5 grid size-11 place-items-center rounded-full"
        >
          <Simbolo evento={evento} className="size-[18px]" />
        </button>
      ) : (
        <span className="-ml-2.5 grid size-11 place-items-center">
          <Simbolo evento={evento} className="size-[18px]" />
        </span>
      )}
      <button
        type="button"
        onClick={(clic) => alElegir(evento, clic.detail === 0)}
        className="-ml-2.5 min-h-14 py-2.5 text-left"
      >
        <span className="sr-only">{describir(evento, zona, seCruza)}</span>
        <span aria-hidden>
          <span
            className={cn(
              'block font-[560] wrap-anywhere',
              (hecha || evento.estado === 'cancelada') && 'text-tenue font-[450] line-through',
            )}
          >
            {evento.titulo}
          </span>
          <span className="text-secundario cifras block text-[13px] leading-[18px]">
            {detalles.join(', ')}
          </span>
          {seCruza && (
            <span className="text-aviso block text-[13px] leading-[18px] font-semibold">
              Se cruza con otro evento
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** Lo que va a la izquierda: la hora en que empieza ese día. */
export function margenDe(e: EventoConFecha, dia: Dia, zona: string): string {
  if (e.todoElDia) return 'Día';
  // Si viene de ayer, aquí empieza con el día
  return diaDe(e.inicio, zona) < dia ? horaVisible(0) : horaDe(e.inicio, zona);
}

/** Franja de la semana: elegir un día mueve la lista. */
function Franja({
  fecha,
  hoy,
  conEventos,
  alIrA,
}: {
  fecha: Dia;
  hoy: Dia;
  conEventos: ReadonlySet<Dia>;
  alIrA: (dia: Dia) => void;
}) {
  return (
    <div className="border-borde grid grid-cols-7 border-b px-3 pb-3 lg:hidden">
      {rangoDeDias(lunesDe(fecha), 7).map((dia) => (
        <button
          key={dia}
          type="button"
          aria-pressed={dia === fecha}
          aria-label={`${diaLargo(dia)}${dia === hoy ? ', hoy' : ''}`}
          onClick={() => alIrA(dia)}
          className={cn(
            'rounded-control cifras text-secundario flex min-h-[60px] flex-col items-center justify-center text-[12px] leading-4',
            dia === fecha && 'ring-acento ring-2 ring-inset',
            dia === hoy && 'bg-acento text-acento-texto',
          )}
        >
          {diaCorto(dia)}
          <span className={cn('text-[17px] leading-6 font-semibold', dia !== hoy && 'text-texto')}>
            {Number(dia.slice(8))}
          </span>
          <span
            className={cn('size-1 rounded-full bg-current', !conEventos.has(dia) && 'invisible')}
          />
        </button>
      ))}
    </div>
  );
}

/** Hoy, lo atrasado y los próximos días. Es la vista inicial del celular. */
export function VistaAgenda({
  fecha,
  hoy,
  ahora,
  eventos,
  atrasadas,
  alIrA,
  ...comun
}: ComunDeLinea & {
  fecha: Dia;
  hoy: Dia;
  ahora: string;
  eventos: readonly EventoConFecha[];
  atrasadas: readonly EventoConFecha[];
  alIrA: (dia: Dia) => void;
}) {
  const { zona } = comun;
  const dias = useMemo(
    () =>
      agruparPorDia(eventos, fecha, DIAS_A_LA_VISTA, zona).filter(
        (d) => d.dia === fecha || d.eventos.length > 0,
      ),
    [eventos, fecha, zona],
  );
  const conEventos = useMemo(
    () =>
      new Set(
        agruparPorDia(eventos, lunesDe(fecha), 7, zona)
          .filter((d) => d.eventos.length > 0)
          .map((d) => d.dia),
      ),
    [eventos, fecha, zona],
  );

  return (
    <div className="bg-lienzo h-full overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-8">
      <Franja fecha={fecha} hoy={hoy} conEventos={conEventos} alIrA={alIrA} />
      <div className="px-5 lg:max-w-[720px] lg:px-8">
        {fecha === hoy && atrasadas.length > 0 && (
          <section aria-labelledby="titulo-atrasadas" className="pt-5">
            <h2 id="titulo-atrasadas" className="pb-1 text-[15px] font-semibold">
              Atrasadas
            </h2>
            <ul>
              {atrasadas.map((e) => {
                const dia = e.todoElDia ? e.fin : diaDe(e.inicio, zona);
                return (
                  <Linea
                    key={claveDe(e)}
                    evento={e}
                    margen={`${diaCorto(dia)} ${Number(dia.slice(8))}`}
                    {...comun}
                  />
                );
              })}
            </ul>
          </section>
        )}
        {dias.map(({ dia, eventos: delDia }) => {
          const siguiente =
            dia === hoy ? delDia.findIndex((e) => !e.todoElDia && e.inicio > ahora) : -1;
          return (
            <section key={dia} aria-labelledby={`dia-${dia}`} className="pt-5">
              <h2 id={`dia-${dia}`} className="pb-1 text-[15px] font-semibold">
                {diaRelativo(dia, hoy)}
              </h2>
              {delDia.length === 0 && (
                <p className="text-secundario py-2">
                  {dia === hoy ? 'Nada para hoy' : 'Nada para este día'}
                </p>
              )}
              <ul>
                {delDia.map((e, i) => (
                  <FilaConAhora
                    key={claveDe(e)}
                    ahora={i === siguiente ? horaDe(ahora, zona) : null}
                  >
                    <Linea evento={e} margen={margenDe(e, dia, zona)} {...comun} />
                  </FilaConAhora>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Antes del primer evento que falta, una línea con la hora actual. */
function FilaConAhora({ ahora, children }: { ahora: string | null; children: ReactNode }) {
  return (
    <>
      {ahora && (
        <li className="text-acento cifras my-1.5 flex h-5 items-center gap-2 text-[13px] font-[640]">
          <span className="sr-only">Hora actual:</span>
          {ahora}
          <span className="h-0.5 flex-1 bg-current" />
        </li>
      )}
      {children}
    </>
  );
}
