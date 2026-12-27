import { diaDeLaSemana, diasEntre, esDia, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { horaDeMinutos } from '@/compartido/interfaz/textos-de-fecha';
import {
  cambiarDia,
  DURACION_POR_DEFECTO,
  type EventoPersonal,
  type Ocurrencia,
} from '../dominio/evento-personal';
import { correrDiasDeLaSemana, type Frecuencia } from '../dominio/repeticion';

/** Lo que hay escrito en el formulario, tal como lo entienden los campos. */
export interface Valores {
  readonly titulo: string;
  readonly todoElDia: boolean;
  readonly dia: string;
  readonly hora: string;
  readonly diaFin: string;
  readonly horaFin: string;
  readonly repite: Frecuencia | 'no';
  readonly cada: string;
  readonly diasSemana: readonly number[];
  readonly conFin: boolean;
  readonly hasta: string;
  readonly lugar: string;
  readonly notas: string;
  readonly color: string | null;
}

/** Un evento que se está escribiendo: nuevo, o una fecha de uno que ya existe. */
export interface Borrador {
  readonly id: string;
  readonly zonaHoraria: string;
  readonly original: Pick<Ocurrencia, 'evento' | 'dia'> | null;
  readonly iniciales: Valores;
  readonly valores: Valores;
}

const POR_DIA = 1440;
const HORA_AL_CAMBIAR = 9 * 60;
const minutosDeHora = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h === undefined || m === undefined ? Number.NaN : h * 60 + m;
};

/** `randomUUID` no existe al abrir la app por `http://` desde otro equipo. */
export function nuevoId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** El lugar en los campos: día y hora de inicio y de fin. */
function lugarEnCampos(dia: Dia, minutos: number | null, duracion: number) {
  if (minutos === null)
    return {
      todoElDia: true,
      dia,
      hora: horaDeMinutos(HORA_AL_CAMBIAR),
      diaFin: sumarDias(dia, duracion - 1),
      horaFin: horaDeMinutos(HORA_AL_CAMBIAR + DURACION_POR_DEFECTO),
    };
  const fin = minutos + duracion;
  return {
    todoElDia: false,
    dia,
    hora: horaDeMinutos(minutos),
    diaFin: sumarDias(dia, Math.floor(fin / POR_DIA)),
    horaFin: horaDeMinutos(fin % POR_DIA),
  };
}

export function valoresDe({ evento: e, dia }: Pick<Ocurrencia, 'evento' | 'dia'>): Valores {
  return {
    ...lugarEnCampos(dia, e.minutos, e.duracion),
    titulo: e.titulo,
    repite: e.repeticion?.frecuencia ?? 'no',
    cada: String(e.repeticion?.cada ?? 1),
    diasSemana: e.repeticion?.diasSemana.length ? e.repeticion.diasSemana : [diaDeLaSemana(dia)],
    conFin: Boolean(e.repeticion?.hasta),
    hasta: e.repeticion?.hasta ?? '',
    lugar: e.lugar ?? '',
    notas: e.notas ?? '',
    color: e.color,
  };
}

export function editar(original: Pick<Ocurrencia, 'evento' | 'dia'>): Borrador {
  const valores = valoresDe(original);
  const { id, zonaHoraria } = original.evento;
  return { id, zonaHoraria, original, iniciales: valores, valores };
}

export interface LugarNuevo {
  readonly dia: Dia;
  readonly minutos: number | null;
  /** Minutos, o días si es de todo el día. */
  readonly duracion: number;
}

export function nuevo({ dia, minutos, duracion }: LugarNuevo, zonaHoraria: string): Borrador {
  const valores: Valores = {
    ...lugarEnCampos(dia, minutos, duracion),
    titulo: '',
    repite: 'no',
    cada: '1',
    diasSemana: [diaDeLaSemana(dia)],
    conFin: false,
    hasta: '',
    lugar: '',
    notas: '',
    color: null,
  };
  return { id: nuevoId(), zonaHoraria, original: null, iniciales: valores, valores };
}

/** Lleva el borrador a otro lugar sin perder lo escrito. */
export function reubicar(b: Borrador, { dia, minutos, duracion }: LugarNuevo): Borrador {
  const conDia = alCambiarInicio(b.valores, { dia });
  return { ...b, valores: { ...conDia, ...lugarEnCampos(dia, minutos, duracion) } };
}

/** Minutos (o días) entre el inicio y el fin escritos. `NaN` si falta algo. */
export function duracionEscrita(v: Valores): number {
  if (!esDia(v.dia) || !esDia(v.diaFin)) return Number.NaN;
  const dias = diasEntre(v.dia, v.diaFin);
  if (v.todoElDia) return dias + 1;
  return dias * POR_DIA + minutosDeHora(v.horaFin) - minutosDeHora(v.hora);
}

/** Al cambiar el inicio se conserva la duración, y los días de la semana se corren igual. */
export function alCambiarInicio(v: Valores, inicio: { dia?: string; hora?: string }): Valores {
  const despues = { ...v, ...inicio };
  const duracion = duracionEscrita(v);
  if (!esDia(despues.dia) || !(duracion > 0) || Number.isNaN(minutosDeHora(despues.hora)))
    return despues;
  const { diaFin, horaFin } = lugarEnCampos(
    despues.dia,
    v.todoElDia ? null : minutosDeHora(despues.hora),
    duracion,
  );
  return {
    ...despues,
    diaFin,
    horaFin: v.todoElDia ? v.horaFin : horaFin,
    diasSemana: correrDiasDeLaSemana(v.diasSemana, diasEntre(v.dia, despues.dia)),
  };
}

export function alCambiarTodoElDia(v: Valores, todoElDia: boolean): Valores {
  const despues = { ...v, todoElDia };
  // De un solo día a horario, el fin escrito puede quedar antes del inicio
  return duracionEscrita(despues) > 0 ? despues : { ...despues, diaFin: v.dia };
}

/** El evento que describen los campos, todavía sin comprobar. */
export function eventoDe({ id, zonaHoraria, original, valores: v }: Borrador): EventoPersonal {
  const repeticion =
    v.repite === 'no'
      ? null
      : {
          frecuencia: v.repite,
          cada: Number(v.cada || Number.NaN),
          diasSemana: v.diasSemana,
          hasta: v.conFin ? v.hasta : null,
        };
  const datos = {
    id,
    zonaHoraria,
    titulo: v.titulo,
    minutos: v.todoElDia ? null : minutosDeHora(v.hora),
    duracion: duracionEscrita(v),
    lugar: v.lugar,
    notas: v.notas,
    color: v.color,
    repeticion,
  };
  // En una serie, cambiar el día de una fecha corre todas las demás
  if (original?.evento.repeticion && repeticion && esDia(v.dia)) {
    const primero = sumarDias(original.evento.dia, diasEntre(original.dia, v.dia));
    const { dia, excluidas } = cambiarDia(original.evento, primero);
    return { ...datos, dia, excluidas };
  }
  return { ...datos, dia: v.dia, excluidas: [] };
}

/** Lo escrito, como un evento suelto y nuevo: para cambiar solo esta fecha de la serie. */
export const sueltoDe = (b: Borrador): EventoPersonal =>
  eventoDe({ ...b, id: nuevoId(), original: null, valores: { ...b.valores, repite: 'no' } });

/** ¿Hay que preguntar si cambia una fecha o todas? Si se tocó la repetición, son todas. */
export function preguntaPorLaSerie({ original, iniciales, valores: v }: Borrador): boolean {
  if (!original?.evento.repeticion) return false;
  const regla = (x: Valores) =>
    JSON.stringify([x.repite, x.cada, x.repite === 'semanal' && x.diasSemana, x.conFin && x.hasta]);
  // Mover el día corre los días de la semana solo: eso no es tocar la repetición
  const corrida = alCambiarInicio(iniciales, { dia: v.dia });
  return regla(v) === regla(corrida);
}

/** ¿Se perdería algo escrito al cerrarlo? El lugar de uno nuevo no cuenta. */
export function tieneCambios({ original, iniciales, valores: v }: Borrador): boolean {
  if (!original) return Boolean(v.titulo.trim() || v.lugar.trim() || v.notas.trim());
  return JSON.stringify(iniciales) !== JSON.stringify(v);
}
