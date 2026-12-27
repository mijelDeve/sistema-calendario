'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { CambioDeEvento, EventoPersonal } from '../dominio/evento-personal';
import { guardarPersonales } from './acciones';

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

  /** Guarda todos los cambios o ninguno. Devuelve el motivo si no se pudo, y deja todo como estaba. */
  const cambiar = useCallback(async (lista: readonly CambioDeEvento[]): Promise<string | null> => {
    const numero = ++contador.current;
    setCambios((antes) => {
      const nuevos = new Map(antes);
      for (const { id, evento } of lista) {
        const previo = antes.get(id);
        nuevos.set(id, {
          evento,
          numero,
          guardadoEn: null,
          ...(previo && { previo: { ...previo, previo: undefined } }),
        });
      }
      return nuevos;
    });

    let motivo: string | null = null;
    try {
      const r = await guardarPersonales(lista);
      if (!r.ok) motivo = r.error.mensaje;
    } catch {
      motivo = SIN_SERVIDOR;
    }
    setCambios((antes) => {
      const nuevos = new Map(antes);
      for (const { id, evento } of lista) {
        const actual = antes.get(id);
        // Alguien cambió el mismo evento después
        if (actual?.numero !== numero) continue;
        if (motivo === null) nuevos.set(id, { evento, numero, guardadoEn: Date.now() });
        else if (actual.previo) nuevos.set(id, actual.previo);
        else nuevos.delete(id);
      }
      return nuevos;
    });
    return motivo;
  }, []);

  return { personales, cambiar };
}
