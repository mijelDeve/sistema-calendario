'use client';

import { ArrowRightIcon, CommandIcon, PlusIcon, SearchIcon, type LucideIcon } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useMemo, useRef, useState } from 'react';
import type { Dia } from '@/compartido/dominio/fechas';
import { cn } from '@/compartido/interfaz/utilidades';
import type { LugarNuevo } from '@/modulos/personales';
import { claveDe, tieneFecha, type Evento } from '../dominio/evento';
import { interpretar, plano, type Interpretacion } from '../dominio/interpretar-texto';
import { estiloDeColor } from './color';
import { cuando, diaLargo, horaVisible, mayuscula, NOMBRE_DE_TIPO } from './formato';
import { Simbolo } from './simbolo';

/** Algo que se puede hacer por su nombre: cambiar de vista, de tema, un filtro… */
export interface Orden {
  readonly nombre: string;
  /** Otras palabras con las que se busca. */
  readonly tambien?: string;
  readonly atajo?: string;
  readonly hacer: () => void;
}

interface Opcion {
  readonly clave: string;
  readonly Icono?: LucideIcon;
  readonly evento?: Evento;
  readonly texto: string;
  readonly detalle?: string;
  readonly dudas?: readonly string[];
  readonly atajo?: string;
  readonly hacer: () => void;
}

const EVENTOS = 8;
const conAnio = (dia: Dia) => `${mayuscula(diaLargo(dia))} de ${dia.slice(0, 4)}`;

/** Dónde quedaría lo escrito, y lo que se supuso para completarlo. */
function completar(
  i: Interpretacion,
  porDefecto: LugarNuevo,
): { lugar: LugarNuevo; dudas: readonly string[] } {
  if (i.dia === null)
    return {
      lugar: { ...porDefecto, duracion: i.duracion ?? porDefecto.duracion },
      dudas: [...i.dudas, 'Sin fecha: se toma la próxima hora.'],
    };
  if (i.minutos === null)
    return {
      lugar: { dia: i.dia, minutos: null, duracion: 1 },
      dudas: i.todoElDia ? i.dudas : [...i.dudas, 'Sin hora: queda de todo el día.'],
    };
  return {
    lugar: { dia: i.dia, minutos: i.minutos, duracion: i.duracion ?? porDefecto.duracion },
    dudas: i.dudas,
  };
}

const describirLugar = ({ dia, minutos, duracion }: LugarNuevo) =>
  `${conAnio(dia)}, ${
    minutos === null
      ? 'todo el día'
      : `${horaVisible(minutos)} a ${horaVisible((minutos + duracion) % 1440)}`
  }`;

/** Un solo campo para buscar, ir a una fecha, crear escribiendo y dar órdenes (§9). */
export function MenuDeComandos({
  hoy,
  minutosAhora,
  zona,
  eventos,
  ordenes,
  porDefecto,
  alIrA,
  alAbrir,
  alCrear,
  alCerrar,
}: {
  hoy: Dia;
  minutosAhora: number;
  zona: string;
  /** Lo descargado, en el orden en que conviene mostrarlo. */
  eventos: readonly Evento[];
  ordenes: readonly Orden[];
  porDefecto: LugarNuevo;
  alIrA: (dia: Dia) => void;
  alAbrir: (evento: Evento) => void;
  alCrear: (lugar: LugarNuevo, titulo: string) => void;
  alCerrar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [elegida, setElegida] = useState(0);
  const hizoAlgo = useRef(false);

  const opciones = useMemo<Opcion[]>(() => {
    const deOrden = (o: Orden): Opcion => ({
      clave: `orden:${o.nombre}`,
      Icono: CommandIcon,
      texto: o.nombre,
      atajo: o.atajo,
      hacer: o.hacer,
    });
    const palabras = plano(texto).split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return ordenes.map(deOrden);

    const i = interpretar(texto, hoy, minutosAhora);
    const soloFecha = i.dia !== null && i.titulo === '' && i.minutos === null;
    const irA = (dia: Dia, dudas?: readonly string[]): Opcion => ({
      clave: `ir:${dia}`,
      Icono: ArrowRightIcon,
      texto: `Ir al ${diaLargo(dia)} de ${dia.slice(0, 4)}`,
      dudas,
      hacer: () => alIrA(dia),
    });
    const { lugar, dudas } = completar(i, porDefecto);
    const crear: Opcion = {
      clave: 'crear',
      Icono: PlusIcon,
      texto: i.titulo ? `Crear «${i.titulo}»` : 'Crear evento',
      detalle: describirLugar(lugar),
      dudas,
      hacer: () => alCrear(lugar, i.titulo),
    };
    const contiene = (donde: string) => {
      const p = plano(donde);
      return palabras.every((x) => p.includes(x));
    };
    const deEventos = eventos
      .filter((e) => contiene(`${e.titulo} ${e.proyecto?.nombre ?? ''} ${e.lugar ?? ''}`))
      .slice(0, EVENTOS)
      .map((e): Opcion => {
        const { fecha, horario } = cuando(e, zona);
        const anio = tieneFecha(e) && !e.inicio.startsWith(hoy.slice(0, 4));
        return {
          clave: claveDe(e),
          evento: e,
          texto: e.titulo,
          detalle: [
            NOMBRE_DE_TIPO[e.tipo],
            `${fecha}${anio ? ` de ${e.inicio.slice(0, 4)}` : ''}`,
            horario.toLowerCase(),
          ]
            .filter(Boolean)
            .join(', '),
          hacer: () => alAbrir(e),
        };
      });
    const deOrdenes = ordenes
      .filter((o) => contiene(`${o.nombre} ${o.tambien ?? ''}`))
      .map(deOrden);

    if (soloFecha)
      return [irA(i.dia!, i.dudas), ...(i.pasada ? [irA(i.pasada)] : []), ...deEventos, crear];
    if (i.dia !== null) return [crear, ...deEventos, ...deOrdenes];
    return [...deOrdenes, ...deEventos, crear];
  }, [texto, hoy, minutosAhora, zona, eventos, ordenes, porDefecto, alIrA, alAbrir, alCrear]);

  const actual = Math.min(elegida, opciones.length - 1);
  const ejecutar = (opcion: Opcion | undefined) => {
    if (!opcion) return;
    hizoAlgo.current = true;
    alCerrar();
    opcion.hacer();
  };
  const elegir = (n: number) => {
    const nueva = (n + opciones.length) % opciones.length;
    setElegida(nueva);
    document.getElementById(`comando-${nueva}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <Dialog.Root open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-velo fixed inset-0 z-50" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => hizoAlgo.current && e.preventDefault()}
          className="border-borde bg-superficie text-texto rounded-panel shadow-flotante fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-h-[min(70dvh,520px)] max-w-[560px] flex-col overflow-hidden border lg:top-[12dvh]"
        >
          <Dialog.Title className="sr-only">Buscar o crear</Dialog.Title>
          <div className="border-borde flex items-center gap-2.5 border-b px-4">
            <SearchIcon aria-hidden className="text-secundario size-[18px] shrink-0" />
            <input
              role="combobox"
              aria-expanded
              aria-controls="lista-de-comandos"
              aria-activedescendant={`comando-${actual}`}
              aria-label="Buscar, ir a una fecha o crear"
              placeholder="Busca, o escribe «Dentista viernes 3pm»"
              autoComplete="off"
              maxLength={200}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setElegida(0);
              }}
              onKeyDown={(tecla) => {
                if (tecla.nativeEvent.isComposing) return;
                const paso = { ArrowDown: 1, ArrowUp: -1 }[tecla.key];
                if (paso) elegir(actual + paso);
                else if (tecla.key === 'Enter') ejecutar(opciones[actual]);
                else if (tecla.key.toLowerCase() === 'k' && (tecla.ctrlKey || tecla.metaKey))
                  alCerrar();
                else return;
                tecla.preventDefault();
              }}
              className="min-h-12 min-w-0 flex-1 bg-transparent outline-none"
            />
          </div>
          <ul
            id="lista-de-comandos"
            role="listbox"
            aria-label="Resultados"
            className="min-h-0 overflow-y-auto overscroll-contain p-1.5"
          >
            {opciones.map((o, n) => (
              <li
                key={o.clave}
                id={`comando-${n}`}
                role="option"
                aria-selected={n === actual}
                onPointerMove={() => n !== actual && setElegida(n)}
                onClick={() => ejecutar(o)}
                style={o.evento && estiloDeColor(o.evento)}
                className={cn(
                  'rounded-control flex min-h-11 cursor-default items-start gap-2.5 px-2.5 py-2 lg:min-h-9 lg:py-1.5',
                  n === actual && 'bg-hundida',
                )}
              >
                {o.evento && <Simbolo evento={o.evento} className="mt-[3px]" />}
                {o.Icono && (
                  <o.Icono aria-hidden className="text-secundario mt-[3px] size-4 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block wrap-anywhere">{o.texto}</span>
                  {o.detalle && (
                    <span className="text-secundario cifras block text-[13px] leading-[18px]">
                      {o.detalle}
                    </span>
                  )}
                  {o.dudas?.map((duda) => (
                    <span key={duda} className="text-aviso cifras block text-[13px] leading-[18px]">
                      {duda}
                    </span>
                  ))}
                </span>
                {o.atajo && (
                  <kbd className="text-secundario hidden pt-0.5 [font-family:inherit] text-[13px] lg:block">
                    {o.atajo}
                  </kbd>
                )}
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
