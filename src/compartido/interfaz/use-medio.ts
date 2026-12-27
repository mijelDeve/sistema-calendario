'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Desde este ancho hay barras laterales; por debajo, la estructura es la del celular. */
export const ESCRITORIO = '(min-width: 1024px)';

/** `null` mientras se dibuja en el servidor, donde el ancho no se conoce. */
export function useMedio(consulta: string): boolean | null {
  const suscribir = useCallback(
    (aviso: () => void) => {
      const medio = window.matchMedia(consulta);
      medio.addEventListener('change', aviso);
      return () => medio.removeEventListener('change', aviso);
    },
    [consulta],
  );
  return useSyncExternalStore<boolean | null>(
    suscribir,
    () => window.matchMedia(consulta).matches,
    () => null,
  );
}
