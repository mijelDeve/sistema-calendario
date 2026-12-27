/** Los sistemas de los que el calendario guarda una copia. */
export const ORIGENES = ['mis-tareas', 'proyectos'] as const;
export type OrigenExterno = (typeof ORIGENES)[number];

export type FalloDeFuente = 'sin_conexion' | 'clave_invalida' | 'respuesta_invalida';

/** Lo que se sabe de la conexión con un sistema. */
export interface EstadoDeFuente {
  readonly origen: OrigenExterno;
  /** Tiene dirección y clave configuradas. */
  readonly conectada: boolean;
  /** Cuándo se copió completa por última vez. */
  readonly actualizadaEn: string | null;
  /** Por qué falló el último intento, o `null` si salió bien. */
  readonly fallo: FalloDeFuente | null;
  /** Eventos con datos inválidos en la última copia. */
  readonly omitidos: number;
}

const MINUTO = 60_000;
/** Sin fallos, la copia se renueva cada 5 minutos: con más de 15 algo no va bien. */
const VIEJA = 15 * MINUTO;

/** ¿Lo que se ve de esta fuente puede no ser lo actual? */
export function estaDesactualizada(estado: EstadoDeFuente, ahora: string): boolean {
  if (!estado.conectada) return false;
  if (estado.fallo !== null || estado.actualizadaEn === null) return true;
  return Date.parse(ahora) - Date.parse(estado.actualizadaEn) > VIEJA;
}

/** «hace 40 min», «hace 3 h», «hace 2 días». */
export function antiguedad(instante: string, ahora: string): string {
  const minutos = Math.max(0, Math.floor((Date.parse(ahora) - Date.parse(instante)) / MINUTO));
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  if (minutos < 48 * 60) return `hace ${Math.floor(minutos / 60)} h`;
  return `hace ${Math.floor(minutos / (24 * 60))} días`;
}
