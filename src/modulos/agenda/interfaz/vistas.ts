import { lunesDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { mayuscula, mesDe } from '@/compartido/interfaz/textos-de-fecha';
import { tituloDelPeriodo } from './formato';

export const CANTIDADES = ['2', '3', '4', '5', '6', '7', '8', '9'] as const;
/** Varios días seguidos, desde la fecha. */
export type VariosDias = (typeof CANTIDADES)[number];
export type Vista = 'agenda' | 'dia' | 'semana' | 'mes' | VariosDias;

const NOMBRES = { dia: 'Día', semana: 'Semana', mes: 'Mes', agenda: 'Agenda' } as const;
export const FIJAS = ['dia', 'semana', 'mes', 'agenda'] as const;

export const esVariosDias = (vista: unknown): vista is VariosDias =>
  (CANTIDADES as readonly unknown[]).includes(vista);
export const esVista = (valor: unknown): valor is Vista =>
  (FIJAS as readonly unknown[]).includes(valor) || esVariosDias(valor);

export const nombreDeVista = (vista: Vista) =>
  esVariosDias(vista) ? `${vista} días` : NOMBRES[vista];

/** La agenda del celular tiene su propia pantalla, y ahí no caben más de tres días. */
export function vistaVisible(pedida: string | null, escritorio: boolean, inicial: Vista): Vista {
  if (escritorio) return esVista(pedida) ? pedida : inicial;
  if (!esVista(pedida) || pedida === 'agenda') return 'dia';
  if (pedida === 'semana' || (esVariosDias(pedida) && Number(pedida) > 3)) return '3';
  return pedida;
}

const primeroDelMes = (dia: Dia): Dia => `${dia.slice(0, 7)}-01`;

const diasDe = (vista: Vista) =>
  vista === 'dia' ? 1 : esVariosDias(vista) ? Number(vista) : vista === 'mes' ? 42 : 7;

export function periodoDe(vista: Vista, fecha: Dia): { desde: Dia; hasta: Dia } {
  const desde =
    vista === 'mes' ? lunesDe(primeroDelMes(fecha)) : vista === 'semana' ? lunesDe(fecha) : fecha;
  return { desde, hasta: sumarDias(desde, diasDe(vista) - 1) };
}

/** La fecha del periodo anterior o del siguiente. */
export function correr(vista: Vista, fecha: Dia, sentido: 1 | -1): Dia {
  if (vista !== 'mes') return sumarDias(fecha, sentido * diasDe(vista));
  const primero = primeroDelMes(fecha);
  return primeroDelMes(sumarDias(primero, sentido === 1 ? 31 : -1));
}

export function tituloDe(vista: Vista, fecha: Dia): string {
  if (vista === 'mes') return mayuscula(`${mesDe(fecha)} ${fecha.slice(0, 4)}`);
  const { desde, hasta } = periodoDe(vista, fecha);
  return tituloDelPeriodo(desde, hasta);
}
