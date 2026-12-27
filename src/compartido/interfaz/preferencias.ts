'use client';

import { useSyncExternalStore } from 'react';
import { usarReloj12 } from './textos-de-fecha';

/** Cómo se ve el calendario en este dispositivo. Se guarda en el navegador, como el tema. */
export interface Preferencias {
  readonly vistaInicial: string;
  /** Horario a la vista, en horas. Se amplía solo si hay algo fuera. */
  readonly desde: number;
  readonly hasta: number;
  readonly finesDeSemana: boolean;
  readonly reloj12: boolean;
}

export const PREFERENCIAS: Preferencias = {
  vistaInicial: 'semana',
  desde: 0,
  hasta: 24,
  finesDeSemana: true,
  reloj12: false,
};
const CLAVE = 'calendario:preferencias';

function validar(dato: unknown): Preferencias {
  const p = { ...PREFERENCIAS, ...(dato as Partial<Preferencias> | null) };
  const horario =
    Number.isInteger(p.desde) && Number.isInteger(p.hasta) && 0 <= p.desde && p.hasta <= 24;
  return {
    vistaInicial: String(p.vistaInicial),
    ...(horario && p.desde < p.hasta
      ? { desde: p.desde, hasta: p.hasta }
      : { desde: PREFERENCIAS.desde, hasta: PREFERENCIAS.hasta }),
    finesDeSemana: p.finesDeSemana !== false,
    reloj12: p.reloj12 === true,
  };
}

/** Siempre el mismo objeto mientras no cambie, como lo pide `useSyncExternalStore`. */
let ultima: { texto: string | null; valor: Preferencias } = { texto: null, valor: PREFERENCIAS };
function leer(): Preferencias {
  let texto: string | null = ultima.texto;
  try {
    texto = localStorage.getItem(CLAVE);
  } catch {
    // Sin almacenamiento: lo que se eligió dura hasta recargar
  }
  if (texto !== ultima.texto) {
    let dato: unknown = null;
    try {
      dato = JSON.parse(texto ?? 'null');
    } catch {
      // Dañado: valen las de siempre
    }
    ultima = { texto, valor: validar(dato) };
  }
  return ultima.valor;
}

export function preferir(cambios: Partial<Preferencias>) {
  const texto = JSON.stringify({ ...leer(), ...cambios });
  try {
    localStorage.setItem(CLAVE, texto);
  } catch {
    ultima = { texto: ultima.texto, valor: validar(JSON.parse(texto)) };
  }
  window.dispatchEvent(new Event(CLAVE));
}

function suscribir(aviso: () => void) {
  window.addEventListener(CLAVE, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(CLAVE, aviso);
    window.removeEventListener('storage', aviso);
  };
}

/**
 * Lo usa la pantalla completa: al cambiar el formato de hora se vuelve a dibujar todo, y cada hora
 * se escribe con el formato que se fija aquí.
 */
export function usePreferencias(): Preferencias {
  const preferencias = useSyncExternalStore(suscribir, leer, () => PREFERENCIAS);
  usarReloj12(preferencias.reloj12);
  return preferencias;
}
