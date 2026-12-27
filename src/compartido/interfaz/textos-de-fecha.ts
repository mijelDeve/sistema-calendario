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

export const horaDeMinutos = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
