import { describe, expect, it } from 'vitest';
import { planDeLugar } from './plan';

const LIMA = 'America/Lima';

describe('planDeLugar', () => {
  it('sin día, todo el día y con hora', () => {
    expect(planDeLugar({ todoElDia: true, inicio: null, fin: null, zonaHoraria: LIMA })).toEqual({
      dia: null,
    });
    expect(
      planDeLugar({
        todoElDia: true,
        inicio: '2027-01-14',
        fin: '2027-01-14',
        zonaHoraria: LIMA,
      }),
    ).toEqual({ dia: '2027-01-14', horaInicio: null });
    expect(
      planDeLugar({
        todoElDia: false,
        inicio: '2027-01-15T01:05:00.000Z',
        fin: '2027-01-15T02:35:00.000Z',
        zonaHoraria: LIMA,
      }),
    ).toEqual({ dia: '2027-01-14', horaInicio: '20:05', duracionMinutos: 90 });
  });

  it('usa la zona de la tarea', () => {
    expect(
      planDeLugar({
        todoElDia: false,
        inicio: '2027-01-14T23:30:00.000Z',
        fin: '2027-01-15T00:30:00.000Z',
        zonaHoraria: 'Europe/Madrid',
      }),
    ).toEqual({ dia: '2027-01-15', horaInicio: '00:30', duracionMinutos: 60 });
  });
});
