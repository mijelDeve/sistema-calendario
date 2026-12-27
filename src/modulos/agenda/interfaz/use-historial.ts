'use client';

import { useCallback, useRef } from 'react';
import { toast } from 'sonner';

/** Lo que se puede deshacer, con el aviso o con Ctrl+Z, del último al primero. */
export function useHistorial() {
  const pila = useRef<(() => void)[]>([]);

  const deshacer = useCallback(() => {
    const revertir = pila.current.pop();
    if (!revertir) return false;
    toast.dismiss('cambio');
    revertir();
    return true;
  }, []);

  /** Avisa del cambio. Devuelve cómo olvidarlo, por si al final no se pudo guardar. */
  const registrar = useCallback((mensaje: string, revertir: () => void) => {
    pila.current.push(revertir);
    const quitar = () => {
      pila.current = pila.current.filter((r) => r !== revertir);
      toast.dismiss('cambio');
    };
    toast(mensaje, {
      id: 'cambio',
      action: {
        label: 'Deshacer',
        onClick: () => {
          quitar();
          revertir();
        },
      },
    });
    return quitar;
  }, []);

  return { registrar, deshacer };
}

export type Historial = ReturnType<typeof useHistorial>;
