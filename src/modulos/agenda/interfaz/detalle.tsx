'use client';

import { ExternalLinkIcon, PencilIcon, Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { diaDe, lunesDe, minutosDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { Boton } from '@/compartido/interfaz/boton';
import { CAMPO } from '@/compartido/interfaz/campo';
import {
  diasQueToca,
  estaHecha,
  sePuedeCambiar,
  tieneFecha,
  type Evento,
  type EventoConFecha,
} from '../dominio/evento';
import type { Lugar } from '../dominio/mover-evento';
import { estiloDeColor } from './color';
import {
  cuando,
  diaLargo,
  duracionDe,
  horaDe,
  horaDeMinutos,
  mayuscula,
  NOMBRE_DE_ESTADO,
  NOMBRE_DE_ORIGEN,
  NOMBRE_DE_TIPO,
} from './formato';
import { Casilla, Simbolo } from './simbolo';

const DURACIONES = [15, 30, 45, 60, 90, 120, 180, 240];
const textoDeDuracion = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;

/** Mover sin arrastrar: accesos rápidos, día, hora y duración (§9). */
function CambiarFecha({
  evento,
  hoy,
  zona,
  alMover,
}: {
  evento: Evento;
  hoy: Dia;
  zona: string;
  alMover: (lugar: Lugar) => void;
}) {
  const conFecha = tieneFecha(evento) ? evento : null;
  const conHora = conFecha && !conFecha.todoElDia ? conFecha : null;
  const dia = conFecha ? (conHora ? diaDe(conHora.inicio, zona) : conFecha.inicio) : '';
  const minutos = conHora ? minutosDe(conHora.inicio, zona) : null;
  const duracion = conHora ? duracionDe(conHora)! : null;
  const atajos: [string, Dia][] = [
    ['Hoy', hoy],
    ['Mañana', sumarDias(hoy, 1)],
    ['Próxima semana', sumarDias(lunesDe(hoy), 7)],
  ];
  return (
    <section aria-labelledby="titulo-cambiar" className="border-borde mt-5 border-t pt-4">
      <h3 id="titulo-cambiar" className="text-secundario text-[13px] font-semibold">
        Cambiar fecha
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {atajos.map(([nombre, destino]) => (
          <Boton
            key={nombre}
            disabled={destino === dia}
            onClick={() => alMover({ dia: destino, minutos })}
          >
            {nombre}
          </Boton>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-1">
        <label className="col-span-2 text-[13px] font-medium lg:col-span-1">
          Día
          <input
            type="date"
            className={CAMPO}
            value={dia}
            onChange={(e) => e.target.value && alMover({ dia: e.target.value, minutos })}
          />
        </label>
        <label className="text-[13px] font-medium">
          Hora
          <input
            type="time"
            step={900}
            className={CAMPO}
            disabled={!conFecha}
            value={minutos === null ? '' : horaDeMinutos(minutos)}
            onChange={(e) => {
              const [h, m] = e.target.value.split(':').map(Number);
              alMover({ dia, minutos: h === undefined || m === undefined ? null : h * 60 + m });
            }}
          />
        </label>
        {duracion !== null && (
          <label className="text-[13px] font-medium">
            Duración
            <select
              className={CAMPO}
              value={duracion}
              onChange={(e) => alMover({ dia, minutos, duracion: Number(e.target.value) })}
            >
              {[...new Set([...DURACIONES, duracion])]
                .sort((a, b) => a - b)
                .map((m) => (
                  <option key={m} value={m}>
                    {textoDeDuracion(m)}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
    </section>
  );
}

/** El mismo contenido en el panel derecho y en el panel inferior del celular. */
export function Detalle({
  evento,
  cruces,
  hoy,
  zona,
  editable,
  alMover,
  alAlternarHecha,
  propio,
}: {
  evento: Evento;
  cruces: readonly EventoConFecha[];
  hoy: Dia;
  zona: string;
  editable: boolean;
  alMover: (lugar: Lugar) => void;
  alAlternarHecha: () => void;
  /** Solo en un evento propio. */
  propio?: {
    repeticion: string | null;
    notas: string | null;
    alEditar: () => void;
    alEliminar: () => void;
  };
}) {
  const { fecha, horario } = cuando(evento, zona);
  const hecha = estaHecha(evento);
  const diaDeLaTarea = tieneFecha(evento) ? diasQueToca(evento, zona).primero : null;
  const sistema = NOMBRE_DE_ORIGEN[evento.origen];
  return (
    <div style={estiloDeColor(evento)}>
      <dl className="cifras grid grid-cols-[80px_1fr] gap-y-2">
        <dt className="text-secundario">Cuándo</dt>
        <dd>
          {fecha}
          {horario && <span className="block">{horario}</span>}
        </dd>
        {propio?.repeticion && (
          <>
            <dt className="text-secundario">Repite</dt>
            <dd>{propio.repeticion}</dd>
          </>
        )}
        {evento.lugar && (
          <>
            <dt className="text-secundario">Lugar</dt>
            <dd className="wrap-anywhere">{evento.lugar}</dd>
          </>
        )}
        {propio?.notas && (
          <>
            <dt className="text-secundario">Notas</dt>
            <dd className="wrap-anywhere whitespace-pre-line">{propio.notas}</dd>
          </>
        )}
        {evento.tipo === 'tarea' && (
          <>
            <dt className="text-secundario">Estado</dt>
            <dd>{NOMBRE_DE_ESTADO[evento.estado]}</dd>
          </>
        )}
        {evento.fechaLimite && evento.fechaLimite !== diaDeLaTarea && (
          <>
            <dt className="text-secundario">Límite</dt>
            <dd>{mayuscula(diaLargo(evento.fechaLimite))}</dd>
          </>
        )}
        {evento.proyecto && (
          <>
            <dt className="text-secundario">Proyecto</dt>
            <dd className="flex items-baseline gap-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-[3px] bg-(--c)" />
              {evento.proyecto.nombre}
            </dd>
          </>
        )}
      </dl>
      {cruces.length > 0 && (
        <p className="text-aviso mt-4 flex gap-2">
          <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="cifras">
            Se cruza con{' '}
            {cruces
              .map((c) => `«${c.titulo}», de ${horaDe(c.inicio, zona)} a ${horaDe(c.fin, zona)}`)
              .join('; ')}
            .
          </span>
        </p>
      )}
      {editable && evento.tipo === 'tarea' && (
        <Boton className="mt-4" aria-pressed={hecha} onClick={alAlternarHecha}>
          <Casilla hecha={hecha} />
          {hecha ? 'Hecha' : 'Marcar como hecha'}
        </Boton>
      )}
      {propio ? (
        <div className="mt-5 flex gap-2">
          <Boton onClick={propio.alEditar}>
            <PencilIcon aria-hidden />
            Editar
          </Boton>
          <Boton variante="peligro" onClick={propio.alEliminar}>
            <Trash2Icon aria-hidden />
            Eliminar
          </Boton>
        </div>
      ) : sePuedeCambiar(evento, editable) ? (
        <CambiarFecha evento={evento} hoy={hoy} zona={zona} alMover={alMover} />
      ) : (
        <p className="text-secundario mt-4 text-[13px] leading-[18px]">Se cambia en {sistema}.</p>
      )}
      {evento.enlace && (
        <Boton comoHijo className="mt-4">
          <a href={evento.enlace} target="_blank" rel="noreferrer">
            Abrir en {sistema}
            <ExternalLinkIcon aria-hidden />
          </a>
        </Boton>
      )}
    </div>
  );
}

/** Tipo e icono sobre el título. */
export function TipoDelEvento({ evento }: { evento: Evento }) {
  return (
    <p
      style={estiloDeColor(evento)}
      className="flex items-center gap-1.5 text-[13px] leading-[18px] font-semibold"
    >
      {evento.tipo !== 'tarea' && <Simbolo evento={evento} />}
      {NOMBRE_DE_TIPO[evento.tipo]}
    </p>
  );
}
