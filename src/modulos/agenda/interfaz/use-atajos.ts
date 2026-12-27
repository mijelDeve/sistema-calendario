'use client';

import { useEffect } from 'react';
import type { VariosDias, Vista } from './vistas';
import { esVariosDias } from './vistas';

export type Direccion = 'arriba' | 'abajo' | 'izquierda' | 'derecha';

export interface AccionesDeTeclado {
  comandos: () => void;
  /** `false` si no había nada que deshacer. */
  deshacer: () => boolean;
  escapar: () => void;
  crear: () => void;
  hoy: () => void;
  periodo: (sentido: 1 | -1) => void;
  vista: (vista: Vista) => void;
  /** Mueve el evento elegido. `false` si no hay ninguno que se pueda mover. */
  mover: (hacia: Direccion) => boolean;
  eliminar: () => void;
  ayuda: () => void;
  /** Mientras se escribe un evento solo valen `Esc`, deshacer y el menú de comandos. */
  escribiendo: boolean;
}

export const ATAJOS: readonly (readonly [teclas: string, accion: string])[] = [
  ['Ctrl K', 'Buscar, ir a una fecha o crear escribiendo'],
  ['C', 'Crear evento'],
  ['H', 'Ir a hoy'],
  ['J o ←', 'Periodo anterior'],
  ['K o →', 'Periodo siguiente'],
  ['D', 'Día'],
  ['S', 'Semana'],
  ['M', 'Mes'],
  ['A', 'Agenda'],
  ['2 a 9', 'Ver esa cantidad de días'],
  ['Tab y Enter', 'Recorrer y abrir eventos'],
  ['Alt + flechas', 'Mover lo elegido un día o 15 minutos'],
  ['Supr', 'Eliminar un evento propio'],
  ['Ctrl Z', 'Deshacer'],
  ['Esc', 'Cerrar'],
  ['?', 'Ver estos atajos'],
];

const VISTA_DE: Record<string, Vista> = { d: 'dia', s: 'semana', m: 'mes', a: 'agenda' };
const FLECHAS: Record<string, Direccion> = {
  ArrowUp: 'arriba',
  ArrowDown: 'abajo',
  ArrowLeft: 'izquierda',
  ArrowRight: 'derecha',
};

/** Todos los atajos, en un solo lugar. No funcionan al escribir en un campo ni sobre un panel. */
export function useAtajos(acciones: AccionesDeTeclado) {
  useEffect(() => {
    const alPulsar = (tecla: KeyboardEvent) => {
      const letra = tecla.key.toLowerCase();
      const control = tecla.ctrlKey || tecla.metaKey;
      const sobre = tecla.target instanceof Element ? tecla.target : document.body;
      if (sobre.closest('[role=dialog], [role=menu]')) return;
      if (control && !tecla.shiftKey && !tecla.altKey && letra === 'k') {
        tecla.preventDefault();
        acciones.comandos();
        return;
      }
      if (sobre.closest('input, select, textarea')) return;
      if (control) {
        if (letra === 'z' && !tecla.shiftKey && acciones.deshacer()) tecla.preventDefault();
        return;
      }
      if (tecla.key === 'Escape') return acciones.escapar();
      if (acciones.escribiendo) return;

      const flecha = FLECHAS[tecla.key];
      const hacer = (accion: () => void) => {
        // La letra que abre un campo no debe escribirse en él, ni Alt+← volver de página
        tecla.preventDefault();
        accion();
      };
      if (tecla.altKey) {
        if (flecha && acciones.mover(flecha)) tecla.preventDefault();
        return;
      }
      if (tecla.key === 'Delete') return acciones.eliminar();
      if (tecla.key === '?') return hacer(acciones.ayuda);
      if (tecla.shiftKey) return;
      if (letra === 'c') hacer(acciones.crear);
      else if (letra === 'h') hacer(acciones.hoy);
      else if (letra === 'j' || flecha === 'izquierda') hacer(() => acciones.periodo(-1));
      else if (letra === 'k' || flecha === 'derecha') hacer(() => acciones.periodo(1));
      else if (esVariosDias(letra)) hacer(() => acciones.vista(letra as VariosDias));
      else if (Object.hasOwn(VISTA_DE, letra)) hacer(() => acciones.vista(VISTA_DE[letra]!));
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  });
}
