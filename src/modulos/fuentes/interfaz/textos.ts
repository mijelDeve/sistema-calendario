import { antiguedad, type EstadoDeFuente } from '../dominio/estado-de-fuente';

export const NOMBRE_DE_FUENTE: Record<EstadoDeFuente['origen'], string> = {
  'mis-tareas': 'Mis Tareas',
  proyectos: 'Proyectos',
};

const FALLO = {
  sin_conexion: 'sin conexión',
  clave_invalida: 'clave rechazada',
  respuesta_invalida: 'respuesta inesperada',
} as const;

/** «Mis Tareas: sin conexión, datos de hace 40 min.» */
export function describirFallo(estado: EstadoDeFuente, ahora: string): string {
  const motivo = estado.fallo ? FALLO[estado.fallo] : 'sin actualizar';
  const datos = estado.actualizadaEn
    ? `datos de ${antiguedad(estado.actualizadaEn, ahora)}`
    : 'todavía sin datos';
  return `${NOMBRE_DE_FUENTE[estado.origen]}: ${motivo}, ${datos}.`;
}
