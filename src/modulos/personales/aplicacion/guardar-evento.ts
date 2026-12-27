import type { Reloj } from '@/compartido/dominio/reloj';
import { exito, type Resultado } from '@/compartido/dominio/resultado';
import {
  crearEventoPersonal,
  type CambioDeEvento,
  type ErrorDeEvento,
} from '../dominio/evento-personal';
import type { RepositorioDePersonales } from './puertos/repositorio-de-personales';

/**
 * Crea, cambia o elimina eventos: todos o ninguno. Repetirlo da el mismo resultado, y deshacer es
 * guardar lo anterior.
 */
export async function guardarEventos(
  deps: { repositorio: RepositorioDePersonales; reloj: Reloj },
  cambios: readonly CambioDeEvento[],
): Promise<Resultado<null, ErrorDeEvento>> {
  const validos: CambioDeEvento[] = [];
  for (const { id, evento } of cambios) {
    const comprobado = evento && crearEventoPersonal({ ...evento, id });
    if (comprobado && !comprobado.ok) return comprobado;
    validos.push({ id, evento: comprobado?.valor ?? null });
  }
  await deps.repositorio.guardar(validos, deps.reloj.ahora());
  return exito(null);
}
