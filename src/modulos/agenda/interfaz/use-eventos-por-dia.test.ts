import { expect, it } from 'vitest';
import { eventosQueCaben } from './use-eventos-por-dia';

it('en el mes caben más eventos cuanto más alta es la ventana, y al menos uno', () => {
  expect(eventosQueCaben(840)).toBe(3);
  expect(eventosQueCaben(1200)).toBe(5);
  expect(eventosQueCaben(300)).toBe(1);
});
