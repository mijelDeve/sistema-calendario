'use client';

import { useRef, type TouchEvent, type WheelEvent } from 'react';

/** Arrastre horizontal mínimo para cambiar de periodo, en píxeles. */
const DEDO = 60;
const PANEL_TACTIL = 90;
/** Mantener presionado este tiempo empieza un arrastre; menos, es un deslizamiento. */
export const PRESION = 350;
/** Sin movimiento durante este tiempo, el gesto del panel táctil terminó. */
const QUIETO = 160;

/** Deslizar en horizontal, con el dedo o con dos dedos en el panel táctil, cambia de periodo. */
export function useDeslizar(alCambiar: (sentido: 1 | -1) => void, ocupado: () => boolean) {
  const toque = useRef<{ x: number; y: number; t: number } | null>(null);
  const rueda = useRef({ suma: 0, ultimo: 0, usado: false });

  return {
    onTouchStart: (gesto: TouchEvent) => {
      const dedo = gesto.touches[0];
      toque.current =
        gesto.touches.length === 1 && dedo
          ? { x: dedo.clientX, y: dedo.clientY, t: gesto.timeStamp }
          : null;
    },
    onTouchEnd: (gesto: TouchEvent) => {
      const inicio = toque.current;
      toque.current = null;
      const fin = gesto.changedTouches[0];
      if (!inicio || !fin || ocupado() || gesto.timeStamp - inicio.t > PRESION) return;
      const x = fin.clientX - inicio.x;
      if (Math.abs(x) < DEDO || Math.abs(x) < 2 * Math.abs(fin.clientY - inicio.y)) return;
      alCambiar(x < 0 ? 1 : -1);
    },
    onTouchCancel: () => {
      toque.current = null;
    },
    onWheel: (gesto: WheelEvent) => {
      const g = rueda.current;
      if (gesto.timeStamp - g.ultimo > QUIETO) Object.assign(g, { suma: 0, usado: false });
      g.ultimo = gesto.timeStamp;
      if (gesto.ctrlKey || Math.abs(gesto.deltaX) <= Math.abs(gesto.deltaY)) return;
      g.suma += gesto.deltaX;
      // Un gesto, un periodo: la inercia no sigue pasando semanas
      if (g.usado || ocupado() || Math.abs(g.suma) < PANEL_TACTIL) return;
      g.usado = true;
      alCambiar(g.suma > 0 ? 1 : -1);
    },
  };
}
