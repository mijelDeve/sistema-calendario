import type { Dia } from '@/compartido/dominio/fechas';
import { DIAS, mesDe } from '@/compartido/interfaz/textos-de-fecha';
import type { Frecuencia, Repeticion } from '../dominio/repeticion';

export const UNIDAD: Record<Frecuencia, [una: string, varias: string]> = {
  diaria: ['día', 'días'],
  semanal: ['semana', 'semanas'],
  mensual: ['mes', 'meses'],
  anual: ['año', 'años'],
};

const lista = new Intl.ListFormat('es', { type: 'conjunction' });
const diaDelMes = (dia: Dia) => Number(dia.slice(8));

/** «Cada 2 semanas, los lunes y miércoles, hasta el 30 de junio de 2027». */
export function describirRepeticion(r: Repeticion, dia: Dia): string {
  const [una, varias] = UNIDAD[r.frecuencia];
  const cada = r.cada === 1 ? `Cada ${una}` : `Cada ${r.cada} ${varias}`;
  const laborables = r.cada === 1 && r.diasSemana.join() === '0,1,2,3,4';
  const partes = [laborables ? 'De lunes a viernes' : cada];
  if (r.frecuencia === 'semanal' && !laborables && r.diasSemana.length < 7)
    partes.push(`los ${lista.format(r.diasSemana.map((d) => (d < 5 ? DIAS[d]! : `${DIAS[d]}s`)))}`);
  if (r.frecuencia === 'mensual')
    partes.push(`el día ${diaDelMes(dia)}${diaDelMes(dia) > 28 ? ' o el último del mes' : ''}`);
  if (r.frecuencia === 'anual') partes.push(`el ${diaDelMes(dia)} de ${mesDe(dia)}`);
  if (r.hasta)
    partes.push(`hasta el ${diaDelMes(r.hasta)} de ${mesDe(r.hasta)} de ${r.hasta.slice(0, 4)}`);
  return partes.join(', ');
}
