import { describe, expect, it } from 'vitest';
import type { Evento } from '../dominio/evento';
import { describir, diaRelativo, tituloDelPeriodo } from './formato';

describe('formato', () => {
  it('título del periodo dentro de un mes, entre meses y entre años', () => {
    expect(tituloDelPeriodo('2027-01-04', '2027-01-10')).toBe('Enero 2027');
    expect(tituloDelPeriodo('2027-01-25', '2027-02-02')).toBe('Ene – feb 2027');
    expect(tituloDelPeriodo('2026-12-28', '2027-01-03')).toBe('Dic 2026 – ene 2027');
  });

  it('día relativo, también al cambiar de año', () => {
    expect(diaRelativo('2027-01-01', '2026-12-31')).toBe('Mañana, viernes 1');
    expect(diaRelativo('2027-01-08', '2027-01-06')).toBe('Viernes 8 de enero');
  });

  it('describe el evento completo en hora de Lima', () => {
    const evento: Evento = {
      id: '1',
      origen: 'mis-tareas',
      tipo: 'tarea',
      titulo: 'Preparar demo',
      todoElDia: false,
      inicio: '2027-01-07T04:00:00Z',
      fin: '2027-01-07T04:30:00Z',
      zonaHoraria: 'America/Lima',
      estado: 'por_hacer',
      modificadoEn: '2027-01-01T00:00:00Z',
    };
    expect(describir(evento, 'America/Lima')).toBe(
      'Tarea: Preparar demo, Miércoles 6 de enero, 23:00 a 23:30, por hacer',
    );
  });
});
