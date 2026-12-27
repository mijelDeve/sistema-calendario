import type { CSSProperties } from 'react';
import type { Evento } from '../dominio/evento';

const SUPERFICIE = { claro: [255, 255, 255], oscuro: [25, 28, 32] } as const;
/** Más que el 3:1 pedido: el color también se ve sobre su propio tinte, donde pierde contraste. */
const CONTRASTE = 4;

type Rgb = readonly number[];

const luminancia = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contraste = (a: Rgb, b: Rgb) => {
  const [mayor, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (mayor + 0.05) / (menor + 0.05);
};

export const leerHex = (hex: string): Rgb =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** Conserva el tono y lo acerca al negro o al blanco hasta que contraste con la superficie. */
export function ajustarColor(hex: string, tema: keyof typeof SUPERFICIE): string {
  const original = leerHex(hex);
  const destino = tema === 'claro' ? 0 : 255;
  let color = original;
  for (let paso = 0; paso <= 20 && contraste(color, SUPERFICIE[tema]) < CONTRASTE; paso++)
    color = original.map((v) => Math.round(v + ((destino - v) * paso) / 20));
  return `rgb(${color.join(' ')})`;
}

const NEUTRO = 'light-dark(#5f6672, #a3abb6)';

/** El color del proyecto, legible en ambos temas. Sin proyecto o con un color inválido, gris. */
export const colorDe = (hex: string | undefined) =>
  hex && /^#[0-9a-f]{6}$/i.test(hex)
    ? `light-dark(${ajustarColor(hex, 'claro')}, ${ajustarColor(hex, 'oscuro')})`
    : NEUTRO;

/** El de un evento propio, o el de su proyecto. */
export const colorDelEvento = (e: Pick<Evento, 'proyecto' | 'color'>) =>
  colorDe(e.color ?? e.proyecto?.color);

/** Define `--c`, que usan los iconos, casillas y puntos. */
export const estiloDeColor = (evento: Pick<Evento, 'proyecto' | 'color'>) =>
  ({ '--c': colorDelEvento(evento) }) as CSSProperties;
