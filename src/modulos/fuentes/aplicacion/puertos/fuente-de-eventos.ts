import type { Dia } from '@/compartido/dominio/fechas';
import type { Resultado } from '@/compartido/dominio/resultado';
import type { FalloDeFuente, OrigenExterno } from '../../dominio/estado-de-fuente';

/** Lo que entrega cualquier sistema conectado: el contrato de CALENDARIO.md §6. */
export interface EventoDeFuente {
  readonly id: string;
  readonly origen: 'mis-tareas' | 'proyectos' | 'calendario';
  readonly tipo: 'tarea' | 'reunion' | 'hito' | 'entrega' | 'cobro' | 'personal';
  readonly titulo: string;
  readonly todoElDia: boolean;
  readonly inicio: string | null;
  readonly fin: string | null;
  readonly zonaHoraria: string;
  readonly estado: 'por_hacer' | 'en_progreso' | 'hecha' | 'programada' | 'realizada' | 'cancelada';
  readonly proyecto?: { readonly id: string; readonly nombre: string; readonly color: string };
  readonly enlace?: string;
  /** Fecha límite de una tarea que se planea para otro día. */
  readonly fechaLimite?: Dia;
  readonly modificadoEn: string;
}

export interface Rango {
  readonly desde: Dia;
  /** Inclusivo. */
  readonly hasta: Dia;
}

/** Una lectura completa: todas las páginas llegaron y tienen la forma esperada. */
export interface Lectura {
  readonly eventos: readonly EventoDeFuente[];
  /** Ids de eventos con datos inválidos: se omiten, pero su copia anterior se conserva. */
  readonly invalidos: readonly string[];
  /** Eventos inválidos sin un `id` legible: no se sabe cuál copia conservar. */
  readonly ilegibles: number;
}

/** Puerto de cada sistema conectado. Agregar otro no cambia el dominio. */
export interface FuenteDeEventos {
  readonly origen: OrigenExterno;
  /** Lo que toca el rango y, si el sistema las tiene, todas las tareas sin día. */
  leer(rango: Rango): Promise<Resultado<Lectura, FalloDeFuente>>;
}
