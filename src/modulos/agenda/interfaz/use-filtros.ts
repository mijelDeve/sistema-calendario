'use client';

import { useMemo } from 'react';
import { estaHecha, type Evento } from '../dominio/evento';
import { claveDeGrupo } from './grupos';
import { cambiarDireccion } from './use-direccion';

/** Qué se muestra. Vive en la dirección, así que se conserva al recargar y se puede guardar. */
export function useFiltros(parametros: URLSearchParams) {
  return useMemo(() => {
    const ocultos: ReadonlySet<string> = new Set(parametros.getAll('ocultar'));
    const conHechas = parametros.get('hechas') !== 'no';
    const conCanceladas = parametros.get('canceladas') === 'si';
    const cambiar = (hacer: (p: URLSearchParams) => void) => {
      const nuevos = new URLSearchParams(parametros);
      hacer(nuevos);
      // Filtrar no es ir a otro lugar: «Atrás» no lo deshace
      cambiarDireccion(nuevos, { reemplazar: true });
    };
    return {
      ocultos,
      conHechas,
      conCanceladas,
      seVe: (e: Evento) =>
        !ocultos.has(claveDeGrupo(e)) &&
        (conHechas || !estaHecha(e)) &&
        (conCanceladas || e.estado !== 'cancelada'),
      alternarGrupo: (clave: string) =>
        cambiar((p) => {
          p.delete('ocultar');
          for (const otra of ocultos) if (otra !== clave) p.append('ocultar', otra);
          if (!ocultos.has(clave)) p.append('ocultar', clave);
        }),
      alternarHechas: () =>
        cambiar((p) => (conHechas ? p.set('hechas', 'no') : p.delete('hechas'))),
      alternarCanceladas: () =>
        cambiar((p) => (conCanceladas ? p.delete('canceladas') : p.set('canceladas', 'si'))),
    };
  }, [parametros]);
}

export type Filtros = ReturnType<typeof useFiltros>;
