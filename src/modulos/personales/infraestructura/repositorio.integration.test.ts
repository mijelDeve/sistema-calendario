import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { CopiaLocalDrizzle } from '@/modulos/fuentes/infraestructura/copia-local-drizzle';
import { guardarEventos } from '../aplicacion/guardar-evento';
import { separarFecha, type EventoPersonal } from '../dominio/evento-personal';
import { RepositorioDePersonalesDrizzle } from './repositorio-drizzle';

const repositorio = new RepositorioDePersonalesDrizzle(baseDeDatos());
const deps = { repositorio, reloj: new RelojFijo() };
const evento = (cambios: Partial<EventoPersonal> = {}): EventoPersonal => ({
  id: randomUUID(),
  titulo: 'Reunión',
  dia: '2027-01-06',
  minutos: 900,
  duracion: 60,
  zonaHoraria: 'America/Lima',
  lugar: 'Oficina',
  notas: null,
  color: '#2F6FB5',
  repeticion: null,
  excluidas: [],
  ...cambios,
});
const guardarEvento = (e: EventoPersonal) => guardarEventos(deps, [{ id: e.id, evento: e }]);
const titulos = async (desde: string, hasta: string) =>
  (await repositorio.enRango(desde, hasta)).map((e) => e.titulo).sort();

beforeEach(async () => {
  await baseDeDatos().execute(sql`truncate eventos_personales, eventos_copiados`);
});
afterAll(cerrarBaseDeDatos);

describe('eventos personales', () => {
  it('guarda todos los campos, y guardar de nuevo reemplaza', async () => {
    const e = evento({
      repeticion: { frecuencia: 'semanal', cada: 2, diasSemana: [0, 2], hasta: '2027-03-01' },
      excluidas: ['2027-01-18'],
    });
    expect(await guardarEvento(e)).toEqual({ ok: true, valor: null });
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([e]);
    const cambiado = { ...e, titulo: 'Otra', repeticion: null, excluidas: [] };
    await guardarEvento(cambiado);
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([cambiado]);
    await guardarEventos(deps, [{ id: e.id, evento: null }]);
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([]);
  });

  it('lo inválido no se guarda', async () => {
    expect((await guardarEvento(evento({ titulo: ' ' }))).ok).toBe(false);
    expect(await titulos('2027-01-01', '2027-01-31')).toEqual([]);
  });

  it('separar una fecha guarda la serie y el suelto juntos, o ninguno', async () => {
    const serie = evento({
      dia: '2027-01-04',
      repeticion: { frecuencia: 'semanal', cada: 1, diasSemana: [0], hasta: null },
    });
    await guardarEvento(serie);
    const suelto = evento({ titulo: 'Movida', dia: '2027-01-12' });
    const malo = separarFecha(serie, '2027-01-11', { ...suelto, titulo: '' });
    expect((await guardarEventos(deps, malo)).ok).toBe(false);
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([serie]);
    await guardarEventos(deps, separarFecha(serie, '2027-01-11', suelto));
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([
      { ...serie, excluidas: ['2027-01-11'] },
      suelto,
    ]);
  });

  it('una serie sin fin aparece años después; una terminada, no', async () => {
    const anual = { frecuencia: 'anual', cada: 1, diasSemana: [], hasta: null } as const;
    await guardarEvento(evento({ titulo: 'Suelto' }));
    await guardarEvento(evento({ titulo: 'Cumpleaños', repeticion: anual }));
    await guardarEvento(
      evento({ titulo: 'Terminada', repeticion: { ...anual, hasta: '2028-12-31' } }),
    );
    expect(await titulos('2031-01-01', '2031-01-31')).toEqual(['Cumpleaños']);
    expect(await titulos('2028-01-01', '2028-01-31')).toEqual(['Cumpleaños', 'Terminada']);
  });

  it('una sincronización que vacía el rango no los toca', async () => {
    await guardarEvento(evento());
    const copia = new CopiaLocalDrizzle(baseDeDatos(), 'America/Lima');
    for (const origen of ['mis-tareas', 'proyectos'] as const)
      await copia.reemplazar(origen, { desde: '2027-01-01', hasta: '2027-01-31' }, [], []);
    expect(await titulos('2027-01-01', '2027-01-31')).toEqual(['Reunión']);
  });
});
