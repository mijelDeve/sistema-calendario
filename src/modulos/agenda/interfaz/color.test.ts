import { describe, expect, it } from 'vitest';
import { ajustarColor, colorDe, contraste } from './color';

const leer = (rgb: string) => rgb.match(/\d+/g)!.map(Number);

describe('color de proyecto', () => {
  it.each(['#FFFF00', '#E3B7F2', '#000000', '#FFFFFF', '#17766B', '#0000FF'])(
    '%s se lee en ambos temas',
    (hex) => {
      expect(contraste(leer(ajustarColor(hex, 'claro')), [255, 255, 255])).toBeGreaterThan(3.9);
      expect(contraste(leer(ajustarColor(hex, 'oscuro')), [25, 28, 32])).toBeGreaterThan(3.9);
    },
  );

  it('no toca un color que ya contrasta', () => {
    expect(ajustarColor('#17766B', 'claro')).toBe('rgb(23 118 107)');
  });

  it('un valor inesperado cae en gris y nunca llega al estilo', () => {
    expect(colorDe('red;background:url(x)')).toBe(colorDe(undefined));
  });
});
