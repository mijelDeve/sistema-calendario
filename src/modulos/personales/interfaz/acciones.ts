'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Resultado } from '@/compartido/dominio/resultado';
import { personales } from '@/composicion/contenedor';
import type { ErrorDeEvento, EventoPersonal } from '../dominio/evento-personal';

const id = z.uuid();
/** Solo la forma: las reglas están en el dominio. */
const evento = z.object({
  id,
  titulo: z.string().max(1000),
  dia: z.string().max(10),
  minutos: z.number().nullable(),
  duracion: z.number(),
  zonaHoraria: z.string().max(100),
  lugar: z.string().max(1000).nullable(),
  notas: z.string().max(20_000).nullable(),
  color: z.string().max(20).nullable(),
  repeticion: z
    .object({
      frecuencia: z.enum(['diaria', 'semanal', 'mensual', 'anual']),
      cada: z.number(),
      diasSemana: z.array(z.number()).max(7),
      hasta: z.string().max(10).nullable(),
    })
    .nullable(),
  excluidas: z.array(z.string().max(10)).max(5000),
});

/** Al volver con «Atrás», Next.js mostraría la página como estaba antes del cambio. */
const olvidarPaginas = () => revalidatePath('/', 'layout');

export async function guardarPersonal(
  datos: EventoPersonal,
): Promise<Resultado<EventoPersonal, ErrorDeEvento>> {
  const resultado = await personales.guardar(evento.parse(datos));
  if (resultado.ok) olvidarPaginas();
  return resultado;
}

export async function eliminarPersonal(idDelEvento: string): Promise<void> {
  await personales.eliminar(id.parse(idDelEvento));
  olvidarPaginas();
}
