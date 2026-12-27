'use client';

import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import { claveDe, estaHecha, type Evento } from '../dominio/evento';
import { completarTarea, moverEvento, type Lugar } from '../dominio/mover-evento';
import { lugarDe } from './formato';

/**
 * Los eventos en pantalla y sus cambios, que se ven al instante y se pueden deshacer.
 * Solo con datos de ejemplo: los cambios viven aquí y se pierden al recargar. Con los sistemas
 * conectados el calendario es de solo lectura hasta las etapas 3 y 4.
 */
export function useEventos(iniciales: readonly Evento[], zona: string) {
  const [eventos, setEventos] = useState(iniciales);
  // Al llegar datos nuevos del servidor, reemplazan a los que había
  const [recibidos, setRecibidos] = useState(iniciales);
  if (recibidos !== iniciales) {
    setRecibidos(iniciales);
    setEventos(iniciales);
  }
  const anteriores = useRef<Evento[]>([]);

  const reemplazar = useCallback((nuevo: Evento) => {
    const clave = claveDe(nuevo);
    setEventos((lista) => lista.map((e) => (claveDe(e) === clave ? nuevo : e)));
  }, []);

  const deshacer = useCallback(() => {
    const anterior = anteriores.current.pop();
    if (!anterior) return false;
    reemplazar(anterior);
    toast.dismiss();
    return true;
  }, [reemplazar]);

  const cambiar = useCallback(
    (antes: Evento, despues: Evento, mensaje: string) => {
      anteriores.current.push(antes);
      reemplazar(despues);
      toast(mensaje, { id: 'cambio', action: { label: 'Deshacer', onClick: () => deshacer() } });
    },
    [reemplazar, deshacer],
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

  return { eventos, mover, alternarHecha, deshacer };
}
