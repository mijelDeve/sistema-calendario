import {
  diaDeLaSemana,
  diasEntre,
  lunesDe,
  sumarDias,
  type Dia,
} from '@/compartido/dominio/fechas';

export const FRECUENCIAS = ['diaria', 'semanal', 'mensual', 'anual'] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];

export interface Repeticion {
  readonly frecuencia: Frecuencia;
  /** Cada cuántos días, semanas, meses o años. */
  readonly cada: number;
  /** Solo en la semanal: 0 = lunes … 6 = domingo, en orden. Vacía en las demás. */
  readonly diasSemana: readonly number[];
  /** Último día en que puede empezar, inclusivo. `null`: no termina. */
  readonly hasta: Dia | null;
}

/** Un día y su regla: basta para calcular todas sus fechas. */
export interface Serie {
  readonly dia: Dia;
  readonly repeticion: Repeticion | null;
}

const dosCifras = (n: number) => String(n).padStart(2, '0');

/** Suma meses al día original. Si el mes no lo tiene (31, o 29 de febrero), usa el último (§8). */
export function sumarMeses(dia: Dia, meses: number): Dia {
  const total = Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7)) - 1 + meses;
  const [anio, mes] = [Math.floor(total / 12), (total % 12) + 1];
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${String(anio).padStart(4, '0')}-${dosCifras(mes)}-${dosCifras(Math.min(Number(dia.slice(8)), ultimo))}`;
}

const mesesEntre = (desde: Dia, hasta: Dia) =>
  (Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4))) * 12 +
  Number(hasta.slice(5, 7)) -
  Number(desde.slice(5, 7));

/** Todas las fechas posibles desde el paso `n`, sin límite. Siempre se cuentan desde el original. */
function* pasos({ dia, repeticion }: Serie, desde: Dia): Generator<Dia> {
  if (!repeticion) {
    yield dia;
    return;
  }
  const { frecuencia, cada, diasSemana } = repeticion;
  if (frecuencia === 'diaria') {
    for (let n = Math.max(0, Math.ceil(diasEntre(dia, desde) / cada)); ; n++)
      yield sumarDias(dia, n * cada);
  }
  if (frecuencia === 'semanal') {
    const lunes = lunesDe(dia);
    const dias = diasSemana.length > 0 ? diasSemana : [diaDeLaSemana(dia)];
    for (let n = Math.max(0, Math.floor(diasEntre(lunes, desde) / (7 * cada))); ; n++)
      for (const d of dias) yield sumarDias(lunes, n * 7 * cada + d);
  }
  const meses = frecuencia === 'anual' ? 12 * cada : cada;
  for (let n = Math.max(0, Math.floor(mesesEntre(dia, desde) / meses)); ; n++)
    yield sumarMeses(dia, n * meses);
}

/** Los días en que empieza entre `desde` y `hasta`, ambos inclusive. */
export function* inicios(serie: Serie, desde: Dia, hasta: Dia = '9999-12-31'): Generator<Dia> {
  const fin = serie.repeticion?.hasta;
  const limite = fin && fin < hasta ? fin : hasta;
  for (const dia of pasos(serie, desde)) {
    // Un año de cinco cifras (`+10000…`) ya no se puede comparar como texto
    if (dia.startsWith('+') || dia > limite) return;
    if (dia >= desde && dia >= serie.dia) yield dia;
  }
}

/** La misma regla cuando la serie se corre unos días: «lunes y miércoles» pasa a «martes y jueves». */
export const correrDiasDeLaSemana = (dias: readonly number[], cantidad: number): number[] =>
  dias.map((d) => (((d + cantidad) % 7) + 7) % 7).sort((a, b) => a - b);
