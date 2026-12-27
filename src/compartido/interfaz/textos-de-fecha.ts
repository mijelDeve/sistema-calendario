import { diaDeLaSemana, type Dia } from '@/compartido/dominio/fechas';

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const numero = (dia: Dia) => Number(dia.slice(8));
export const mesDe = (dia: Dia) => MESES[Number(dia.slice(5, 7)) - 1]!;
export const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

export const diaCorto = (dia: Dia) => DIAS[diaDeLaSemana(dia)]!.slice(0, 3);
/** «miércoles 6» */
export const diaYNumero = (dia: Dia) => `${DIAS[diaDeLaSemana(dia)]} ${numero(dia)}`;
/** «miércoles 6 de enero» */
export const diaLargo = (dia: Dia) => `${diaYNumero(dia)} de ${mesDe(dia)}`;

/** «15:00», también para los campos de hora. */
export const horaDeMinutos = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

let reloj12 = false;
/** El formato de `horaVisible`. Lo fija `usePreferencias`. */
export const usarReloj12 = (si: boolean) => {
  reloj12 = si;
};

/** La hora como la prefiere la persona: «15:00» o «3:00 pm». */
export function horaVisible(minutos: number): string {
  if (!reloj12) return horaDeMinutos(minutos);
  const h = Math.floor(minutos / 60);
  return `${h % 12 || 12}:${String(minutos % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
