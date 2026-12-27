import type { Dia } from '@/compartido/dominio/fechas';
import { diasQueToca, estaHecha, type EventoConFecha } from './evento';

/** Tarea sin terminar cuyo día ya pasó. Conserva su fecha original (§8). */
export const esAtrasada = (e: EventoConFecha, hoy: Dia, zona: string) =>
  e.tipo === 'tarea' &&
  !estaHecha(e) &&
  e.estado !== 'cancelada' &&
  diasQueToca(e, zona).ultimo < hoy;

export const tareasAtrasadas = (eventos: readonly EventoConFecha[], hoy: Dia, zona: string) =>
  eventos
    .filter((e) => esAtrasada(e, hoy, zona))
    .sort((a, b) => diasQueToca(a, zona).ultimo.localeCompare(diasQueToca(b, zona).ultimo));
