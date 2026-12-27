import { describe, expect, it } from 'vitest';
import { enlaceSeguro, leerEvento } from './contrato';

const reunion = {
  id: 'reunion-1',
  origen: 'proyectos',
  tipo: 'reunion',
  titulo: 'Revisión',
  todoElDia: false,
  inicio: '2027-01-14T10:00:00-05:00',
  fin: '2027-01-14T16:00:00Z',
  zonaHoraria: 'America/Lima',
  estado: 'programada',
  modificadoEn: '2027-01-10T20:12:00Z',
};
const hito = { ...reunion, tipo: 'hito', todoElDia: true, inicio: '2028-02-29', fin: '2028-02-29' };

describe('contrato de eventos', () => {
  it('guarda los instantes en UTC y no toca los días', () => {
    expect(leerEvento(reunion, 'proyectos', true)).toMatchObject({
      inicio: '2027-01-14T15:00:00.000Z',
      fin: '2027-01-14T16:00:00.000Z',
    });
    expect(leerEvento(hito, 'proyectos', true)).toMatchObject({ inicio: '2028-02-29' });
  });

  it('rechaza lo que no cumple el contrato', () => {
    const malos = [
      null,
      { ...hito, inicio: '2027-02-29', fin: '2027-02-29' },
      { ...hito, fin: '2028-02-28' },
      { ...hito, todoElDia: false },
      { ...reunion, inicio: null, fin: null },
      { ...reunion, titulo: '  ' },
      { ...reunion, zonaHoraria: 'Lima' },
      { ...reunion, proyecto: { id: 'p', nombre: 'P', color: 'red;}' } },
    ];
    for (const malo of malos) expect(leerEvento(malo, 'proyectos', true)).toBeNull();
  });

  it('cada tipo llega de un solo sistema: así no hay duplicados', () => {
    expect(leerEvento({ ...hito, tipo: 'tarea' }, 'proyectos', true)).toBeNull();
    expect(leerEvento({ ...hito, origen: 'mis-tareas' }, 'mis-tareas', true)).toBeNull();
    expect(leerEvento(hito, 'mis-tareas', true)).toBeNull();
  });

  it('solo enlaza a la dirección configurada', () => {
    const publica = 'http://100.64.0.1:3300';
    expect(enlaceSeguro('/?tarea=1', publica)).toBe('http://100.64.0.1:3300/?tarea=1');
    expect(enlaceSeguro('http://100.64.0.1:3300/x', publica)).toBe('http://100.64.0.1:3300/x');
    for (const malo of ['javascript:alert(1)', 'https://otro.com/', '//otro.com/x', undefined])
      expect(enlaceSeguro(malo, publica)).toBeUndefined();
  });
});
