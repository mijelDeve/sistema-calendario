import 'server-only';
import type { Agenda, Periodo } from '@/modulos/agenda/aplicacion/ver-agenda';
import type { EstadoDeFuente } from '@/modulos/fuentes/dominio/estado-de-fuente';
import type { EventoPersonal } from '@/modulos/personales/dominio/evento-personal';
import { conDatosDeEjemplo, personales, verAgenda } from './contenedor';
import { estadoDeLasFuentes } from './sincronizacion';

/** Todo lo que necesita la pantalla del calendario. */
export interface DatosDelCalendario {
  readonly agenda: Agenda;
  /** Los propios que tocan el rango de la agenda. Sus fechas se calculan en el navegador. */
  readonly personales: readonly EventoPersonal[];
  readonly fuentes: readonly EstadoDeFuente[];
  readonly deEjemplo: boolean;
}

export async function verCalendario(incluye?: Periodo): Promise<DatosDelCalendario> {
  const deEjemplo = conDatosDeEjemplo();
  const [agenda, fuentes] = await Promise.all([
    verAgenda(incluye),
    deEjemplo ? [] : estadoDeLasFuentes(),
  ]);
  const propios = await personales.enRango(agenda.desde, agenda.hasta);
  return { agenda, personales: propios, fuentes, deEjemplo };
}
