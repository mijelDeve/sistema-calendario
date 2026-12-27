'use server';

import { estadoDeLasFuentes, sincronizar } from '@/composicion/sincronizacion';

export async function actualizarFuentes() {
  await sincronizar();
  return { fuentes: await estadoDeLasFuentes(), ahora: new Date().toISOString() };
}
