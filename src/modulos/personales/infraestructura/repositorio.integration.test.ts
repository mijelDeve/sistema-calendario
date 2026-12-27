import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { CopiaLocalDrizzle } from '@/modulos/fuentes/infraestructura/copia-local-drizzle';
import { guardarEvento } from '../aplicacion/guardar-evento';
import type { EventoPersonal } from '../dominio/evento-personal';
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
    expect(await guardarEvento(deps, e)).toEqual({ ok: true, valor: e });
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([e]);
    const cambiado = { ...e, titulo: 'Otra', repeticion: null, excluidas: [] };
    await guardarEvento(deps, cambiado);
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([cambiado]);
    await repositorio.eliminar(e.id);
    expect(await repositorio.enRango('2027-01-01', '2027-01-31')).toEqual([]);
  });

  it('lo inválido no se guarda', async () => {
    expect((await guardarEvento(deps, evento({ titulo: ' ' }))).ok).toBe(false);
    expect(await titulos('2027-01-01', '2027-01-31')).toEqual([]);
  });

  it('una serie sin fin aparece años después; una terminada, no', async () => {
    const anual = { frecuencia: 'anual', cada: 1, diasSemana: [], hasta: null } as const;
    await guardarEvento(deps, evento({ titulo: 'Suelto' }));
    await guardarEvento(deps, evento({ titulo: 'Cumpleaños', repeticion: anual }));
    await guardarEvento(
      deps,
      evento({ titulo: 'Terminada', repeticion: { ...anual, hasta: '2028-12-31' } }),
    );
    expect(await titulos('2031-01-01', '2031-01-31')).toEqual(['Cumpleaños']);
    expect(await titulos('2028-01-01', '2028-01-31')).toEqual(['Cumpleaños', 'Terminada']);
  });

  it('una sincronización que vacía el rango no los toca', async () => {
    await guardarEvento(deps, evento());
    const copia = new CopiaLocalDrizzle(baseDeDatos(), 'America/Lima');
    for (const origen of ['mis-tareas', 'proyectos'] as const)
      await copia.reemplazar(origen, { desde: '2027-01-01', hasta: '2027-01-31' }, [], []);
    expect(await titulos('2027-01-01', '2027-01-31')).toEqual(['Reunión']);
  });
});
