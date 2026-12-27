import { describe, expect, it } from 'vitest';
import { antiguedad, estaDesactualizada, type EstadoDeFuente } from './estado-de-fuente';

const ahora = '2027-01-06T16:00:00.000Z';
const hace = (minutos: number) => new Date(Date.parse(ahora) - minutos * 60_000).toISOString();
const bien: EstadoDeFuente = {
  origen: 'proyectos',
  conectada: true,
  actualizadaEn: hace(4),
  fallo: null,
  omitidos: 0,
};

describe('estado de una fuente', () => {
  it('avisa si falló, si nunca llegó o si la copia es vieja', () => {
    expect(estaDesactualizada(bien, ahora)).toBe(false);
    expect(estaDesactualizada({ ...bien, fallo: 'sin_conexion' }, ahora)).toBe(true);
    expect(estaDesactualizada({ ...bien, actualizadaEn: null }, ahora)).toBe(true);
    expect(estaDesactualizada({ ...bien, actualizadaEn: hace(16) }, ahora)).toBe(true);
    // Una fuente sin configurar no es una falla
    expect(estaDesactualizada({ ...bien, conectada: false, actualizadaEn: null }, ahora)).toBe(
      false,
    );
  });

  it('antigüedad legible', () => {
    expect([0, 40, 125, 60 * 72].map((m) => antiguedad(hace(m), ahora))).toEqual([
      'hace un momento',
      'hace 40 min',
      'hace 2 h',
      'hace 3 días',
    ]);
  });
});
