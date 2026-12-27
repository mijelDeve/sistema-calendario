import type { Dia } from '@/compartido/dominio/fechas';
import type { Evento } from '../../dominio/evento';

export interface LectorDeEventos {
  /** Todo lo que toque el rango, ambos días inclusive. */
  enRango(desde: Dia, hasta: Dia): Promise<readonly Evento[]>;
  /** Tareas sin día asignado. */
  sinDia(): Promise<readonly Evento[]>;
}
