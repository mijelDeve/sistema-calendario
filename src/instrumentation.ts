// Arranque del servidor de Next.js: mantiene al día la copia de los otros sistemas.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { iniciarSincronizacionPeriodica } = await import('./composicion/sincronizacion');
  iniciarSincronizacionPeriodica();
}
