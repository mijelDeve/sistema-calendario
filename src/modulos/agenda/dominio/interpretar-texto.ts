import { diaDeLaSemana, esDia, lunesDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';

/** Lo que se entendió de algo como «Dentista viernes 3pm». Reglas simples, sin adivinar en silencio. */
export interface Interpretacion {
  /** Lo que queda al quitar la fecha y la hora. */
  readonly titulo: string;
  readonly dia: Dia | null;
  /** Minutos desde la medianoche. */
  readonly minutos: number | null;
  /** En minutos. */
  readonly duracion: number | null;
  readonly todoElDia: boolean;
  /** Lo que se supuso, para mostrarlo antes de guardar. */
  readonly dudas: readonly string[];
  /** Si la fecha escrita sin año ya pasó: la de este año. */
  readonly pasada: Dia | null;
}

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const NOMBRES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DIA = `(${DIAS.join('|')})`;
const MES = `(${MESES.map((m) => `${m}|${m.slice(0, 3)}`).join('|')}|setiembre|set)`;
const SUFIJO = String.raw`(a\.?\s?m\b\.?|p\.?\s?m\b\.?|hrs?\b|h\b|horas\b|de la (?:manana|tarde|noche|madrugada)\b)`;
const HORA = String.raw`(\d{1,2})(?:[:.](\d{2}))?(?!\d)\s*${SUFIJO}?`;
const POR_DIA = 1440;

const dos = (n: number) => String(n).padStart(2, '0');
const reloj = (m: number) => `${dos(Math.floor(m / 60))}:${dos(m % 60)}`;
/** Sin tildes ni mayúsculas, y del mismo largo: las posiciones coinciden con el original. */
export const plano = (texto: string) =>
  texto.normalize('NFC').replace(/[^\0-\x7f]|[A-Z]/g, (c) => {
    const simple = c.normalize('NFD').charAt(0).toLowerCase();
    return simple.length === c.length ? simple : c;
  });

interface HoraEscrita {
  readonly h: number;
  readonly m: number;
  readonly texto: string;
  /** `null`: no se dijo si es de la mañana o de la tarde. */
  readonly exacta: number | null;
}

function leerHora(
  h: string,
  m: string | undefined,
  sufijo: string | undefined,
): HoraEscrita | null {
  const [hora, minuto] = [Number(h), Number(m ?? 0)];
  if (hora > 23 || minuto > 59) return null;
  const total = hora * 60 + minuto;
  const base = { h: hora, m: minuto, texto: h };
  const parte = sufijo?.replace(/[.\s]/g, '') ?? '';
  const manana = parte === 'am' || parte === 'delamanana' || parte === 'delamadrugada';
  const tarde = parte === 'pm' || parte === 'delatarde' || parte === 'delanoche';
  if (manana) return { ...base, exacta: hora === 12 ? minuto : total };
  if (tarde && hora === 12) return { ...base, exacta: parte === 'delanoche' ? minuto : total };
  if (tarde) return { ...base, exacta: hora < 12 ? total + 720 : total };
  // «15:00», «08:00» y «12» no dejan duda
  if (parte || hora === 0 || hora >= 12 || (m !== undefined && h.startsWith('0')))
    return { ...base, exacta: total };
  return { ...base, exacta: null };
}

/** `hoy` y `minutosAhora`, en la zona en que se escribe. */
export function interpretar(escrito: string, hoy: Dia, minutosAhora: number): Interpretacion {
  let original = escrito.normalize('NFC');
  let texto = plano(original);
  const dudas: string[] = [];

  /** Quita del texto lo primero que `aceptar` entienda, y lo devuelve. */
  function tomar<T>(patron: string, aceptar: (m: RegExpExecArray) => T | null): T | null {
    const buscar = String.raw`(?<![\p{L}\d])(?:${patron})(?![\p{L}\d])`;
    for (const m of texto.matchAll(new RegExp(buscar, 'gu'))) {
      const valor = aceptar(m);
      if (valor === null) continue;
      const quitar = (t: string) =>
        t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length);
      original = quitar(original);
      texto = quitar(texto);
      return valor;
    }
    return null;
  }

  // La hora
  const todoElDia = tomar('todo el dia', () => true) ?? false;
  let minutos: number | null = null;
  let duracion: number | null = null;

  const suponer = (e: HoraEscrita) => {
    if (e.exacta !== null) return e.exacta;
    const total = e.h * 60 + e.m + (e.h < 7 ? 720 : 0);
    const otra = e.h < 7 ? 'am' : 'pm';
    dudas.push(`Se toma ${reloj(total)}. Para la otra, escribe «${e.h}${otra}».`);
    return total;
  };
  const rango = tomar(
    `(de |desde )?(?:las? )?${HORA}\\s*(?:a|-|–|hasta)\\s*(?:las? )?${HORA}(?!\\s*(?:de )?${MES})`,
    (m) => {
      const clara = m[1] || m[3] || m[4] || m[6] || m[7];
      const [a, b] = [leerHora(m[2]!, m[3], m[4]), leerHora(m[5]!, m[6], m[7])];
      return clara && a && b ? { a, b } : null;
    },
  );
  if (rango) {
    const { a, b } = rango;
    const mitades = (e: HoraEscrita) => [e.h * 60 + e.m, e.h * 60 + e.m + 720];
    if (a.exacta === null && b.exacta !== null) {
      // «3 a 4pm» son las dos de la tarde; «11 a 1pm» empieza en la mañana
      const fin = b.exacta;
      minutos = mitades(a).findLast((x) => x < fin) ?? mitades(a)[0]!;
    } else minutos = suponer(a);
    const inicio = minutos;
    const fin = b.exacta ?? mitades(b).find((x) => x > inicio) ?? mitades(b)[0]!;
    duracion = (((fin - inicio) % POR_DIA) + POR_DIA) % POR_DIA || null;
  }
  if (minutos === null) {
    const hora =
      tomar(`(?:a|desde) las? ${HORA}`, (m) => leerHora(m[1]!, m[2], m[3])) ??
      // Un número suelto no es una hora: hace falta «:30», «pm» o «h»
      tomar(HORA, (m) => (m[2] || (m[3] && m[3] !== 'horas') ? leerHora(m[1]!, m[2], m[3]) : null));
    if (hora) minutos = suponer(hora);
    else if (tomar('(?:al? )?mediodia', () => true)) minutos = 720;
  }
  duracion ??= tomar(
    String.raw`(?:por |durante )?(?:(media hora)|(\d{1,3})\s*(horas?|h|minutos|min)( y media)?|una hora( y media)?)`,
    (m) => {
      if (m[1]) return 30;
      const media = m[4] || m[5] ? 30 : 0;
      const total = m[2] ? Number(m[2]) * (m[3]!.startsWith('h') ? 60 : 1) : 60;
      return total > 0 ? total + media : null;
    },
  );

  // La fecha
  let pasada: Dia | null = null;
  const diaPedido = (nombre: string | undefined, dia: Dia) => {
    const pedido = nombre ? DIAS.indexOf(nombre) : -1;
    if (pedido >= 0 && pedido !== diaDeLaSemana(dia))
      dudas.push(`Ese día es ${NOMBRES[diaDeLaSemana(dia)]}, no ${NOMBRES[pedido]}.`);
    return dia;
  };
  /** El próximo día con ese número y mes. Sin mes, el próximo con ese número. */
  function proximo(numero: number, mes: number | null, anio: number | null): Dia | null {
    const actual = Number(hoy.slice(0, 4));
    if (anio !== null) {
      const dia = `${anio}-${dos(mes!)}-${dos(numero)}`;
      return esDia(dia) ? dia : null;
    }
    // Ocho años alcanzan para el 29 de febrero
    for (let i = 0; i < 12 * 9; i++) {
      const n = mes === null ? Number(hoy.slice(5, 7)) - 1 + i : i;
      const [a, m] = [actual + Math.floor(n / 12), (n % 12) + 1];
      if (mes !== null && m !== mes) continue;
      const dia = `${a}-${dos(m)}-${dos(numero)}`;
      if (!esDia(dia)) continue;
      if (dia >= hoy) {
        if (pasada) dudas.push(`En ${pasada.slice(0, 4)} ya pasó: se toma ${dia.slice(0, 4)}.`);
        return dia;
      }
      if (mes !== null) pasada = dia;
    }
    return null;
  }
  const noExiste = (dia: Dia | null, cual: string) => {
    if (dia === null) dudas.push(`El ${cual} no existe.`);
    return dia;
  };
  const DELANTE = `(?:el )?(?:${DIA},? )?(?:el )?`;

  let dia =
    tomar(String.raw`(\d{4}-\d{2}-\d{2})`, (m) => noExiste(esDia(m[1]) ? m[1]! : null, m[1]!)) ??
    tomar(String.raw`${DELANTE}(\d{1,2})\s*(?:de )?${MES}\.?(?:,? (?:del? )?(\d{4}))?`, (m) => {
      const nombre = m[3] === 'set' || m[3] === 'setiembre' ? 'sep' : m[3]!.slice(0, 3);
      const mes = MESES.findIndex((x) => x.startsWith(nombre));
      const encontrado = proximo(Number(m[2]), mes + 1, m[4] ? Number(m[4]) : null);
      return (
        noExiste(encontrado, `${Number(m[2])} de ${MESES[mes]}`) && diaPedido(m[1], encontrado!)
      );
    }) ??
    tomar(String.raw`${DELANTE}(\d{1,2})/(\d{1,2})(?:/(\d{4}|\d{2}))?`, (m) => {
      const anio = m[4] ? Number(m[4]) + (m[4].length === 2 ? 2000 : 0) : null;
      const [numero, mes] = [Number(m[2]), Number(m[3])];
      if (mes < 1 || mes > 12) return null;
      const encontrado = noExiste(proximo(numero, mes, anio), `${numero}/${mes}`);
      if (encontrado && numero <= 12 && numero !== mes)
        dudas.push(`Se lee día/mes: ${numero} de ${MESES[mes - 1]}.`);
      return encontrado && diaPedido(m[1], encontrado);
    }) ??
    tomar('pasado manana', () => sumarDias(hoy, 2)) ??
    tomar('hoy', () => hoy) ??
    tomar('(?<!(?:la|esta) )manana', () => sumarDias(hoy, 1)) ??
    tomar('ayer', () => sumarDias(hoy, -1)) ??
    tomar(String.raw`(?:en|dentro de) (\d{1,3}) (dias?|semanas?)`, (m) =>
      sumarDias(hoy, Number(m[1]) * (m[2]!.startsWith('s') ? 7 : 1)),
    ) ??
    tomar(String.raw`(?:el )?${DIA} (\d{1,2})|el (?:dia )?(\d{1,2})`, (m) => {
      const numero = Number(m[2] ?? m[3]);
      const encontrado = numero >= 1 && numero <= 31 ? proximo(numero, null, null) : null;
      return encontrado && diaPedido(m[1], encontrado);
    }) ??
    tomar(`(?:el )?(?:(proximo|este) )?${DIA}( que viene| proximo)?`, (m) => {
      const faltan = (DIAS.indexOf(m[2]!) - diaDeLaSemana(hoy) + 7) % 7;
      if (faltan > 0) return sumarDias(hoy, faltan);
      if (m[1] === 'proximo' || m[3]) return sumarDias(hoy, 7);
      dudas.push(`Hoy es ${NOMBRES[diaDeLaSemana(hoy)]}: se toma hoy.`);
      return hoy;
    }) ??
    tomar('(?:la )?(?:proxima semana|semana que viene)', () => sumarDias(lunesDe(hoy), 7));

  if (dia !== null && tomar(`hoy|pasado manana|${DIA}`, () => true))
    dudas.push('Hay más de una fecha: se toma la primera que se entendió.');
  if (dia === null && minutos !== null) {
    // Solo una hora: la próxima vez que el reloj la marque
    dia = minutos > minutosAhora ? hoy : sumarDias(hoy, 1);
    dudas.push(`Sin fecha: se toma ${dia === hoy ? 'hoy' : 'mañana'}.`);
  }

  return {
    titulo: original
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[\s,;–-]+/, '')
      .replace(/(?:[\s,;–-]+(?:el|la|las|a|al|de|del|en|para|por|desde)?)+$/i, ''),
    dia,
    minutos: todoElDia ? null : minutos,
    duracion: todoElDia ? null : duracion,
    todoElDia,
    dudas,
    pasada,
  };
}
