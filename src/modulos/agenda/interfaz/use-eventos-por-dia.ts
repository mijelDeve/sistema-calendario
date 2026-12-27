'use client';

import { useEffect, useState, type RefObject } from 'react';

/** Medidas del mes en `rejilla.tsx`, en píxeles. */
const NOMBRES_DE_LOS_DIAS = 33;
const NUMERO_DEL_DIA = 32;
const MAS = 20;
const EVENTO = 24;
const SEMANAS = 6;

/** Cuántos caben en un día del mes, dejando lugar para «+3 más». */
export const eventosQueCaben = (alto: number) =>
  Math.max(1, Math.floor(((alto - NOMBRES_DE_LOS_DIAS) / SEMANAS - NUMERO_DEL_DIA - MAS) / EVENTO));

/**
 * FullCalendar sabe calcularlo solo (`dayMaxEvents`), pero para medir dibuja casi el triple de
 * eventos: con 500 en el mes, llegar a él pasaba de 100 ms.
 */
export function useEventosPorDia(contenedor: RefObject<HTMLElement | null>) {
  const [caben, setCaben] = useState(3);
  useEffect(() => {
    if (!contenedor.current) return;
    const observador = new ResizeObserver(([medida]) => {
      if (medida) setCaben(eventosQueCaben(medida.contentRect.height));
    });
    observador.observe(contenedor.current);
    return () => observador.disconnect();
  }, [contenedor]);
  return caben;
}
