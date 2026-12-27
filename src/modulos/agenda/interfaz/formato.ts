import { diaDe, diasEntre, minutosDe, minutosEntre, type Dia } from '@/compartido/dominio/fechas';
import {
  diaCorto,
  diaLargo,
  diaYNumero,
  horaDeMinutos,
  horaVisible,
  mayuscula,
  mesDe,
} from '@/compartido/interfaz/textos-de-fecha';
import {
  diasQueToca,
  tieneFecha,
  type Evento,
  type EventoConFecha,
  type Origen,
  type TipoDeEvento,
} from '../dominio/evento';

export const NOMBRE_DE_TIPO: Record<TipoDeEvento, string> = {
  tarea: 'Tarea',
  reunion: 'Reunión',
  hito: 'Hito',
  entrega: 'Entrega',
  cobro: 'Cobro',
  personal: 'Personal',
};

export const NOMBRE_DE_ORIGEN: Record<Origen, string> = {
  'mis-tareas': 'Mis Tareas',
  proyectos: 'Proyectos',
  calendario: 'Personales',
};

export { diaCorto, diaLargo, diaYNumero, horaDeMinutos, horaVisible, mayuscula, mesDe };

/** «Enero 2027», o «Dic 2026 – ene 2027» si el periodo toca dos meses. */
export function tituloDelPeriodo(desde: Dia, hasta: Dia): string {
  if (desde.slice(0, 7) === hasta.slice(0, 7))
    return mayuscula(`${mesDe(desde)} ${desde.slice(0, 4)}`);
  const corto = (d: Dia, conAnio: boolean) =>
    mesDe(d).slice(0, 3) + (conAnio ? ` ${d.slice(0, 4)}` : '');
  const cambiaElAnio = desde.slice(0, 4) !== hasta.slice(0, 4);
  return mayuscula(`${corto(desde, cambiaElAnio)} – ${corto(hasta, true)}`);
}

/** «Hoy, miércoles 6», «Mañana, jueves 7» o «Viernes 8 de enero». */
export function diaRelativo(dia: Dia, hoy: Dia): string {
  const nombre = { 0: 'Hoy', 1: 'Mañana', [-1]: 'Ayer' }[diasEntre(hoy, dia)];
  return nombre ? `${nombre}, ${diaYNumero(dia)}` : mayuscula(diaLargo(dia));
}

export const horaDe = (instante: string, zona: string) => horaVisible(minutosDe(instante, zona));

/** Fecha en una línea y, si tiene hora, el horario en otra. */
export function cuando(e: Evento, zona: string): { fecha: string; horario: string } {
  if (!tieneFecha(e)) return { fecha: 'Sin día', horario: '' };
  const { primero, ultimo } = diasQueToca(e, zona);
  const fecha =
    primero === ultimo
      ? mayuscula(diaLargo(primero))
      : mayuscula(`${diaLargo(primero)} a ${diaLargo(ultimo)}`);
  return {
    fecha,
    horario: e.todoElDia ? 'Todo el día' : `${horaDe(e.inicio, zona)} a ${horaDe(e.fin, zona)}`,
  };
}

export const duracionDe = (e: EventoConFecha) =>
  e.todoElDia ? null : minutosEntre(e.inicio, e.fin);

export const NOMBRE_DE_ESTADO: Record<Evento['estado'], string> = {
  por_hacer: 'Por hacer',
  en_progreso: 'En progreso',
  hecha: 'Hecha',
  programada: 'Programada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
};

/** Lo que anuncia el lector de pantalla: tipo, título, fecha, hora y estado (§10). */
export function describir(e: Evento, zona: string, seCruza = false): string {
  const { fecha, horario } = cuando(e, zona);
  return [
    `${NOMBRE_DE_TIPO[e.tipo]}: ${e.titulo}`,
    fecha,
    horario,
    e.proyecto?.nombre,
    e.lugar,
    // «Programada» es lo normal: no hace falta decirlo
    e.estado !== 'programada' && NOMBRE_DE_ESTADO[e.estado].toLowerCase(),
    seCruza && 'se cruza con otro evento',
  ]
    .filter(Boolean)
    .join(', ');
}

/** «jueves 7, 15:00», para los avisos. */
export function lugarDe(e: EventoConFecha, zona: string): string {
  if (e.todoElDia) return diaYNumero(e.inicio);
  return `${diaYNumero(diaDe(e.inicio, zona))}, ${horaDe(e.inicio, zona)}`;
}
