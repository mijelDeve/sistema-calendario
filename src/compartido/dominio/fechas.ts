/**
 * Fechas sin librerías. Un `Dia` es `YYYY-MM-DD` y nunca pasa por UTC como instante; un instante
 * es una cadena ISO con zona.
 */
export type Dia = string;

const MS_POR_DIA = 86_400_000;
const MS_POR_MINUTO = 60_000;

/** Número de día desde 1970. Solo sirve para sumar y comparar días de calendario. */
const numeroDe = (dia: Dia) => Date.parse(`${dia}T00:00:00Z`) / MS_POR_DIA;
const diaDelNumero = (n: number): Dia => new Date(n * MS_POR_DIA).toISOString().slice(0, 10);

export const esDia = (valor: unknown): valor is Dia =>
  typeof valor === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
  !Number.isNaN(numeroDe(valor)) &&
  diaDelNumero(numeroDe(valor)) === valor;

export const sumarDias = (dia: Dia, cantidad: number): Dia =>
  diaDelNumero(numeroDe(dia) + cantidad);

/** Días de `desde` a `hasta`: 0 si son el mismo. */
export const diasEntre = (desde: Dia, hasta: Dia) => numeroDe(hasta) - numeroDe(desde);

/** 0 = lunes … 6 = domingo. */
export const diaDeLaSemana = (dia: Dia) => (((numeroDe(dia) + 3) % 7) + 7) % 7;

export const lunesDe = (dia: Dia): Dia => sumarDias(dia, -diaDeLaSemana(dia));

export const rangoDeDias = (desde: Dia, cantidad: number): Dia[] =>
  Array.from({ length: cantidad }, (_, i) => sumarDias(desde, i));

const formatos = new Map<string, Intl.DateTimeFormat>();

/** Lo ya convertido. Es la cuenta más cara y se repite para cada evento en cada dibujo. */
const convertidos = new Map<string, { readonly dia: Dia; readonly minutos: number }>();
const MAXIMO = 20_000;

function partesEn(instante: number, zona: string) {
  const clave = `${zona} ${instante}`;
  const guardado = convertidos.get(clave);
  if (guardado) return guardado;
  let formato = formatos.get(zona);
  if (!formato) {
    formato = new Intl.DateTimeFormat('en-CA', {
      timeZone: zona,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatos.set(zona, formato);
  }
  const p = Object.fromEntries(formato.formatToParts(instante).map((x) => [x.type, x.value]));
  const partes = {
    dia: `${p.year}-${p.month}-${p.day}`,
    minutos: Number(p.hour) * 60 + Number(p.minute),
  };
  if (convertidos.size >= MAXIMO) convertidos.clear();
  convertidos.set(clave, partes);
  return partes;
}

/** El día de calendario de un instante, visto en `zona`. */
export const diaDe = (instante: string | Date, zona: string): Dia =>
  partesEn(new Date(instante).getTime(), zona).dia;

/** Minutos desde la medianoche de un instante, visto en `zona`. */
export const minutosDe = (instante: string | Date, zona: string): number =>
  partesEn(new Date(instante).getTime(), zona).minutos;

/** El instante (ISO, UTC) en que el reloj de `zona` marca ese día y esos minutos. */
export function instanteDe(dia: Dia, minutos: number, zona: string): string {
  const deseado = Date.parse(`${dia}T00:00:00Z`) + minutos * MS_POR_MINUTO;
  let instante = deseado;
  // Dos pasadas bastan aunque el primer intento caiga al otro lado de un cambio de hora
  for (let i = 0; i < 2; i++) {
    const visto = partesEn(instante, zona);
    const local = Date.parse(`${visto.dia}T00:00:00Z`) + visto.minutos * MS_POR_MINUTO;
    instante += deseado - local;
  }
  return new Date(instante).toISOString();
}

export const minutosEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_POR_MINUTO);

export const sumarMinutos = (instante: string, minutos: number) =>
  new Date(Date.parse(instante) + minutos * MS_POR_MINUTO).toISOString();

/** Primer y último día que toca, vistos en `zona`. Si termina justo a medianoche, no toca el siguiente. */
export function diasDelIntervalo(
  inicio: string,
  fin: string,
  zona: string,
): { primero: Dia; ultimo: Dia } {
  const primero = diaDe(inicio, zona);
  const ultimo = diaDe(new Date(Date.parse(fin) - 1), zona);
  return { primero, ultimo: ultimo < primero ? primero : ultimo };
}
