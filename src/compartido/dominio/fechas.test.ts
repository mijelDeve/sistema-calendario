import { describe, expect, it } from 'vitest';
import { diaDe, diaDeLaSemana, esDia, instanteDe, lunesDe, minutosDe, sumarDias } from './fechas';

describe('fechas', () => {
  it('suma días al cambiar de mes, de año y en 29 de febrero', () => {
    expect(sumarDias('2027-01-31', 1)).toBe('2027-02-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('la semana empieza el lunes', () => {
    expect(diaDeLaSemana('2027-01-04')).toBe(0);
    expect(lunesDe('2027-01-10')).toBe('2027-01-04');
    expect(lunesDe('2027-01-04')).toBe('2027-01-04');
    expect(lunesDe('2027-01-01')).toBe('2026-12-28');
  });

  it('un instante cae en el día de Lima, no en el de UTC', () => {
    expect(diaDe('2027-01-07T04:30:00Z', 'America/Lima')).toBe('2027-01-06');
    expect(minutosDe('2027-01-07T04:30:00Z', 'America/Lima')).toBe(23 * 60 + 30);
  });

  it('convierte día y hora local en instante, también con horario de verano', () => {
    expect(instanteDe('2027-01-06', 9 * 60, 'America/Lima')).toBe('2027-01-06T14:00:00.000Z');
    expect(instanteDe('2027-01-06', 24 * 60, 'America/Lima')).toBe('2027-01-07T05:00:00.000Z');
    expect(instanteDe('2027-07-01', 9 * 60, 'Europe/Madrid')).toBe('2027-07-01T07:00:00.000Z');
    expect(instanteDe('2027-03-28', 9 * 60, 'Europe/Madrid')).toBe('2027-03-28T07:00:00.000Z');
  });

  it('reconoce días válidos', () => {
    expect(esDia('2028-02-29')).toBe(true);
    for (const malo of ['2027-02-29', '2027-13-01', '27-01-01', 'hoy', null])
      expect(esDia(malo)).toBe(false);
  });
});
