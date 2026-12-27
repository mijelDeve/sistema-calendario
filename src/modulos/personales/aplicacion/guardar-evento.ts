import type { Reloj } from '@/compartido/dominio/reloj';
import type { Resultado } from '@/compartido/dominio/resultado';
import {
  crearEventoPersonal,
  type ErrorDeEvento,
  type EventoPersonal,
} from '../dominio/evento-personal';
import type { RepositorioDePersonales } from './puertos/repositorio-de-personales';

/** Crea o cambia un evento. Repetirlo da el mismo resultado: deshacer es guardar lo anterior. */
export async function guardarEvento(
  deps: { repositorio: RepositorioDePersonales; reloj: Reloj },
  datos: EventoPersonal,
): Promise<Resultado<EventoPersonal, ErrorDeEvento>> {
  const evento = crearEventoPersonal(datos);
  if (evento.ok) await deps.repositorio.guardar(evento.valor, deps.reloj.ahora());
  return evento;
}
