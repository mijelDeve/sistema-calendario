import { diaDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import type { Reloj } from '@/compartido/dominio/reloj';
import { tieneFecha, tocaElRango, type Evento } from '../dominio/evento';
import type { LectorDeEventos } from './puertos/lector-de-eventos';

export interface Agenda {
  /** Con fecha y sin día juntos: la interfaz los separa. */
  readonly eventos: readonly Evento[];
  readonly desde: Dia;
  readonly hasta: Dia;
  readonly ahora: string;
  readonly zona: string;
}

const DIAS_ATRAS = 31;
const DIAS_ADELANTE = 92;

export interface Periodo {
  readonly desde: Dia;
  readonly hasta: Dia;
}

/** Un mes atrás y tres adelante: lo que siempre se mantiene al día (§7). */
export function rangoHabitual(reloj: Reloj): Periodo {
  const hoy = diaDe(reloj.ahora(), reloj.zonaHoraria);
  return { desde: sumarDias(hoy, -DIAS_ATRAS), hasta: sumarDias(hoy, DIAS_ADELANTE) };
}

/** Los meses completos que toca un periodo. */
export function mesesDe({ desde, hasta }: Periodo): Periodo {
  // El 28 más 4 días siempre cae en el mes siguiente
  const siguiente = sumarDias(`${hasta.slice(0, 7)}-28`, 4);
  return { desde: `${desde.slice(0, 7)}-01`, hasta: sumarDias(`${siguiente.slice(0, 7)}-01`, -1) };
}

/** El rango habitual, extendido hasta `incluye` si queda fuera, sin lo cancelado (§8). */
export async function verAgenda(
  deps: { lector: LectorDeEventos; reloj: Reloj },
  incluye?: Periodo,
): Promise<Agenda> {
  const ahora = deps.reloj.ahora();
  const zona = deps.reloj.zonaHoraria;
  const habitual = rangoHabitual(deps.reloj);
  const extra = incluye ? mesesDe(incluye) : habitual;
  const desde = extra.desde < habitual.desde ? extra.desde : habitual.desde;
  const hasta = extra.hasta > habitual.hasta ? extra.hasta : habitual.hasta;
  const [conFecha, sinDia] = await Promise.all([
    deps.lector.enRango(desde, hasta),
    deps.lector.sinDia(),
  ]);
  return {
    eventos: [
      ...conFecha.filter((e) => tieneFecha(e) && tocaElRango(e, desde, hasta, zona)),
      ...sinDia.filter((e) => !tieneFecha(e)),
    ].filter((e) => e.estado !== 'cancelada'),
    desde,
    hasta,
    ahora: ahora.toISOString(),
    zona,
  };
}
