import { z } from 'zod';
import { esDia } from '@/compartido/dominio/fechas';
import { verCalendario } from '@/composicion/calendario';
import { sincronizar } from '@/composicion/sincronizacion';

const dia = z.string().refine((v) => esDia(v));
const periodo = z.object({ desde: dia, hasta: dia }).refine((p) => p.desde <= p.hasta);

/**
 * Trae lo último de los otros sistemas y devuelve lo que se ve, con el periodo pedido incluido.
 * Es una ruta y no una Server Action porque Next.js las ejecuta de una en una: con un sistema
 * caído, guardar un evento esperaría a que terminen los reintentos.
 */
export async function POST(peticion: Request) {
  const datos = periodo.safeParse(await peticion.json().catch(() => null));
  if (!datos.success) return Response.json({ error: 'Periodo inválido.' }, { status: 400 });
  await sincronizar(datos.data);
  return Response.json(await verCalendario(datos.data));
}
