import { diasDelIntervalo, sumarDias, type Dia } from '@/compartido/dominio/fechas';

export type TipoDeEvento = 'tarea' | 'reunion' | 'hito' | 'entrega' | 'cobro' | 'personal';
export type Origen = 'mis-tareas' | 'proyectos' | 'calendario';
export type EstadoDeEvento =
  'por_hacer' | 'en_progreso' | 'hecha' | 'programada' | 'realizada' | 'cancelada';

export interface ProyectoDelEvento {
  readonly id: string;
  readonly nombre: string;
  /** Hexadecimal, `#RRGGBB`. */
  readonly color: string;
}

/** Algo con fecha, venga del sistema que venga (CALENDARIO.md §6). */
export interface Evento {
  readonly id: string;
  readonly origen: Origen;
  readonly tipo: TipoDeEvento;
  readonly titulo: string;
  readonly todoElDia: boolean;
  /** Un día si es de todo el día, un instante UTC si tiene hora, `null` si no tiene fecha. */
  readonly inicio: string | null;
  /** Igual que `inicio`. En los de todo el día es **inclusivo**. */
  readonly fin: string | null;
  readonly zonaHoraria: string;
  readonly estado: EstadoDeEvento;
  readonly proyecto?: ProyectoDelEvento;
  readonly enlace?: string;
  /** La fecha que le puso su proyecto, si se planea para otro día. */
  readonly fechaLimite?: Dia;
  readonly lugar?: string;
  /** El de un evento propio. En los demás manda el del proyecto. */
  readonly color?: string;
  /** Solo en los eventos propios: cuál es y, si se repite, cuál de sus fechas. */
  readonly propio?: { readonly id: string; readonly dia: Dia };
  readonly modificadoEn?: string;
}

export type EventoConFecha = Evento & { readonly inicio: string; readonly fin: string };

export const tieneFecha = (e: Evento): e is EventoConFecha => e.inicio !== null && e.fin !== null;

/** Identidad en el calendario: dos sistemas pueden repetir un `id`. */
export const claveDe = (e: Pick<Evento, 'origen' | 'id'>) => `${e.origen}:${e.id}`;

/** Reuniones, hitos, entregas y cobros se cambian en su sistema, no aquí (§2). */
export const sePuedeMover = (e: Evento) => e.tipo === 'tarea' || e.tipo === 'personal';

/** Los propios siempre; los demás, solo con datos de ejemplo hasta la etapa 4. */
export const sePuedeCambiar = (e: Evento, deEjemplo: boolean) =>
  e.propio !== undefined || (deEjemplo && sePuedeMover(e));

export const estaHecha = (e: Evento) => e.estado === 'hecha';

/** Primer y último día que toca, vistos en `zona`. */
export function diasQueToca(e: EventoConFecha, zona: string): { primero: Dia; ultimo: Dia } {
  if (e.todoElDia) return { primero: e.inicio, ultimo: e.fin };
  return diasDelIntervalo(e.inicio, e.fin, zona);
}

export const tocaElRango = (e: EventoConFecha, desde: Dia, hasta: Dia, zona: string) => {
  const { primero, ultimo } = diasQueToca(e, zona);
  return primero <= hasta && ultimo >= desde;
};

/** Fin exclusivo de un evento de todo el día, como lo piden algunas interfaces. */
export const finExclusivo = (e: EventoConFecha) => (e.todoElDia ? sumarDias(e.fin, 1) : e.fin);
