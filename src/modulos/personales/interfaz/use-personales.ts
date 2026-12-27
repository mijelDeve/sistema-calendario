'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { EventoPersonal } from '../dominio/evento-personal';
import { eliminarPersonal, guardarPersonal } from './acciones';

interface Cambio {
  /** `null`: eliminado. */
  readonly evento: EventoPersonal | null;
  readonly numero: number;
  /** Cuándo lo confirmó el servidor. `null` mientras se guarda. */
  readonly guardadoEn: number | null;
  /** A dónde volver si no se pudo guardar. */
  readonly previo?: Cambio;
}

/** Lo que llegó del servidor y el momento en que se pidió. */
export interface PersonalesRecibidos {
  readonly eventos: readonly EventoPersonal[];
  readonly pedidoEn: number;
}

const SIN_SERVIDOR = 'el calendario no responde';

/**
 * Los eventos propios, con los cambios a la vista antes de guardarse. Una actualización que se
 * pidió antes de terminar de guardar no los revierte (§7): el cambio manda hasta que llegue una
 * lectura posterior.
 */
export function usePersonales(recibidos: PersonalesRecibidos) {
  const [cambios, setCambios] = useState<ReadonlyMap<string, Cambio>>(new Map());
  const [anteriores, setAnteriores] = useState(recibidos.eventos);
  const contador = useRef(0);
  if (anteriores !== recibidos.eventos) {
    setAnteriores(recibidos.eventos);
    setCambios(
      (antes) =>
        new Map(
          [...antes].filter(([, c]) => c.guardadoEn === null || c.guardadoEn >= recibidos.pedidoEn),
        ),
    );
  }

  const personales = useMemo(() => {
    const porId = new Map(recibidos.eventos.map((e) => [e.id, e]));
    for (const [id, { evento }] of cambios) {
      if (evento) porId.set(id, evento);
      else porId.delete(id);
    }
    return [...porId.values()];
  }, [recibidos.eventos, cambios]);

  /** Guarda (o elimina, con `null`). Devuelve el motivo si no se pudo, y lo deja como estaba. */
  const cambiar = useCallback(
    async (id: string, evento: EventoPersonal | null): Promise<string | null> => {
      const numero = ++contador.current;
      /** Solo si nadie cambió el mismo evento después. */
      const siSigue = (hacer: (antes: Map<string, Cambio>) => void) =>
        setCambios((antes) => {
          if (antes.get(id)?.numero !== numero) return antes;
          const nuevos = new Map(antes);
          hacer(nuevos);
          return nuevos;
        });
      setCambios((antes) => {
        const previo = antes.get(id);
        return new Map(antes).set(id, {
          evento,
          numero,
          guardadoEn: null,
          ...(previo && { previo: { ...previo, previo: undefined } }),
        });
      });

      let motivo: string | null = null;
      try {
        if (evento) {
          const r = await guardarPersonal(evento);
          if (!r.ok) motivo = r.error.mensaje;
        } else await eliminarPersonal(id);
      } catch {
        motivo = SIN_SERVIDOR;
      }
      if (motivo === null)
        siSigue((nuevos) => nuevos.set(id, { evento, numero, guardadoEn: Date.now() }));
      else
        siSigue((nuevos) => {
          const previo = nuevos.get(id)?.previo;
          if (previo) nuevos.set(id, previo);
          else nuevos.delete(id);
        });
      return motivo;
    },
    [],
  );

  return { personales, cambiar };
}
