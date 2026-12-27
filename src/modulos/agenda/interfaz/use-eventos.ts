'use client';

import { useCallback, useState } from 'react';
import { claveDe, estaHecha, type Evento } from '../dominio/evento';
import { completarTarea, moverEvento, type Lugar } from '../dominio/mover-evento';
import { lugarDe } from './formato';
import type { Historial } from './use-historial';

/**
 * Los eventos de los otros sistemas y sus cambios, que se ven al instante y se pueden deshacer.
 * Solo con datos de ejemplo: los cambios viven aquí y se pierden al recargar. Con los sistemas
 * conectados el calendario es de solo lectura para ellos hasta la etapa 4.
 */
export function useEventos(iniciales: readonly Evento[], zona: string, { registrar }: Historial) {
  const [eventos, setEventos] = useState(iniciales);
  // Al llegar datos nuevos del servidor, reemplazan a los que había
  const [recibidos, setRecibidos] = useState(iniciales);
  if (recibidos !== iniciales) {
    setRecibidos(iniciales);
    setEventos(iniciales);
  }

  const reemplazar = useCallback((nuevo: Evento) => {
    const clave = claveDe(nuevo);
    setEventos((lista) => lista.map((e) => (claveDe(e) === clave ? nuevo : e)));
  }, []);

  const cambiar = useCallback(
    (antes: Evento, despues: Evento, mensaje: string) => {
      reemplazar(despues);
      registrar(mensaje, () => reemplazar(antes));
    },
    [reemplazar, registrar],
  );

  /** `false` si ese evento no se mueve desde el calendario. */
  const mover = useCallback(
    (evento: Evento, lugar: Lugar): boolean => {
      const movido = moverEvento(evento, lugar, zona);
      if (!movido) return false;
      if (movido.inicio === evento.inicio && movido.fin === evento.fin) return true;
      cambiar(evento, movido, `Quedó para el ${lugarDe(movido, zona)}`);
      return true;
    },
    [cambiar, zona],
  );

  const alternarHecha = useCallback(
    (evento: Evento) => {
      const hecha = !estaHecha(evento);
      cambiar(
        evento,
        completarTarea(evento, hecha),
        hecha ? 'Tarea completada' : 'Tarea reabierta',
      );
    },
    [cambiar],
  );

  return { eventos, mover, alternarHecha };
}
