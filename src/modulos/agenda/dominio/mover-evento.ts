import {
  diasEntre,
  instanteDe,
  minutosEntre,
  sumarDias,
  sumarMinutos,
  type Dia,
} from '@/compartido/dominio/fechas';
import { sePuedeMover, tieneFecha, type Evento, type EventoConFecha } from './evento';

export const DURACION_POR_DEFECTO = 60;
export const DURACION_MINIMA = 15;

export interface Lugar {
  readonly dia: Dia;
  /** Minutos desde la medianoche, o `null` para todo el día. */
  readonly minutos: number | null;
  /** Minutos, o días si es de todo el día. Sin valor, conserva la que tenía o usa 60 minutos. */
  readonly duracion?: number;
}

/** El evento en su nuevo lugar, o `null` si no se puede mover desde el calendario. */
export function moverEvento(evento: Evento, lugar: Lugar, zona: string): EventoConFecha | null {
  if (!sePuedeMover(evento)) return null;
  if (lugar.minutos === null) {
    const anteriores =
      tieneFecha(evento) && evento.todoElDia ? diasEntre(evento.inicio, evento.fin) + 1 : 1;
    const dias = lugar.duracion ?? anteriores;
    return { ...evento, todoElDia: true, inicio: lugar.dia, fin: sumarDias(lugar.dia, dias - 1) };
  }
  const anterior =
    tieneFecha(evento) && !evento.todoElDia
      ? minutosEntre(evento.inicio, evento.fin)
      : DURACION_POR_DEFECTO;
  const duracion = Math.max(DURACION_MINIMA, lugar.duracion ?? anterior);
  const inicio = instanteDe(lugar.dia, lugar.minutos, zona);
  return { ...evento, todoElDia: false, inicio, fin: sumarMinutos(inicio, duracion) };
}

/** La tarea sin día ni hora. */
export const quitarDia = (evento: Evento): Evento => ({
  ...evento,
  todoElDia: true,
  inicio: null,
  fin: null,
});

/**
 * Solo si nadie más le puso fecha: en una tarea que viene de un proyecto, quitar el día borraría
 * también la fecha del proyecto, y no habría cómo deshacerlo.
 */
export const sePuedeQuitarDia = (evento: Evento) =>
  evento.tipo === 'tarea' && tieneFecha(evento) && !evento.fechaLimite;

/** Marca o desmarca una tarea. Lo que no es tarea queda igual. */
export const completarTarea = (evento: Evento, hecha: boolean): Evento =>
  evento.tipo === 'tarea' ? { ...evento, estado: hecha ? 'hecha' : 'por_hacer' } : evento;
