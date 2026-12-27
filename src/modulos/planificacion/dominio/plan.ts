import { diaDe, minutosDe, minutosEntre, type Dia } from '@/compartido/dominio/fechas';

/** Lo único que el calendario puede cambiar de una tarea (CALENDARIO.md §6). Ausente: no se toca. */
export interface Plan {
  /** `null` la devuelve a «Sin día». */
  readonly dia?: Dia | null;
  /** `HH:MM`, o `null` para todo el día. */
  readonly horaInicio?: string | null;
  readonly duracionMinutos?: number;
  readonly completada?: boolean;
}

/** El lugar de una tarea, como lo da el contrato. */
export interface LugarDeTarea {
  readonly todoElDia: boolean;
  readonly inicio: string | null;
  readonly fin: string | null;
  readonly zonaHoraria: string;
}

const dos = (n: number) => String(n).padStart(2, '0');

/** Día y hora se escriben en la zona de la tarea, que puede no ser la que se está viendo. */
export function planDeLugar(tarea: LugarDeTarea): Plan {
  const { inicio, fin, zonaHoraria } = tarea;
  if (inicio === null || fin === null) return { dia: null };
  if (tarea.todoElDia) return { dia: inicio, horaInicio: null };
  const minutos = minutosDe(inicio, zonaHoraria);
  return {
    dia: diaDe(inicio, zonaHoraria),
    horaInicio: `${dos(Math.floor(minutos / 60))}:${dos(minutos % 60)}`,
    duracionMinutos: minutosEntre(inicio, fin),
  };
}

/** Cómo terminó. Con `conflicto` nada se sobrescribió y `evento` es la versión actual. */
export type ResultadoDePlanificar<Evento> =
  | { readonly tipo: 'guardada'; readonly evento: Evento }
  | { readonly tipo: 'conflicto'; readonly evento: Evento }
  | { readonly tipo: 'rechazada'; readonly motivo: string };
