'use client';

import { useSyncExternalStore } from 'react';

const EVENTO = 'calendario:interruptor';

function suscribir(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener('storage', aviso);
  };
}

/** Un sí o no que se recuerda en este dispositivo. Empieza en sí. */
export function useInterruptor(nombre: string): [boolean, () => void] {
  const clave = `calendario:${nombre}`;
  const activo = useSyncExternalStore(
    suscribir,
    () => {
      try {
        return localStorage.getItem(clave) !== 'no';
      } catch {
        return true;
      }
    },
    () => true,
  );
  const alternar = () => {
    try {
      localStorage.setItem(clave, activo ? 'no' : 'si');
    } catch {
      // Sin almacenamiento (modo privado): no se recuerda
    }
    window.dispatchEvent(new Event(EVENTO));
  };
  return [activo, alternar];
}
