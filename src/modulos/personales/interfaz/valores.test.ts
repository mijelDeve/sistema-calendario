import { describe, expect, it } from 'vitest';
import type { EventoPersonal } from '../dominio/evento-personal';
import { describirRepeticion } from './textos';
import {
  alCambiarInicio,
  alCambiarTodoElDia,
  editar,
  eventoDe,
  nuevo,
  preguntaPorLaSerie,
  reubicar,
  sueltoDe,
  tieneCambios,
} from './valores';

const LIMA = 'America/Lima';
const vacio = () => nuevo({ dia: '2027-01-06', minutos: 900, duracion: 60 }, LIMA);
const serie: EventoPersonal = {
  id: 'a',
  titulo: 'Clase',
  dia: '2027-01-04',
  minutos: 600,
  duracion: 90,
  zonaHoraria: LIMA,
  lugar: null,
  notas: null,
  color: null,
  repeticion: { frecuencia: 'semanal', cada: 1, diasSemana: [0, 2], hasta: null },
  excluidas: ['2027-01-13'],
};

describe('formulario de evento', () => {
  it('cambiar el inicio conserva la duración, también al pasar la medianoche', () => {
    const v = alCambiarInicio(vacio().valores, { hora: '23:30' });
    expect(v).toMatchObject({ horaFin: '00:30', diaFin: '2027-01-07' });
    expect(alCambiarInicio(v, { dia: '2027-01-31' }).diaFin).toBe('2027-02-01');
  });

  it('al borrar la hora o la fecha espera a que se complete', () => {
    const v = alCambiarInicio(vacio().valores, { hora: '' });
    expect(v.horaFin).toBe('16:00');
    expect(eventoDe({ ...vacio(), valores: v }).minutos).toBeNaN();
  });

  it('entre todo el día y horario deja un fin válido', () => {
    const v = alCambiarTodoElDia(vacio().valores, true);
    expect(eventoDe({ ...vacio(), valores: v })).toMatchObject({ minutos: null, duracion: 1 });
    expect(eventoDe({ ...vacio(), valores: alCambiarTodoElDia(v, false) }).duracion).toBe(60);
  });

  it('abrir y guardar sin tocar nada no cambia la serie', () => {
    const b = editar({ evento: serie, dia: '2027-02-01' });
    expect(b.valores.dia).toBe('2027-02-01');
    expect(eventoDe(b)).toEqual({ ...serie, lugar: '', notas: '' });
    expect(tieneCambios(b)).toBe(false);
  });

  it('cambiar el día de una fecha corre la serie, sus días y lo eliminado', () => {
    const b = editar({ evento: serie, dia: '2027-02-01' });
    const e = eventoDe({ ...b, valores: alCambiarInicio(b.valores, { dia: '2027-02-02' }) });
    expect(e).toMatchObject({ dia: '2027-01-05', excluidas: ['2027-01-14'] });
    expect(e.repeticion?.diasSemana).toEqual([1, 3]);
  });

  it('dejar de repetir conserva la fecha que se estaba viendo', () => {
    const b = editar({ evento: serie, dia: '2027-02-01' });
    const e = eventoDe({ ...b, valores: { ...b.valores, repite: 'no' } });
    expect(e).toMatchObject({ dia: '2027-02-01', repeticion: null, excluidas: [] });
  });

  it('moverlo mientras se escribe no pierde el título', () => {
    const b = { ...vacio(), valores: { ...vacio().valores, titulo: 'Cita' } };
    const r = reubicar(b, { dia: '2027-01-08', minutos: null, duracion: 2 });
    expect(r.valores).toMatchObject({ titulo: 'Cita', todoElDia: true, diaFin: '2027-01-09' });
    expect(tieneCambios(r)).toBe(true);
    expect(tieneCambios(vacio())).toBe(false);
  });

  it('describe la repetición', () => {
    const r = serie.repeticion!;
    const casos: [typeof r, string, string][] = [
      [r, '2027-01-04', 'Cada semana, los lunes y miércoles'],
      [{ ...r, cada: 2, diasSemana: [5] }, '2027-01-09', 'Cada 2 semanas, los sábados'],
      [{ ...r, diasSemana: [0, 1, 2, 3, 4] }, '2027-01-04', 'De lunes a viernes'],
      [
        { frecuencia: 'mensual', cada: 1, diasSemana: [], hasta: '2027-06-30' },
        '2027-01-31',
        'Cada mes, el día 31 o el último del mes, hasta el 30 de junio de 2027',
      ],
    ];
    for (const [regla, dia, texto] of casos) expect(describirRepeticion(regla, dia)).toBe(texto);
  });

  it('pregunta si cambia una fecha o todas, salvo que se toque la repetición', () => {
    const b = editar({ evento: serie, dia: '2027-02-01' });
    const con = (v: Partial<typeof b.valores>) =>
      preguntaPorLaSerie({ ...b, valores: { ...b.valores, ...v } });
    expect(con({ titulo: 'Otra' })).toBe(true);
    expect(
      preguntaPorLaSerie({ ...b, valores: alCambiarInicio(b.valores, { dia: '2027-02-02' }) }),
    ).toBe(true);
    expect(con({ cada: '2' })).toBe(false);
    expect(preguntaPorLaSerie(vacio())).toBe(false);
  });

  it('una fecha suelta es un evento nuevo, sin repetición, en su día', () => {
    const b = editar({ evento: serie, dia: '2027-02-01' });
    const suelto = sueltoDe(b);
    expect(suelto).toMatchObject({ dia: '2027-02-01', minutos: 600, repeticion: null });
    expect(suelto.id).not.toBe(serie.id);
  });
});
