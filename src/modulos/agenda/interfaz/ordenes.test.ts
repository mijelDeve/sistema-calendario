import { describe, expect, it } from 'vitest';
import type { Evento } from '../dominio/evento';
import { paraBuscar } from './ordenes';

const en = (id: string, dia: string | null, serie?: string) =>
  ({
    id,
    titulo: id,
    todoElDia: true,
    inicio: dia,
    fin: dia,
    propio: serie ? { id: serie, dia } : undefined,
  }) as Evento;

describe('buscar', () => {
  it('muestra primero lo que viene, luego lo más reciente, y una vez cada serie', () => {
    const eventos = [
      en('ayer', '2027-01-05'),
      en('antes', '2026-12-01'),
      en('clase-5', '2027-01-05', 'clase'),
      en('clase-19', '2027-01-19', 'clase'),
      en('clase-12', '2027-01-12', 'clase'),
      en('luego', '2027-02-01'),
      en('sin día', null),
    ];
    expect(paraBuscar(eventos, '2027-01-06', 'America/Lima').map((e) => e.id)).toEqual([
      'sin día',
      'clase-12',
      'luego',
      'ayer',
      'antes',
    ]);
  });
});
