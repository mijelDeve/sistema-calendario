'use client';

import { useEffect, useState } from 'react';

/** La hora del servidor, que avanza con el reloj del dispositivo. Así no importa si este va mal. */
export function useAhora(inicial: string): string {
  const [ahora, setAhora] = useState(inicial);
  useEffect(() => {
    const base = Date.parse(inicial);
    const inicio = Date.now();
    const actualizar = () => setAhora(new Date(base + Date.now() - inicio).toISOString());
    const reloj = setInterval(actualizar, 30_000);
    // Al volver a la pestaña, la línea de la hora actual no puede quedar atrasada
    document.addEventListener('visibilitychange', actualizar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', actualizar);
    };
  }, [inicial]);
  return ahora;
}
