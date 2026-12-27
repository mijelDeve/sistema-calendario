import { describe, expect, it } from 'vitest';
import { agruparPorDia } from './agrupar-por-dia';
import { detectarCruces } from './detectar-cruces';
import { finExclusivo, type EventoConFecha } from './evento';
import { completarTarea, moverEvento } from './mover-evento';
import { tareasAtrasadas } from './tareas-atrasadas';

const LIMA = 'America/Lima';
const evento = (cambios: Partial<EventoConFecha>): EventoConFecha => ({
  id: cambios.titulo ?? 'e',
  origen: 'proyectos',
  tipo: 'reunion',
  titulo: 'e',
  todoElDia: false,
  inicio: '2027-01-06T14:00:00Z',
  fin: '2027-01-06T15:00:00Z',
  zonaHoraria: LIMA,
  estado: 'programada',
  modificadoEn: '2027-01-01T00:00:00Z',
  ...cambios,
});
const dia = (titulo: string, inicio: string, fin = inicio, resto: Partial<EventoConFecha> = {}) =>
  evento({ titulo, todoElDia: true, inicio, fin, tipo: 'tarea', estado: 'por_hacer', ...resto });
const titulos = (eventos: readonly EventoConFecha[]) => eventos.map((e) => e.titulo);

describe('agrupar por día', () => {
  it('un evento de todo el día no se corre de día', () => {
    const grupos = agruparPorDia([dia('a', '2027-01-06')], '2027-01-05', 3, LIMA);
    expect(grupos.map((g) => g.eventos.length)).toEqual([0, 1, 0]);
  });

  it('uno de varios días aparece en cada uno, también al cambiar de año', () => {
    const grupos = agruparPorDia([dia('viaje', '2026-12-31', '2027-01-02')], '2026-12-30', 5, LIMA);
    expect(grupos.map((g) => g.eventos.length)).toEqual([0, 1, 1, 1, 0]);
  });

  it('una reunión que pasa la medianoche aparece en ambos días; si termina a medianoche, no', () => {
    const cruza = evento({ inicio: '2027-01-07T04:00:00Z', fin: '2027-01-07T06:00:00Z' });
    const justo = evento({ inicio: '2027-01-07T04:00:00Z', fin: '2027-01-07T05:00:00Z' });
    const cantidades = (e: EventoConFecha) =>
      agruparPorDia([e], '2027-01-06', 2, LIMA).map((g) => g.eventos.length);
    expect(cantidades(cruza)).toEqual([1, 1]);
    expect(cantidades(justo)).toEqual([1, 0]);
  });

  it('ordena: todo el día, luego hora y título', () => {
    const [grupo] = agruparPorDia(
      [
        evento({ titulo: 'tarde', inicio: '2027-01-06T20:00:00Z', fin: '2027-01-06T21:00:00Z' }),
        evento({ titulo: 'b' }),
        evento({ titulo: 'a' }),
        dia('z', '2027-01-06'),
      ],
      '2027-01-06',
      1,
      LIMA,
    );
    expect(titulos(grupo!.eventos)).toEqual(['z', 'a', 'b', 'tarde']);
  });

  it('el fin exclusivo solo cambia en los de todo el día', () => {
    expect(finExclusivo(dia('a', '2027-01-31'))).toBe('2027-02-01');
    expect(finExclusivo(evento({}))).toBe('2027-01-06T15:00:00Z');
  });
});

describe('cruces', () => {
  const a = evento({ titulo: 'a' });
  it('dos reuniones superpuestas se cruzan entre sí', () => {
    const b = evento({ titulo: 'b', inicio: '2027-01-06T14:30:00Z', fin: '2027-01-06T16:00:00Z' });
    const cruces = detectarCruces([b, a]);
    expect(titulos(cruces.get('proyectos:a')!)).toEqual(['b']);
    expect(titulos(cruces.get('proyectos:b')!)).toEqual(['a']);
  });

  it('las consecutivas no se cruzan', () => {
    const b = evento({ titulo: 'b', inicio: a.fin, fin: '2027-01-06T16:00:00Z' });
    expect(detectarCruces([a, b]).size).toBe(0);
  });

  it('una larga se cruza con todas las que contiene', () => {
    const larga = evento({ titulo: 'larga', fin: '2027-01-06T20:00:00Z' });
    const b = evento({ titulo: 'b', inicio: '2027-01-06T17:00:00Z', fin: '2027-01-06T18:00:00Z' });
    expect(titulos(detectarCruces([a, larga, b]).get('proyectos:larga')!)).toEqual(['a', 'b']);
  });

  it('cuentan los personales; no las tareas, lo cancelado ni lo de todo el día', () => {
    expect(detectarCruces([a, evento({ titulo: 'p', tipo: 'personal' })]).size).toBe(2);
    for (const otro of [
      evento({ titulo: 't', tipo: 'tarea' }),
      evento({ titulo: 'c', estado: 'cancelada' }),
      dia('d', '2027-01-06', '2027-01-06', { tipo: 'personal' }),
    ])
      expect(detectarCruces([a, otro]).size, otro.titulo).toBe(0);
  });
});

describe('atrasadas', () => {
  it('solo tareas sin terminar de días anteriores, de la más antigua a la más nueva', () => {
    const lista = tareasAtrasadas(
      [
        dia('ayer', '2027-01-05'),
        dia('vieja', '2026-12-20'),
        dia('hoy', '2027-01-06'),
        dia('hecha', '2027-01-04', '2027-01-04', { estado: 'hecha' }),
        dia('hito', '2027-01-04', '2027-01-04', { tipo: 'hito' }),
      ],
      '2027-01-06',
      LIMA,
    );
    expect(titulos(lista)).toEqual(['vieja', 'ayer']);
  });

  it('una tarea de hoy a las 23:30 en Lima todavía no está atrasada', () => {
    const t = evento({
      tipo: 'tarea',
      estado: 'por_hacer',
      inicio: '2027-01-07T04:30:00Z',
      fin: '2027-01-07T05:00:00Z',
    });
    expect(tareasAtrasadas([t], '2027-01-06', LIMA)).toEqual([]);
  });
});

describe('mover', () => {
  const tarea = dia('t', '2027-01-06');
  it('de todo el día a una hora dura 60 minutos', () => {
    expect(moverEvento(tarea, { dia: '2027-01-07', minutos: 15 * 60 }, LIMA)).toMatchObject({
      todoElDia: false,
      inicio: '2027-01-07T20:00:00.000Z',
      fin: '2027-01-07T21:00:00.000Z',
    });
  });

  it('conserva la duración, y respeta el mínimo de 15 minutos', () => {
    const larga = moverEvento(tarea, { dia: '2027-01-07', minutos: 600, duracion: 90 }, LIMA)!;
    expect(moverEvento(larga, { dia: '2027-01-08', minutos: 0 }, LIMA)).toMatchObject({
      inicio: '2027-01-08T05:00:00.000Z',
      fin: '2027-01-08T06:30:00.000Z',
    });
    expect(moverEvento(larga, { dia: '2027-01-08', minutos: 0, duracion: 5 }, LIMA)?.fin).toBe(
      '2027-01-08T05:15:00.000Z',
    );
  });

  it('un viaje de varios días conserva sus días', () => {
    const viaje = dia('v', '2027-01-30', '2027-02-01', { tipo: 'personal' });
    expect(moverEvento(viaje, { dia: '2027-02-27', minutos: null }, LIMA)).toMatchObject({
      inicio: '2027-02-27',
      fin: '2027-03-01',
    });
  });

  it('planifica una tarea sin día', () => {
    const sinDia = { ...tarea, inicio: null, fin: null };
    expect(moverEvento(sinDia, { dia: '2027-01-07', minutos: null }, LIMA)).toMatchObject({
      inicio: '2027-01-07',
      fin: '2027-01-07',
    });
  });

  it('no mueve reuniones, hitos, entregas ni cobros', () => {
    for (const tipo of ['reunion', 'hito', 'entrega', 'cobro'] as const)
      expect(moverEvento(evento({ tipo }), { dia: '2027-01-07', minutos: 0 }, LIMA)).toBeNull();
  });

  it('completa tareas y las reabre; lo demás no cambia', () => {
    expect(completarTarea(tarea, true).estado).toBe('hecha');
    expect(completarTarea(completarTarea(tarea, true), false).estado).toBe('por_hacer');
    expect(completarTarea(evento({}), true).estado).toBe('programada');
  });
});
