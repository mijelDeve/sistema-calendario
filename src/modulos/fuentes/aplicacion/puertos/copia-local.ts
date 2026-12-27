import type { FalloDeFuente, OrigenExterno } from '../../dominio/estado-de-fuente';
import type { EventoDeFuente, Rango } from './fuente-de-eventos';

/** La copia desechable de los sistemas externos. Los eventos personales nunca pasan por aquí. */
export interface CopiaLocal {
  /**
   * En una sola transacción: guarda lo recibido y quita lo que toca el rango (o no tiene día) y ya
   * no vino. Con `conservar: 'todo'` no quita nada.
   */
  reemplazar(
    origen: OrigenExterno,
    rango: Rango,
    eventos: readonly EventoDeFuente[],
    conservar: readonly string[] | 'todo',
  ): Promise<void>;
  /** Un solo evento, salvo que ya haya una versión más nueva. */
  guardar(evento: EventoDeFuente): Promise<void>;
  anotarExito(origen: OrigenExterno, cuando: Date, omitidos: number): Promise<void>;
  /** No cambia la fecha de la última copia buena. */
  anotarFallo(origen: OrigenExterno, fallo: FalloDeFuente): Promise<void>;
  estados(): Promise<readonly EstadoGuardado[]>;
}

export interface EstadoGuardado {
  readonly origen: string;
  readonly actualizadaEn: Date | null;
  readonly fallo: string | null;
  readonly omitidos: number;
}
