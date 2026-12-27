import { z } from 'zod';
import { esDia } from '@/compartido/dominio/fechas';
import { planificar } from '@/composicion/planificacion';

const cuerpo = z.object({
  plan: z
    .object({
      dia: z
        .string()
        .refine((v) => esDia(v))
        .nullable(),
      horaInicio: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
        .nullable(),
      duracionMinutos: z.number().int().positive(),
      completada: z.boolean(),
    })
    .partial(),
  modificadoEn: z.iso.datetime(),
});
/** Va en la dirección de Mis Tareas: nada que pueda cambiar la ruta. */
const idDeTarea = z.string().regex(/^[\w:-]{1,200}$/);

/** Mueve, cambia la duración o completa una tarea en Mis Tareas. */
export async function PATCH(peticion: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = idDeTarea.safeParse((await params).id);
  const datos = cuerpo.safeParse(await peticion.json().catch(() => null));
  if (!id.success || !datos.success)
    return Response.json({ error: 'Cambio inválido.' }, { status: 400 });
  return Response.json(await planificar({ id: id.data, ...datos.data }));
}
