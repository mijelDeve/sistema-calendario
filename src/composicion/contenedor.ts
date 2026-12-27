import 'server-only';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema, RelojDetenido } from '@/compartido/infraestructura/reloj-del-sistema';
import { verAgenda as casoVerAgenda, type Periodo } from '@/modulos/agenda/aplicacion/ver-agenda';
import { guardarEvento } from '@/modulos/personales/aplicacion/guardar-evento';
import type { EventoPersonal } from '@/modulos/personales/dominio/evento-personal';
import { RepositorioDePersonalesDrizzle } from '@/modulos/personales/infraestructura/repositorio-drizzle';
import { CopiaLocalDrizzle } from '@/modulos/fuentes/infraestructura/copia-local-drizzle';
import { FuenteSimulada } from '@/modulos/fuentes/infraestructura/simulada/fuente-simulada';

/**
 * Conecta los puertos con sus adaptadores. Las páginas, Server Actions y rutas de API
 * obtienen de aquí los casos de uso ya armados.
 */
export const reloj = () => {
  const { APP_TIMEZONE, APP_AHORA_DE_PRUEBA } = entorno();
  return APP_AHORA_DE_PRUEBA
    ? new RelojDetenido(APP_TIMEZONE, APP_AHORA_DE_PRUEBA)
    : new RelojDelSistema(APP_TIMEZONE);
};

export const copiaLocal = () => new CopiaLocalDrizzle(baseDeDatos(), entorno().APP_TIMEZONE);

const repositorioDePersonales = () => new RepositorioDePersonalesDrizzle(baseDeDatos());

export const personales = {
  enRango: (desde: string, hasta: string) => repositorioDePersonales().enRango(desde, hasta),
  guardar: (evento: EventoPersonal) =>
    guardarEvento({ repositorio: repositorioDePersonales(), reloj: reloj() }, evento),
  eliminar: (id: string) => repositorioDePersonales().eliminar(id),
};

export const conDatosDeEjemplo = () => entorno().APP_DATOS_DE_EJEMPLO === 'si';

/** Lee la copia local: nunca espera a los otros sistemas. */
export const verAgenda = (incluye?: Periodo) =>
  casoVerAgenda(
    { lector: conDatosDeEjemplo() ? new FuenteSimulada(reloj()) : copiaLocal(), reloj: reloj() },
    incluye,
  );
