import type { Plan, ResultadoDePlanificar } from '../dominio/plan';

/**
 * Por una ruta y no por una Server Action: Next.js las ejecuta de una en una, y con Mis Tareas
 * caído guardar un evento propio tendría que esperar. Nunca lanza.
 */
export async function pedirPlan<Evento>(
  id: string,
  plan: Plan,
  modificadoEn: string,
): Promise<ResultadoDePlanificar<Evento>> {
  try {
    const respuesta = await fetch(`/api/tareas/${encodeURIComponent(id)}/planificacion`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, modificadoEn }),
    });
    if (respuesta.ok) return (await respuesta.json()) as ResultadoDePlanificar<Evento>;
  } catch {
    // Sin red
  }
  return { tipo: 'rechazada', motivo: 'el calendario no responde' };
}
