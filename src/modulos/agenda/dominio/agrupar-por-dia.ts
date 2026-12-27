import { rangoDeDias, type Dia } from '@/compartido/dominio/fechas';
import { diasQueToca, type EventoConFecha } from './evento';

/** Todo el día primero, luego por hora y título (§8). */
export function compararEnElDia(a: EventoConFecha, b: EventoConFecha): number {
  if (a.todoElDia !== b.todoElDia) return a.todoElDia ? -1 : 1;
  const porHora = a.todoElDia ? 0 : Date.parse(a.inicio) - Date.parse(b.inicio);
  return porHora || a.titulo.localeCompare(b.titulo, 'es');
}

/** Cada día del rango con sus eventos. Uno de varios días aparece en cada uno. */
export function agruparPorDia(
  eventos: readonly EventoConFecha[],
  desde: Dia,
  cantidad: number,
  zona: string,
): { dia: Dia; eventos: EventoConFecha[] }[] {
  const conDias = eventos.map((evento) => ({ evento, ...diasQueToca(evento, zona) }));
  return rangoDeDias(desde, cantidad).map((dia) => ({
    dia,
    eventos: conDias
      .filter((e) => e.primero <= dia && e.ultimo >= dia)
      .map((e) => e.evento)
      .sort(compararEnElDia),
  }));
}
