import type { Evento, Origen, ProyectoDelEvento } from '../dominio/evento';

/** Un proyecto dentro de un sistema: lo que se muestra u oculta en la barra lateral. */
export interface Grupo {
  readonly origen: Origen;
  readonly proyecto?: ProyectoDelEvento;
}

export const claveDeGrupo = (g: Grupo) => `${g.origen}:${g.proyecto?.id ?? ''}`;

export const nombreDeGrupo = (g: Grupo) =>
  g.proyecto?.nombre ?? (g.origen === 'calendario' ? 'Mis eventos' : 'Sin proyecto');

const ORDEN: Origen[] = ['mis-tareas', 'proyectos', 'calendario'];

/** Sistemas en orden fijo; dentro, los proyectos por nombre y al final lo que no tiene. */
export function gruposDe(eventos: readonly Evento[]): Grupo[] {
  const unicos = new Map<string, Grupo>();
  for (const { origen, proyecto } of eventos) {
    const grupo: Grupo = proyecto ? { origen, proyecto } : { origen };
    unicos.set(claveDeGrupo(grupo), grupo);
  }
  return [...unicos.values()].sort(
    (a, b) =>
      ORDEN.indexOf(a.origen) - ORDEN.indexOf(b.origen) ||
      Number(!a.proyecto) - Number(!b.proyecto) ||
      (a.proyecto?.nombre ?? '').localeCompare(b.proyecto?.nombre ?? '', 'es'),
  );
}
