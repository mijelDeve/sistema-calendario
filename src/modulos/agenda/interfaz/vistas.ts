import { lunesDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';

export type Vista = 'agenda' | 'dia' | 'tres' | 'semana';

export const VISTAS: Record<Vista, { nombre: string; dias: number }> = {
  dia: { nombre: 'Día', dias: 1 },
  tres: { nombre: '3 días', dias: 3 },
  semana: { nombre: 'Semana', dias: 7 },
  agenda: { nombre: 'Agenda', dias: 7 },
};

export const esVista = (valor: unknown): valor is Vista =>
  typeof valor === 'string' && Object.hasOwn(VISTAS, valor);

/** En el celular no cabe la semana, y en escritorio sobran los 3 días. */
export const vistasPara = (escritorio: boolean): Vista[] =>
  escritorio ? ['dia', 'semana', 'agenda'] : ['dia', 'tres'];

export function vistaVisible(pedida: string | null, escritorio: boolean): Vista {
  if (esVista(pedida) && vistasPara(escritorio).includes(pedida)) return pedida;
  if (escritorio) return 'semana';
  return pedida === 'semana' ? 'tres' : 'dia';
}

export function periodoDe(vista: Vista, fecha: Dia): { desde: Dia; hasta: Dia } {
  const desde = vista === 'semana' ? lunesDe(fecha) : fecha;
  return { desde, hasta: sumarDias(desde, VISTAS[vista].dias - 1) };
}
