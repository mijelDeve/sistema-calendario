'use client';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PanelLeftIcon,
  PanelRightIcon,
  RefreshCwIcon,
  SearchIcon,
} from 'lucide-react';
import { Boton } from '@/compartido/interfaz/boton';
import { cn } from '@/compartido/interfaz/utilidades';
import { CANTIDADES, esVariosDias, nombreDeVista, type VariosDias, type Vista } from './vistas';

const PESTANA =
  'text-secundario min-h-11 flex-1 rounded-[6px] px-3 font-medium lg:min-h-8 lg:text-sm';
const ELEGIDA = 'bg-superficie text-texto';

/** Dónde estoy, moverme y cambiar de vista. */
export function Cabecera({
  titulo,
  soloAgenda,
  vista,
  alCambiarVista,
  alCambiarDePeriodo,
  alIrAHoy,
  alBuscar,
  alFiltrar,
  actualizar,
  izquierda,
  derecha,
}: {
  titulo: string;
  soloAgenda: boolean;
  vista: Vista;
  alCambiarVista: (vista: Vista) => void;
  alCambiarDePeriodo: (sentido: 1 | -1) => void;
  alIrAHoy: () => void;
  alBuscar: () => void;
  alFiltrar: () => void;
  /** Ausente con datos de ejemplo. */
  actualizar?: { enCurso: boolean; pedir: () => void };
  izquierda: { abierta: boolean; alternar: () => void };
  derecha: { abierta: boolean; alternar: () => void };
}) {
  const pestana = (v: Vista) => (
    <button
      key={v}
      type="button"
      aria-pressed={v === vista}
      onClick={() => alCambiarVista(v)}
      className={cn(PESTANA, v === vista && ELEGIDA)}
    >
      {nombreDeVista(v)}
    </button>
  );
  return (
    <header className="flex flex-wrap items-center gap-x-1 px-2 pt-2 pb-2 pl-5 lg:px-4 lg:pt-3">
      <Boton
        variante="fantasma"
        tamano="icono"
        className="-ml-2 hidden lg:inline-flex"
        aria-label="Barra izquierda"
        aria-pressed={izquierda.abierta}
        onClick={izquierda.alternar}
      >
        <PanelLeftIcon aria-hidden />
      </Boton>
      <h1
        className={cn(
          'cifras min-w-0 flex-1 basis-0 font-[640] lg:text-[20px] lg:leading-7',
          // En el celular, un mes largo ocupa dos líneas antes que empujar los botones
          soloAgenda ? 'text-[22px] leading-7' : 'text-[18px] leading-[22px]',
        )}
      >
        {titulo}
      </h1>
      <div className="flex items-center">
        <Boton
          variante="fantasma"
          tamano="icono"
          aria-label="Anterior"
          onClick={() => alCambiarDePeriodo(-1)}
        >
          <ChevronLeftIcon aria-hidden />
        </Boton>
        <Boton onClick={alIrAHoy}>Hoy</Boton>
        <Boton
          variante="fantasma"
          tamano="icono"
          aria-label="Siguiente"
          onClick={() => alCambiarDePeriodo(1)}
        >
          <ChevronRightIcon aria-hidden />
        </Boton>
      </div>
      <Boton
        variante="fantasma"
        tamano="icono"
        className="hidden lg:inline-flex"
        aria-label="Buscar o crear"
        title="Buscar o crear (Ctrl K)"
        onClick={alBuscar}
      >
        <SearchIcon aria-hidden />
      </Boton>
      {actualizar && (
        <Boton
          variante="fantasma"
          tamano="icono"
          className="hidden lg:inline-flex"
          aria-label={actualizar.enCurso ? 'Actualizando' : 'Actualizar'}
          onClick={actualizar.pedir}
        >
          <RefreshCwIcon aria-hidden className={cn(actualizar.enCurso && 'animate-spin')} />
        </Boton>
      )}
      <Boton
        variante="fantasma"
        tamano="icono"
        className="lg:hidden"
        aria-label="Filtros y tareas sin día"
        onClick={alFiltrar}
      >
        <ListFilterIcon aria-hidden />
      </Boton>
      {!soloAgenda && (
        <div
          role="group"
          aria-label="Vista"
          className="bg-hundida rounded-control mt-1 mr-3 flex w-full p-0.5 lg:mt-0 lg:mr-0 lg:w-auto"
        >
          {/* Por CSS y no por JavaScript: el servidor no sabe el ancho, y así no parpadea */}
          <div className="hidden lg:flex">
            {pestana('dia')}
            <select
              aria-label="Varios días"
              value={esVariosDias(vista) ? vista : ''}
              onChange={(e) => alCambiarVista(e.target.value as VariosDias)}
              className={cn(
                PESTANA,
                'cursor-pointer bg-transparent pr-1 pl-2',
                esVariosDias(vista) && ELEGIDA,
              )}
            >
              <option value="" disabled hidden>
                Días
              </option>
              {CANTIDADES.map((n) => (
                <option key={n} value={n}>
                  {nombreDeVista(n)}
                </option>
              ))}
            </select>
            {(['semana', 'mes', 'agenda'] as const).map(pestana)}
          </div>
          <div className="flex flex-1 lg:hidden">{(['dia', '3', 'mes'] as const).map(pestana)}</div>
        </div>
      )}
      <Boton
        variante="fantasma"
        tamano="icono"
        className="-mr-2 hidden lg:inline-flex"
        aria-label="Panel derecho"
        aria-pressed={derecha.abierta}
        onClick={derecha.alternar}
      >
        <PanelRightIcon aria-hidden />
      </Boton>
    </header>
  );
}
