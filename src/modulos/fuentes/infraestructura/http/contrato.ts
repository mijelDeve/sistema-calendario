import { z } from 'zod';
import { esDia } from '@/compartido/dominio/fechas';
import type { EventoDeFuente } from '../../aplicacion/puertos/fuente-de-eventos';
import type { OrigenExterno } from '../../dominio/estado-de-fuente';

/** Los eventos se validan uno por uno: uno malo no invalida la página. */
export const pagina = z.object({
  eventos: z.array(z.unknown()),
  siguienteCursor: z.string().min(1).nullable(),
});

const dia = z.string().refine((v) => esDia(v), 'No es un día AAAA-MM-DD.');
/** Se guarda siempre como `…T…Z` con milisegundos, para poder comparar textos. */
const instante = z.iso.datetime({ offset: true }).transform((v) => new Date(v).toISOString());
const zona = z.string().refine((v) => {
  try {
    new Intl.DateTimeFormat('es', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}, 'No es una zona horaria IANA.');

const comun = {
  id: z.string().min(1).max(200),
  titulo: z.string().trim().min(1).max(500),
  zonaHoraria: zona,
  estado: z.enum(['por_hacer', 'en_progreso', 'hecha', 'programada', 'realizada', 'cancelada']),
  proyecto: z
    .object({
      id: z.string().min(1).max(300),
      nombre: z.string().min(1).max(300),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
    })
    .optional(),
  enlace: z.string().max(3000).optional(),
  fechaLimite: dia.optional(),
  modificadoEn: instante,
};

const enOrden = (e: { inicio: string; fin: string }) => e.inicio <= e.fin;

/**
 * Qué se acepta de cada sistema. Que un tipo llegue de un solo origen es lo que evita los
 * duplicados: las tareas, de Mis Tareas; lo demás, de Proyectos.
 */
const PARTICULARIDADES = {
  'mis-tareas': z.object({ origen: z.literal('mis-tareas'), tipo: z.literal('tarea') }),
  proyectos: z.object({
    origen: z.literal('proyectos'),
    tipo: z.enum(['reunion', 'hito', 'entrega', 'cobro']),
  }),
} as const;

const conFecha = z.union([
  z.object({ ...comun, todoElDia: z.literal(true), inicio: dia, fin: dia }).refine(enOrden),
  z
    .object({ ...comun, todoElDia: z.literal(false), inicio: instante, fin: instante })
    .refine(enOrden),
]);
const sinFecha = z.object({
  ...comun,
  todoElDia: z.boolean(),
  inicio: z.null().default(null),
  fin: z.null().default(null),
});

export function leerEvento(
  dato: unknown,
  origen: OrigenExterno,
  tieneDia: boolean,
): EventoDeFuente | null {
  const identidad = PARTICULARIDADES[origen].safeParse(dato);
  const evento = (tieneDia ? conFecha : sinFecha).safeParse(dato);
  if (!identidad.success || !evento.success) return null;
  return { ...evento.data, ...identidad.data } as EventoDeFuente;
}

/** Un evento suelto, como el que responde Mis Tareas al planificar. */
export function leerEventoConEnlace(
  dato: unknown,
  origen: OrigenExterno,
  publica: string,
): EventoDeFuente | null {
  const evento = leerEvento(dato, origen, true) ?? leerEvento(dato, origen, false);
  return evento && conEnlaceSeguro(evento, publica);
}

export function conEnlaceSeguro(evento: EventoDeFuente, publica: string): EventoDeFuente {
  const { enlace, ...resto } = evento;
  const seguro = enlaceSeguro(enlace, publica);
  return { ...resto, ...(seguro && { enlace: seguro }) };
}

export const idLegible = (dato: unknown): string | null =>
  z.object({ id: comun.id }).safeParse(dato).data?.id ?? null;

/**
 * El enlace, completo, solo si lleva a la dirección configurada del sistema. Cualquier otro se
 * descarta: el evento se muestra sin enlace.
 */
export function enlaceSeguro(enlace: string | undefined, publica: string): string | undefined {
  if (enlace === undefined) return undefined;
  try {
    const base = new URL(publica);
    const destino = new URL(enlace, base);
    const web = destino.protocol === 'http:' || destino.protocol === 'https:';
    return web && destino.origin === base.origin ? destino.toString() : undefined;
  } catch {
    return undefined;
  }
}
