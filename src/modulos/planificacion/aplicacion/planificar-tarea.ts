import type { Plan, ResultadoDePlanificar } from '../dominio/plan';
import type { PlanificadorDeTareas } from './puertos/planificador-de-tareas';

/** Pide el cambio al sistema dueño y deja la copia local con lo que él respondió. */
export async function planificarTarea<Evento>(
  deps: {
    planificador: PlanificadorDeTareas<Evento>;
    copiar: (evento: Evento) => Promise<void>;
  },
  { id, plan, modificadoEn }: { id: string; plan: Plan; modificadoEn: string },
): Promise<ResultadoDePlanificar<Evento>> {
  const resultado = await deps.planificador.planificar(id, plan, modificadoEn);
  if (resultado.tipo !== 'rechazada') await deps.copiar(resultado.evento);
  return resultado;
}
