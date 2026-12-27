import { describe, expect, it } from 'vitest';
import { correr, periodoDe, tituloDe, vistaVisible } from './vistas';

describe('vistas', () => {
  it('el mes son seis semanas completas y se recorre mes a mes', () => {
    expect(periodoDe('mes', '2027-01-31')).toEqual({ desde: '2026-12-28', hasta: '2027-02-07' });
    expect(correr('mes', '2027-01-31', 1)).toBe('2027-02-01');
    expect(correr('mes', '2027-01-31', -1)).toBe('2026-12-01');
    expect(tituloDe('mes', '2027-01-01')).toBe('Enero 2027');
  });

  it('varios días van desde la fecha', () => {
    expect(periodoDe('4', '2027-01-30')).toEqual({ desde: '2027-01-30', hasta: '2027-02-02' });
    expect(correr('4', '2027-01-30', -1)).toBe('2027-01-26');
  });

  it('cada pantalla muestra lo que le cabe', () => {
    expect(vistaVisible(null, true, 'mes')).toBe('mes');
    expect(vistaVisible('rara', true, 'semana')).toBe('semana');
    expect(vistaVisible('5', true, 'semana')).toBe('5');
    expect(vistaVisible('5', false, 'semana')).toBe('3');
    expect(vistaVisible('semana', false, 'semana')).toBe('3');
    expect(vistaVisible('mes', false, 'semana')).toBe('mes');
    expect(vistaVisible(null, false, 'mes')).toBe('dia');
  });
});
