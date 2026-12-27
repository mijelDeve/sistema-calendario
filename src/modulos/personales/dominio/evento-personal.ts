import {
  errorDeNegocio,
  textoOpcional,
  type ErrorDeNegocio,
} from '@/compartido/dominio/error-de-validacion';
import {
  diaDe,
  diaDeLaSemana,
  diasEntre,
  esDia,
  instanteDe,
  minutosDe,
  sumarDias,
  sumarMinutos,
  type Dia,
} from '@/compartido/dominio/fechas';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { correrDiasDeLaSemana, FRECUENCIAS, inicios, type Repeticion } from './repeticion';

/** Colores que se pueden elegir. La interfaz ajusta su claridad en cada tema. */
export const COLORES = [
  '#2F6FB5',
  '#17766B',
  '#4C7A28',
  '#9A6B00',
  '#B4532A',
  '#B3364B',
  '#8A4FA3',
] as const;

/** Un evento propio del calendario. Guarda la hora de reloj de su zona, no un instante (§8). */
export interface EventoPersonal {
  readonly id: string;
  readonly titulo: string;
  /** El primer día. En una serie, de aquí salen las demás fechas. */
  readonly dia: Dia;
  /** Minutos desde la medianoche, o `null` si es de todo el día. */
  readonly minutos: number | null;
  /** En minutos si tiene hora; en días si es de todo el día. */
  readonly duracion: number;
  readonly zonaHoraria: string;
  readonly lugar: string | null;
  readonly notas: string | null;
  readonly color: string | null;
  readonly repeticion: Repeticion | null;
  /** Fechas de la serie que se eliminaron por separado. */
  readonly excluidas: readonly Dia[];
}

export type ErrorDeEvento = ErrorDeNegocio<'evento_invalido'>;
const invalido = (mensaje: string, campo?: string) =>
  fallo(errorDeNegocio('evento_invalido', mensaje, campo));

export const DURACION_POR_DEFECTO = 60;
const DIAS_MAXIMOS = 366;
const MINUTOS_POR_DIA = 1440;
const entero = (n: number, minimo: number, maximo: number) =>
  Number.isInteger(n) && n >= minimo && n <= maximo;

function esZona(zona: string): boolean {
  try {
    new Intl.DateTimeFormat('es', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

function validarRepeticion(r: Repeticion, dia: Dia): Resultado<Repeticion, ErrorDeEvento> {
  if (!FRECUENCIAS.includes(r.frecuencia)) return invalido('Esa repetición no existe.');
  if (!entero(r.cada, 1, 99)) return invalido('Repite cada 1 a 99.', 'cada');
  if (!r.diasSemana.every((d) => entero(d, 0, 6))) return invalido('Elige días de la semana.');
  if (r.hasta !== null && !esDia(r.hasta))
    return invalido('Elige hasta cuándo se repite.', 'hasta');
  if (r.hasta !== null && r.hasta < dia)
    return invalido('La repetición termina antes de empezar.', 'hasta');
  const dias = [...new Set(r.diasSemana)].sort((a, b) => a - b);
  const diasSemana =
    r.frecuencia !== 'semanal' ? [] : dias.length > 0 ? dias : [diaDeLaSemana(dia)];
  return exito({ frecuencia: r.frecuencia, cada: r.cada, diasSemana, hasta: r.hasta });
}

/** Comprueba y ordena los datos. Solo el título y la fecha son obligatorios (§8). */
export function crearEventoPersonal(e: EventoPersonal): Resultado<EventoPersonal, ErrorDeEvento> {
  const titulo = e.titulo.trim();
  if (titulo === '') return invalido('Escribe un título.', 'titulo');
  if (titulo.length > 200) return invalido('El título es demasiado largo.', 'titulo');
  if (!esDia(e.dia) || e.dia < '1900-01-01') return invalido('Elige una fecha.', 'dia');
  if (!esZona(e.zonaHoraria)) return invalido('La zona horaria no existe.');
  if (e.minutos !== null && !entero(e.minutos, 0, MINUTOS_POR_DIA - 1))
    return invalido('Elige una hora.', 'dia');
  if (!Number.isInteger(e.duracion) || e.duracion < 1)
    return invalido('El fin debe ser después del inicio.', 'fin');
  if (e.duracion > DIAS_MAXIMOS * (e.minutos === null ? 1 : MINUTOS_POR_DIA))
    return invalido('Un evento puede durar hasta un año.', 'fin');
  const [lugar, notas] = [textoOpcional(e.lugar), textoOpcional(e.notas)];
  if ((lugar?.length ?? 0) > 300) return invalido('El lugar es demasiado largo.', 'lugar');
  if ((notas?.length ?? 0) > 5000) return invalido('Las notas son demasiado largas.', 'notas');
  if (e.color !== null && !(COLORES as readonly string[]).includes(e.color))
    return invalido('Ese color no existe.');

  const repeticion = e.repeticion && validarRepeticion(e.repeticion, e.dia);
  if (repeticion && !repeticion.ok) return repeticion;
  const regla = repeticion?.valor ?? null;
  // «Cada lunes», creado un miércoles, empieza el lunes que viene
  const primero = inicios({ dia: e.dia, repeticion: regla }, e.dia).next();
  if (primero.done) return invalido('La repetición no llega a ninguna fecha.', 'hasta');
  return exito({
    id: e.id,
    titulo,
    dia: primero.value,
    minutos: e.minutos,
    duracion: e.duracion,
    zonaHoraria: e.zonaHoraria,
    lugar,
    notas,
    color: e.color,
    repeticion: regla,
    excluidas: regla ? [...new Set(e.excluidas)].filter(esDia).sort() : [],
  });
}

/** Una fecha concreta de un evento. Si no se repite, tiene una sola. */
export interface Ocurrencia {
  readonly evento: EventoPersonal;
  /** El día en que empieza, en la zona del evento. Identifica la fecha dentro de la serie. */
  readonly dia: Dia;
  /** Un día si es de todo el día; un instante UTC si tiene hora. */
  readonly inicio: string;
  /** Igual que `inicio`. En los de todo el día es inclusivo. */
  readonly fin: string;
}

export function ocurrenciaDe(evento: EventoPersonal, dia: Dia): Ocurrencia {
  if (evento.minutos === null)
    return { evento, dia, inicio: dia, fin: sumarDias(dia, evento.duracion - 1) };
  const inicio = instanteDe(dia, evento.minutos, evento.zonaHoraria);
  return { evento, dia, inicio, fin: sumarMinutos(inicio, evento.duracion) };
}

/** Días que se extiende después del primero, por arriba. */
const diasExtra = (e: EventoPersonal) =>
  e.minutos === null ? e.duracion - 1 : Math.ceil((e.minutos + e.duracion) / MINUTOS_POR_DIA);

/**
 * Las fechas que tocan el rango. Mira un día más a cada lado por si la zona del evento es otra:
 * quien las muestra recorta.
 */
export function ocurrenciasEntre(evento: EventoPersonal, desde: Dia, hasta: Dia): Ocurrencia[] {
  const primero = sumarDias(desde, -diasExtra(evento) - 1);
  return [...inicios(evento, primero, sumarDias(hasta, 1))]
    .filter((dia) => !evento.excluidas.includes(dia))
    .map((dia) => ocurrenciaDe(evento, dia));
}

/** El último día que toca, o `null` si se repite sin fin. */
export function ultimoDiaDe(e: EventoPersonal): Dia | null {
  if (!e.repeticion) return sumarDias(e.dia, diasExtra(e));
  return e.repeticion.hasta && sumarDias(e.repeticion.hasta, diasExtra(e));
}

/** Las fechas eliminadas de la serie siguen siendo «la tercera» o «la quinta» al correrla. */
function trasladarExcluidas(antes: EventoPersonal, despues: EventoPersonal): readonly Dia[] {
  const ultima = antes.excluidas.at(-1);
  if (!ultima || antes.dia === despues.dia) return antes.excluidas;
  const viejas = [...inicios(antes, antes.dia, ultima)];
  const nuevas = inicios(despues, despues.dia);
  return viejas.flatMap((dia) => {
    const nueva = nuevas.next();
    return !nueva.done && antes.excluidas.includes(dia) ? [nueva.value] : [];
  });
}

/** Cambia el primer día y corre con él los días de la semana y las fechas eliminadas. */
export function cambiarDia(evento: EventoPersonal, dia: Dia): EventoPersonal {
  const corrimiento = diasEntre(evento.dia, dia);
  const r = evento.repeticion;
  const despues: EventoPersonal = {
    ...evento,
    dia,
    repeticion: r && {
      ...r,
      diasSemana: correrDiasDeLaSemana(r.diasSemana, corrimiento),
      hasta: r.hasta !== null && r.hasta < dia ? dia : r.hasta,
    },
  };
  return { ...despues, excluidas: trasladarExcluidas(evento, despues) };
}

export interface Destino {
  readonly dia: Dia;
  /** Minutos desde la medianoche, o `null` para todo el día. */
  readonly minutos: number | null;
  /** Minutos, o días si es de todo el día. Sin valor, conserva la que tenía. */
  readonly duracion?: number;
}

/**
 * Lleva una fecha del evento a otro lugar, visto en `zona`. Una serie se mueve completa (§8).
 * Devuelve también en qué día quedó esa fecha.
 */
export function trasladar(
  { evento, dia }: Pick<Ocurrencia, 'evento' | 'dia'>,
  destino: Destino,
  zona: string,
): { evento: EventoPersonal; dia: Dia } {
  let [nuevoDia, minutos] = [destino.dia, destino.minutos];
  if (minutos !== null && zona !== evento.zonaHoraria) {
    const instante = instanteDe(nuevoDia, minutos, zona);
    nuevoDia = diaDe(instante, evento.zonaHoraria);
    minutos = minutosDe(instante, evento.zonaHoraria);
  }
  const mismaForma = (minutos === null) === (evento.minutos === null);
  const duracion =
    destino.duracion ??
    (mismaForma ? evento.duracion : minutos === null ? 1 : DURACION_POR_DEFECTO);
  const primero = sumarDias(evento.dia, diasEntre(dia, nuevoDia));
  return { evento: { ...cambiarDia(evento, primero), minutos, duracion }, dia: nuevoDia };
}

/** Quita una sola fecha de la serie. `null` si no queda ninguna: hay que eliminar el evento. */
export function quitarFecha(evento: EventoPersonal, dia: Dia): EventoPersonal | null {
  if (!evento.repeticion) return null;
  const excluidas = [...new Set([...evento.excluidas, dia])].sort();
  // Hay más fechas que eliminadas, así que basta mirar una más
  let vistas = 0;
  for (const inicio of inicios(evento, evento.dia)) {
    if (!excluidas.includes(inicio)) return { ...evento, excluidas };
    if (++vistas > excluidas.length) break;
  }
  return null;
}

/** Un evento por guardar, o por eliminar si es `null`. */
export interface CambioDeEvento {
  readonly id: string;
  readonly evento: EventoPersonal | null;
}

/**
 * Cambia una sola fecha de la serie: la serie la pierde y nace un evento suelto con los cambios.
 * Son dos cambios que se guardan juntos, o ninguno.
 */
export function separarFecha(
  serie: EventoPersonal,
  dia: Dia,
  suelto: EventoPersonal,
): readonly CambioDeEvento[] {
  return [
    { id: serie.id, evento: quitarFecha(serie, dia) },
    { id: suelto.id, evento: { ...suelto, repeticion: null, excluidas: [] } },
  ];
}
