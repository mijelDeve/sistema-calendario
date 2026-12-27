'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DatosDelCalendario } from '@/composicion/calendario';
import type { Periodo } from '../aplicacion/ver-agenda';
import { actualizarCalendario } from './acciones';

const CADA = 5 * 60_000;
/** Al volver a la pestaña no se pide de nuevo si se acaba de pedir. */
const RECIENTE = 60_000;

const quedaFuera = (visible: Periodo, descargado: Periodo) =>
  visible.desde < descargado.desde || visible.hasta > descargado.hasta;

/**
 * Los datos del calendario, que se renuevan al abrir, cada 5 minutos, al volver a la pestaña y al
 * navegar a un mes que no se ha descargado. Mientras tanto se sigue viendo lo que ya había.
 */
export function useDatos(iniciales: DatosDelCalendario, { desde, hasta }: Periodo) {
  const [datos, setDatos] = useState(iniciales);
  const [actualizando, setActualizando] = useState(false);
  const [sinServidor, setSinServidor] = useState(false);
  const enCurso = useRef(false);
  const ultimo = useRef(0);
  const visible = useRef<Periodo>({ desde, hasta });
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
        recibidos = await actualizarCalendario(visible.current);
        setDatos(recibidos);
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
  const faltaDescargar = quedaFuera({ desde, hasta }, agenda);
  useEffect(() => {
    visible.current = { desde, hasta };
    // El mes que falta se pide al llegar
    if (faltaDescargar) void actualizar();
  }, [desde, hasta, faltaDescargar, actualizar]);

  return { ...datos, actualizando, sinServidor, actualizar, faltaDescargar };
}
