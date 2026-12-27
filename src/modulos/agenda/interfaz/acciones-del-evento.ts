import { diaDe, lunesDe, minutosDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { estaHecha, sePuedeCambiar, tieneFecha, type Evento } from '../dominio/evento';
import { sePuedeQuitarDia, type Lugar } from '../dominio/mover-evento';
import { NOMBRE_DE_ORIGEN } from './formato';
import type { AccionDeEvento } from './menu-del-evento';

/** Lo mismo que ofrece el panel, para el clic derecho (§9). */
export function accionesDe(
  evento: Evento,
  a: {
    hoy: Dia;
    zona: string;
    editable: boolean;
    abrir: () => void;
    editar: () => void;
    eliminar: () => void;
    alternarHecha: () => void;
    mover: (lugar: Lugar) => void;
    quitarDia: () => void;
  },
): AccionDeEvento[] {
  const { enlace } = evento;
  const conHora = tieneFecha(evento) && !evento.todoElDia ? evento : null;
  const minutos = conHora ? minutosDe(conHora.inicio, a.zona) : null;
  const dia = conHora ? diaDe(conHora.inicio, a.zona) : evento.inicio;
  const pasarA = (nombre: string, destino: Dia): AccionDeEvento => ({
    nombre,
    desactivada: destino === dia,
    hacer: () => a.mover({ dia: destino, minutos }),
  });
  const si = (condicion: boolean, ...acciones: AccionDeEvento[]) => (condicion ? acciones : []);
  const propio = evento.propio !== undefined;
  const cambiable = sePuedeCambiar(evento, a.editable);
  return [
    { nombre: 'Abrir', hacer: a.abrir },
    ...si(propio, { nombre: 'Editar', hacer: a.editar }),
    ...si(a.editable && evento.tipo === 'tarea', {
      nombre: estaHecha(evento) ? 'Marcar como pendiente' : 'Marcar como hecha',
      hacer: a.alternarHecha,
    }),
    ...si(
      cambiable,
      pasarA('Pasar a hoy', a.hoy),
      pasarA('Pasar a mañana', sumarDias(a.hoy, 1)),
      pasarA('Pasar a la próxima semana', sumarDias(lunesDe(a.hoy), 7)),
    ),
    ...si(cambiable && sePuedeQuitarDia(evento), { nombre: 'Quitar día', hacer: a.quitarDia }),
    ...si(enlace !== undefined, {
      nombre: `Abrir en ${NOMBRE_DE_ORIGEN[evento.origen]}`,
      hacer: () => window.open(enlace, '_blank', 'noreferrer'),
    }),
    ...si(propio, { nombre: 'Eliminar', peligro: true, hacer: a.eliminar }),
  ];
}
