import { describe, expect, it } from 'vitest';
import { interpretar } from './interpretar-texto';

/** Miércoles 6 de enero de 2027, 11:20. */
const leer = (texto: string, hoy = '2027-01-06') => interpretar(texto, hoy, 11 * 60 + 20);
const corto = (texto: string, hoy?: string) => {
  const { titulo, dia, minutos, duracion } = leer(texto, hoy);
  return [titulo, dia, minutos === null ? null : minutos / 60, duracion];
};

describe('interpretar un texto', () => {
  it('fechas en español', () => {
    const casos: [string, string][] = [
      ['hoy', '2027-01-06'],
      ['Mañana', '2027-01-07'],
      ['pasado mañana', '2027-01-08'],
      ['ayer', '2027-01-05'],
      ['viernes', '2027-01-08'],
      ['el lunes', '2027-01-11'],
      ['próximo miércoles', '2027-01-13'],
      ['miércoles que viene', '2027-01-13'],
      ['15 enero', '2027-01-15'],
      ['15 de enero de 2028', '2028-01-15'],
      ['viernes 15 de enero', '2027-01-15'],
      ['1 set', '2027-09-01'],
      ['15/1', '2027-01-15'],
      ['20/3/28', '2028-03-20'],
      ['2027-02-03', '2027-02-03'],
      ['en 3 días', '2027-01-09'],
      ['dentro de 2 semanas', '2027-01-20'],
      ['próxima semana', '2027-01-11'],
      ['el 20', '2027-01-20'],
      ['el 5', '2027-02-05'],
      ['29 feb', '2028-02-29'],
    ];
    for (const [texto, dia] of casos)
      expect([texto, leer(texto).dia, leer(texto).titulo]).toEqual([texto, dia, '']);
  });

  it('cambio de año: toma la próxima y lo dice', () => {
    expect(leer('2 enero')).toMatchObject({
      dia: '2028-01-02',
      pasada: '2027-01-02',
      dudas: ['En 2027 ya pasó: se toma 2028.'],
    });
    expect(leer('viernes', '2026-12-30').dia).toBe('2027-01-01');
    expect(leer('5 enero', '2026-12-30')).toMatchObject({ dia: '2027-01-05' });
  });

  it('título, fecha y hora en cualquier orden', () => {
    expect(corto('Dentista viernes 3pm')).toEqual(['Dentista', '2027-01-08', 15, null]);
    expect(corto('mañana a las 15:30 Reunión con Ana')).toEqual([
      'Reunión con Ana',
      '2027-01-07',
      15.5,
      null,
    ]);
    expect(corto('Clase de inglés el lunes de 7 a 9 pm')).toEqual([
      'Clase de inglés',
      '2027-01-11',
      19,
      120,
    ]);
    expect(corto('Almuerzo 15 enero 1:30 p. m. por 2 horas')).toEqual([
      'Almuerzo',
      '2027-01-15',
      13.5,
      120,
    ]);
    expect(corto('Pagar 2 cuotas 20/1 9am')).toEqual(['Pagar 2 cuotas', '2027-01-20', 9, null]);
    expect(corto('Gimnasio mañana 7 de la mañana 1 hora y media')).toEqual([
      'Gimnasio',
      '2027-01-07',
      7,
      90,
    ]);
    expect(corto('Taller sábado 11 a 1pm')).toEqual(['Taller', '2027-01-09', 11, 120]);
    expect(corto('Guardia viernes 10pm a 2am')).toEqual(['Guardia', '2027-01-08', 22, 240]);
    expect(corto('Visita jueves 09:00-10:30')).toEqual(['Visita', '2027-01-07', 9, 90]);
    expect(corto('Almuerzo mañana al mediodía')).toEqual(['Almuerzo', '2027-01-07', 12, null]);
    expect(leer('Feriado lunes todo el día')).toMatchObject({
      titulo: 'Feriado',
      dia: '2027-01-11',
      todoElDia: true,
    });
  });

  it('lo claro no genera dudas', () => {
    for (const t of ['Dentista viernes 3pm', 'x mañana 15:00', 'x lunes 08:30', '15 enero'])
      expect([t, leer(t).dudas]).toEqual([t, []]);
  });

  it('lo ambiguo se dice', () => {
    const casos: [string, Partial<ReturnType<typeof leer>>, RegExp][] = [
      ['x mañana a las 3', { minutos: 900 }, /Se toma 15:00.*«3am»/],
      ['x mañana a las 8', { minutos: 480 }, /Se toma 08:00.*«8pm»/],
      ['x miércoles 3pm', { dia: '2027-01-06' }, /Hoy es miércoles: se toma hoy/],
      ['viernes 16 de enero', { dia: '2027-01-16' }, /es sábado, no viernes/],
      ['viernes 9', { dia: '2027-01-09' }, /es sábado, no viernes/],
      ['x 3/4', { dia: '2027-04-03' }, /día\/mes: 3 de abril/],
      ['x 31 febrero', { dia: null }, /31 de febrero no existe/],
      ['x 3pm', { dia: '2027-01-06' }, /Sin fecha: se toma hoy/],
      ['x 9am', { dia: '2027-01-07' }, /Sin fecha: se toma mañana/],
      ['x viernes o lunes', { dia: '2027-01-08' }, /más de una fecha/],
    ];
    for (const [texto, esperado, duda] of casos) {
      const r = leer(texto);
      expect({ texto, ...r }).toMatchObject({ texto, ...esperado });
      expect(r.dudas.join(' ')).toMatch(duda);
    }
  });

  it('no confunde lo que no es fecha', () => {
    for (const t of ['Comprar 2 entradas', 'Revisar versión 3', 'Martina', 'Informe 2027', 'Abril'])
      expect(corto(t)).toEqual([t, null, null, null]);
  });
});
