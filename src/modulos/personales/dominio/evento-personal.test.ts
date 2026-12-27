import { describe, expect, it } from 'vitest';
import {
  cambiarDia,
  crearEventoPersonal,
  ocurrenciasEntre,
  quitarFecha,
  separarFecha,
  trasladar,
  ultimoDiaDe,
  type EventoPersonal,
} from './evento-personal';
import type { Repeticion } from './repeticion';

const LIMA = 'America/Lima';
const base: EventoPersonal = {
  id: 'a',
  titulo: 'Reunión',
  dia: '2027-01-06',
  minutos: 900,
  duracion: 60,
  zonaHoraria: LIMA,
  lugar: null,
  notas: null,
  color: null,
  repeticion: null,
  excluidas: [],
};
const cada = (
  frecuencia: Repeticion['frecuencia'],
  extra: Partial<Repeticion> = {},
): Repeticion => ({ frecuencia, cada: 1, diasSemana: [], hasta: null, ...extra });
const crear = (cambios: Partial<EventoPersonal>): EventoPersonal => {
  const r = crearEventoPersonal({ ...base, ...cambios });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
};
/** Días de las fechas que caen en el rango, sin el margen por zona horaria. */
const dias = (e: EventoPersonal, desde: string, hasta: string) =>
  ocurrenciasEntre(e, desde, hasta)
    .map((o) => o.dia)
    .filter((d) => d >= desde && d <= hasta);

describe('repetición', () => {
  it('diaria, cada dos días y lejos de su inicio', () => {
    const e = crear({ repeticion: cada('diaria', { cada: 2 }) });
    expect(dias(e, '2027-01-01', '2027-01-11')).toEqual(['2027-01-06', '2027-01-08', '2027-01-10']);
    expect(dias(e, '2030-01-01', '2030-01-03')).toHaveLength(1);
  });

  it('semanal en varios días y cada dos semanas', () => {
    const e = crear({ repeticion: cada('semanal', { cada: 2, diasSemana: [4, 0, 2] }) });
    expect(dias(e, '2027-01-01', '2027-01-31')).toEqual([
      '2027-01-06',
      '2027-01-08',
      '2027-01-18',
      '2027-01-20',
      '2027-01-22',
    ]);
  });

  it('sin elegir días, la semanal usa el suyo; si el suyo no está, empieza en el siguiente', () => {
    expect(crear({ repeticion: cada('semanal') }).repeticion?.diasSemana).toEqual([2]);
    expect(crear({ repeticion: cada('semanal', { diasSemana: [0] }) }).dia).toBe('2027-01-11');
  });

  it('mensual a fin de mes usa el último día y no se queda corrida', () => {
    const e = crear({ dia: '2027-01-31', repeticion: cada('mensual') });
    expect(dias(e, '2027-01-01', '2027-05-31')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
    ]);
  });

  it('anual del 29 de febrero', () => {
    const e = crear({ dia: '2028-02-29', repeticion: cada('anual') });
    expect(dias(e, '2028-01-01', '2032-12-31')).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });

  it('respeta el fin, inclusivo, y las fechas eliminadas', () => {
    const e = crear({
      repeticion: cada('diaria', { hasta: '2027-01-09' }),
      excluidas: ['2027-01-07'],
    });
    expect(dias(e, '2027-01-01', '2027-02-01')).toEqual(['2027-01-06', '2027-01-08', '2027-01-09']);
    expect(ultimoDiaDe(e)).toBe('2027-01-10');
    expect(ultimoDiaDe(crear({ repeticion: cada('anual') }))).toBeNull();
  });

  it('no se cuelga al final del calendario', () => {
    const e = crear({ repeticion: cada('semanal') });
    expect(ocurrenciasEntre(e, '9999-12-20', '9999-12-30').length).toBeLessThan(4);
  });
});

describe('ocurrencias', () => {
  it('incluye la que empezó antes y sigue dentro del rango', () => {
    const viaje = crear({ dia: '2026-12-30', minutos: null, duracion: 4 });
    expect(ocurrenciasEntre(viaje, '2027-01-02', '2027-01-03')).toMatchObject([
      { inicio: '2026-12-30', fin: '2027-01-02' },
    ]);
    const noche = crear({ dia: '2026-12-31', minutos: 1380, duracion: 120 });
    expect(ocurrenciasEntre(noche, '2027-01-01', '2027-01-01')).toHaveLength(1);
  });

  it('conserva la hora de reloj aunque su zona cambie de horario', () => {
    const e = crear({ zonaHoraria: 'America/New_York', minutos: 540, repeticion: cada('mensual') });
    const horas = ocurrenciasEntre(e, '2027-03-01', '2027-04-30').map((o) => o.inicio);
    expect(horas).toEqual(['2027-03-06T14:00:00.000Z', '2027-04-06T13:00:00.000Z']);
  });
});

describe('validación', () => {
  it('ordena los datos', () => {
    expect(crear({ titulo: ' Cita ', lugar: '  ', notas: ' x ' })).toMatchObject({
      titulo: 'Cita',
      lugar: null,
      notas: 'x',
    });
    // Sin repetición no hay fechas eliminadas
    expect(crear({ excluidas: ['2027-01-07'] }).excluidas).toEqual([]);
  });

  it('dice qué campo está mal', () => {
    const casos: [Partial<EventoPersonal>, string | undefined][] = [
      [{ titulo: ' ' }, 'titulo'],
      [{ dia: '2027-02-30' }, 'dia'],
      [{ duracion: 0 }, 'fin'],
      [{ duracion: -30 }, 'fin'],
      [{ minutos: null, duracion: 400 }, 'fin'],
      [{ color: 'red;}' }, undefined],
      [{ zonaHoraria: 'Lima' }, undefined],
      [{ repeticion: cada('diaria', { cada: 0 }) }, 'cada'],
      [{ repeticion: cada('diaria', { hasta: '2027-01-05' }) }, 'hasta'],
      [{ repeticion: cada('semanal', { diasSemana: [0], hasta: '2027-01-08' }) }, 'hasta'],
    ];
    for (const [cambios, campo] of casos) {
      const r = crearEventoPersonal({ ...base, ...cambios });
      expect(r.ok, JSON.stringify(cambios)).toBe(false);
      if (!r.ok) expect(r.error.campo).toBe(campo);
    }
  });
});

describe('mover y eliminar', () => {
  it('mover una fecha mueve la serie completa, con sus días y sus fechas eliminadas', () => {
    const e = crear({
      repeticion: cada('semanal', { diasSemana: [0, 2] }),
      excluidas: ['2027-01-13'],
    });
    const r = trasladar(
      { evento: e, dia: '2027-01-11' },
      { dia: '2027-01-12', minutos: 600 },
      LIMA,
    );
    expect(r.dia).toBe('2027-01-12');
    expect(r.evento).toMatchObject({ dia: '2027-01-07', minutos: 600, duracion: 60 });
    expect(r.evento.repeticion?.diasSemana).toEqual([1, 3]);
    expect(dias(r.evento, '2027-01-01', '2027-01-21')).toEqual([
      '2027-01-07',
      '2027-01-12',
      '2027-01-19',
      '2027-01-21',
    ]);
  });

  it('corre las eliminadas también cuando los meses no miden lo mismo', () => {
    const e = crear({
      dia: '2027-01-31',
      repeticion: cada('mensual'),
      excluidas: ['2027-02-28'],
    });
    expect(cambiarDia(e, '2027-01-15').excluidas).toEqual(['2027-02-15']);
  });

  it('entre la franja y el horario cambia de forma', () => {
    const aTodoElDia = trasladar(
      { evento: base, dia: base.dia },
      { dia: '2027-01-08', minutos: null },
      LIMA,
    ).evento;
    expect(aTodoElDia).toMatchObject({ dia: '2027-01-08', minutos: null, duracion: 1 });
    expect(
      trasladar(
        { evento: aTodoElDia, dia: aTodoElDia.dia },
        { dia: '2027-01-08', minutos: 0 },
        LIMA,
      ).evento.duracion,
    ).toBe(60);
  });

  it('un evento de otra zona cae donde se soltó', () => {
    const e = crear({ zonaHoraria: 'Asia/Tokyo', minutos: 600 });
    const r = trasladar({ evento: e, dia: e.dia }, { dia: '2027-01-08', minutos: 1200 }, LIMA);
    expect(r.evento).toMatchObject({ dia: '2027-01-09', minutos: 600 });
  });

  it('quita una fecha; si no queda ninguna, no hay evento', () => {
    const e = crear({ repeticion: cada('diaria', { hasta: '2027-01-07' }) });
    const una = quitarFecha(e, '2027-01-06')!;
    expect(dias(una, '2027-01-01', '2027-01-31')).toEqual(['2027-01-07']);
    expect(quitarFecha(una, '2027-01-07')).toBeNull();
    expect(quitarFecha(base, base.dia)).toBeNull();
  });

  it('separa una fecha: la serie la pierde y queda un evento suelto', () => {
    const e = crear({ repeticion: cada('diaria', { hasta: '2027-01-08' }) });
    const [serie, suelto] = separarFecha(e, '2027-01-07', { ...e, id: 'b', dia: '2027-01-20' });
    expect(dias(serie!.evento!, '2027-01-01', '2027-01-31')).toEqual(['2027-01-06', '2027-01-08']);
    expect(suelto).toMatchObject({ id: 'b', evento: { repeticion: null, excluidas: [] } });
    expect(dias(suelto!.evento!, '2027-01-01', '2027-01-31')).toEqual(['2027-01-20']);
  });
});
