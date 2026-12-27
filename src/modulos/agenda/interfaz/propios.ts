import type { Ocurrencia } from '@/modulos/personales';
import type { EventoConFecha } from '../dominio/evento';

/** Una fecha de un evento propio, como la ve el resto del calendario. */
export function eventoDeOcurrencia({ evento: e, dia, inicio, fin }: Ocurrencia): EventoConFecha {
  return {
    id: e.repeticion ? `${e.id}_${dia}` : e.id,
    origen: 'calendario',
    tipo: 'personal',
    titulo: e.titulo,
    todoElDia: e.minutos === null,
    inicio,
    fin,
    zonaHoraria: e.zonaHoraria,
    estado: 'programada',
    ...(e.color && { color: e.color }),
    ...(e.lugar && { lugar: e.lugar }),
    propio: { id: e.id, dia },
  };
}
