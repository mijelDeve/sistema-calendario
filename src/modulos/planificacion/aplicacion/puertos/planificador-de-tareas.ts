import type { Plan, ResultadoDePlanificar } from '../../dominio/plan';

/** El sistema dueño de las tareas. */
export interface PlanificadorDeTareas<Evento> {
  /** `modificadoEn`: la última versión que se conoce. Si la tarea cambió después, es un conflicto. */
  planificar(id: string, plan: Plan, modificadoEn: string): Promise<ResultadoDePlanificar<Evento>>;
}
