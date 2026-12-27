'use server';

import { z } from 'zod';
import { esDia } from '@/compartido/dominio/fechas';
import { verCalendario } from '@/composicion/calendario';
import { sincronizar } from '@/composicion/sincronizacion';

const dia = z.string().refine((v) => esDia(v));
const periodo = z.object({ desde: dia, hasta: dia }).refine((p) => p.desde <= p.hasta);

/** Trae lo último de los otros sistemas y devuelve lo que se ve, con `visible` incluido. */
export async function actualizarCalendario(visible: { desde: string; hasta: string }) {
  const datos = periodo.parse(visible);
  await sincronizar(datos);
  return verCalendario(datos);
}
