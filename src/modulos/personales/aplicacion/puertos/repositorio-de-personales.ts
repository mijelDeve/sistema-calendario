import type { Dia } from '@/compartido/dominio/fechas';
import type { CambioDeEvento, EventoPersonal } from '../../dominio/evento-personal';

/** Los eventos propios. No son una copia: ninguna sincronización pasa por aquí (§7). */
export interface RepositorioDePersonales {
  /** Los que pueden tocar el rango. Puede devolver de más: quien los muestra calcula las fechas. */
  enRango(desde: Dia, hasta: Dia): Promise<readonly EventoPersonal[]>;
  /** Crea, reemplaza o elimina, según el `id`. Todo en una transacción. */
  guardar(cambios: readonly CambioDeEvento[], cuando: Date): Promise<void>;
}
