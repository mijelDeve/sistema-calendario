'use client';

import { useMemo } from 'react';
import type { Dia } from '@/compartido/dominio/fechas';
import { cn } from '@/compartido/interfaz/utilidades';
import { agruparPorDia } from '../dominio/agrupar-por-dia';
import { claveDe, type EventoConFecha } from '../dominio/evento';
import { estiloDeColor } from './color';
import { diaLargo, diaRelativo } from './formato';
import { useDeslizar } from './use-deslizar';
import { Linea, margenDe, type ComunDeLinea } from './vista-agenda';

const PUNTOS = 3;
const nunca = () => false;

/** El mes con puntos por día. Al tocar uno, su lista aparece debajo (§9). */
export function MesDelCelular({
  fecha,
  hoy,
  desde,
  eventos,
  alIrA,
  alCambiarDePeriodo,
  ...comun
}: ComunDeLinea & {
  fecha: Dia;
  hoy: Dia;
  /** El lunes en que empieza la cuadrícula. */
  desde: Dia;
  eventos: readonly EventoConFecha[];
  alIrA: (dia: Dia) => void;
  alCambiarDePeriodo: (sentido: 1 | -1) => void;
}) {
  const { zona } = comun;
  const dias = useMemo(() => agruparPorDia(eventos, desde, 42, zona), [eventos, desde, zona]);
  const elegido = dias.find((d) => d.dia === fecha);
  const gestos = useDeslizar(alCambiarDePeriodo, nunca);
  return (
    <div className="flex h-full flex-col overflow-y-auto pb-4">
      <div className="border-borde border-b px-3 pb-2" {...gestos}>
        <div aria-hidden className="text-tenue grid grid-cols-7 text-center text-[12px] leading-6">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letra, i) => (
            <span key={i}>{letra}</span>
          ))}
        </div>
        <div className="cifras grid grid-cols-7">
          {dias.map(({ dia, eventos: suyos }) => (
            <button
              key={dia}
              type="button"
              aria-pressed={dia === fecha}
              aria-label={`${diaLargo(dia)}${dia === hoy ? ', hoy' : ''}, ${
                suyos.length === 1 ? '1 evento' : `${suyos.length} eventos`
              }`}
              onClick={() => alIrA(dia)}
              className={cn(
                'rounded-control flex min-h-12 flex-col items-center justify-center text-[16px] leading-6',
                dia.slice(0, 7) !== fecha.slice(0, 7) && 'text-tenue',
                dia === fecha && 'ring-acento ring-2 ring-inset',
                dia === hoy && 'bg-acento text-acento-texto font-[640]',
              )}
            >
              {Number(dia.slice(8))}
              <span aria-hidden className="flex h-1.5 gap-0.5">
                {suyos.slice(0, PUNTOS).map((e) => (
                  <span
                    key={claveDe(e)}
                    style={estiloDeColor(e)}
                    className={cn('size-1.5 rounded-full', dia === hoy ? 'bg-current' : 'bg-(--c)')}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>
      <section aria-labelledby="titulo-del-dia" className="px-5 pt-4">
        <h2 id="titulo-del-dia" className="pb-1 text-[15px] font-semibold">
          {diaRelativo(fecha, hoy)}
        </h2>
        {!elegido?.eventos.length && <p className="text-secundario py-2">Nada para este día</p>}
        <ul>
          {elegido?.eventos.map((e) => (
            <Linea key={claveDe(e)} evento={e} margen={margenDe(e, fecha, zona)} {...comun} />
          ))}
        </ul>
      </section>
    </div>
  );
}
