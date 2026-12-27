'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DatosDelCalendario } from '@/composicion/calendario';
import type { Periodo } from '../aplicacion/ver-agenda';

const CADA = 5 * 60_000;
/** Al volver a la pestaña no se pide de nuevo si se acaba de pedir. */
const RECIENTE = 60_000;

/** Por una ruta y no por una Server Action: ver `api/actualizar`. */
async function actualizarCalendario(visible: Periodo): Promise<DatosDelCalendario> {
  const respuesta = await fetch('/api/actualizar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(visible),
  });
  if (!respuesta.ok) throw new Error(`Actualizar respondió ${respuesta.status}`);
  return (await respuesta.json()) as DatosDelCalendario;
}

const quedaFuera = (visible: Periodo, descargado: Periodo) =>
  visible.desde < descargado.desde || visible.hasta > descargado.hasta;

/**
 * Los datos del calendario, que se renuevan al abrir, cada 5 minutos, al volver a la pestaña y al
 * navegar a un mes que no se ha descargado. Mientras tanto se sigue viendo lo que ya había.
 */
export function useDatos(
  iniciales: DatosDelCalendario,
  { desde, hasta }: Periodo,
  /** Con el periodo anterior y el siguiente, que se descargan por adelantado. */
  { desde: desdeAntes, hasta: hastaDespues }: Periodo,
) {
  // `pedidoEn` dice si lo recibido ya incluye un cambio que se guardó mientras tanto
  const [datos, setDatos] = useState({ ...iniciales, pedidoEn: 0 });
  const [actualizando, setActualizando] = useState(false);
  const [sinServidor, setSinServidor] = useState(false);
  const enCurso = useRef(false);
  const ultimo = useRef(0);
  const visible = useRef<Periodo>({ desde: desdeAntes, hasta: hastaDespues });
  const { deEjemplo } = iniciales;

  const actualizar = useCallback(async () => {
    if (deEjemplo) return;
    // Uno a la vez; si mientras tanto se navega a un mes sin descargar, se pide al terminar
    if (enCurso.current) return;
    enCurso.current = true;
    setActualizando(true);
    try {
      let recibidos: DatosDelCalendario;
      do {
        const pedidoEn = Date.now();
        recibidos = await actualizarCalendario(visible.current);
        setDatos({ ...recibidos, pedidoEn });
      } while (quedaFuera(visible.current, recibidos.agenda));
      setSinServidor(false);
    } catch {
      setSinServidor(true);
    } finally {
      ultimo.current = Date.now();
      enCurso.current = false;
      setActualizando(false);
    }
  }, [deEjemplo]);

  useEffect(() => {
    // Al abrir se pide lo último
    void actualizar();
    const reloj = setInterval(() => void actualizar(), CADA);
    const alVolver = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimo.current > RECIENTE)
        void actualizar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [actualizar]);

  const { agenda } = datos;
  const faltaDescargar = !deEjemplo && quedaFuera({ desde, hasta }, agenda);
  const faltaAdelantar =
    !deEjemplo && quedaFuera({ desde: desdeAntes, hasta: hastaDespues }, agenda);
  useEffect(() => {
    visible.current = { desde: desdeAntes, hasta: hastaDespues };
    // Lo que falta se pide antes de llegar
    if (faltaAdelantar) void actualizar();
  }, [desdeAntes, hastaDespues, faltaAdelantar, actualizar]);

  return { ...datos, actualizando, sinServidor, actualizar, faltaDescargar };
}
