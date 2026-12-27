import type { Dia } from '@/compartido/dominio/fechas';
import type { EventoPersonal } from '../../dominio/evento-personal';

/** Los eventos propios. No son una copia: ninguna sincronización pasa por aquí (§7). */
export interface RepositorioDePersonales {
  /** Los que pueden tocar el rango. Puede devolver de más: quien los muestra calcula las fechas. */
  enRango(desde: Dia, hasta: Dia): Promise<readonly EventoPersonal[]>;
  /** Crea o reemplaza, según el `id`. */
  guardar(evento: EventoPersonal, cuando: Date): Promise<void>;
  eliminar(id: string): Promise<void>;
}
