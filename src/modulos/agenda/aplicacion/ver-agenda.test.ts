import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import type { Evento } from '../dominio/evento';
import { mesesDe, verAgenda } from './ver-agenda';

const base: Evento = {
  id: '1',
  origen: 'proyectos',
  tipo: 'hito',
  titulo: 'x',
  todoElDia: true,
  inicio: '2026-12-23',
  fin: '2026-12-23',
  zonaHoraria: 'America/Lima',
  estado: 'programada',
  modificadoEn: '2026-12-01T00:00:00Z',
};

describe('ver agenda', () => {
  it('recorta el rango, oculta lo cancelado e incluye lo que solo lo toca', async () => {
    const lector = {
      enRango: async () => [
        base,
        { ...base, id: 'toca', inicio: '2026-11-01', fin: '2026-11-22' },
        { ...base, id: 'antes', inicio: '2026-11-01', fin: '2026-11-21' },
        { ...base, id: 'cancelado', estado: 'cancelada' as const },
      ],
      sinDia: async () => [{ ...base, id: 'sin', tipo: 'tarea' as const, inicio: null, fin: null }],
    };
    const agenda = await verAgenda({ lector, reloj: new RelojFijo() });
    expect(agenda).toMatchObject({ desde: '2026-11-22', hasta: '2027-03-25' });
    expect(agenda.eventos.map((e) => e.id)).toEqual(['1', 'toca', 'sin']);
  });

  it('se extiende por meses completos hasta lo que se está viendo', async () => {
    const lector = { enRango: async () => [], sinDia: async () => [] };
    const ver = (dia: string) =>
      verAgenda({ lector, reloj: new RelojFijo() }, { desde: dia, hasta: dia });
    expect(await ver('2027-01-10')).toMatchObject({ desde: '2026-11-22', hasta: '2027-03-25' });
    expect(await ver('2028-02-10')).toMatchObject({ desde: '2026-11-22', hasta: '2028-02-29' });
    expect(await ver('2026-03-31')).toMatchObject({ desde: '2026-03-01', hasta: '2027-03-25' });
    expect(mesesDe({ desde: '2026-12-28', hasta: '2027-01-03' })).toEqual({
      desde: '2026-12-01',
      hasta: '2027-01-31',
    });
  });
});
