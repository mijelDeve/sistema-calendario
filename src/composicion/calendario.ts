import 'server-only';
import type { Agenda, Periodo } from '@/modulos/agenda/aplicacion/ver-agenda';
import type { EstadoDeFuente } from '@/modulos/fuentes/dominio/estado-de-fuente';
import { conDatosDeEjemplo, verAgenda } from './contenedor';
import { estadoDeLasFuentes } from './sincronizacion';

/** Todo lo que necesita la pantalla del calendario. */
export interface DatosDelCalendario {
  readonly agenda: Agenda;
  readonly fuentes: readonly EstadoDeFuente[];
  readonly deEjemplo: boolean;
}

export async function verCalendario(incluye?: Periodo): Promise<DatosDelCalendario> {
  const deEjemplo = conDatosDeEjemplo();
  const [agenda, fuentes] = await Promise.all([
    verAgenda(incluye),
    deEjemplo ? [] : estadoDeLasFuentes(),
  ]);
  return { agenda, fuentes, deEjemplo };
}
