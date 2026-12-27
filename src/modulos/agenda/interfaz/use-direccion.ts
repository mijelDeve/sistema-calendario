'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useSyncExternalStore } from 'react';

const oyentes = new Set<() => void>();

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener('popstate', avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener('popstate', avisar);
  };
}

/**
 * Los parámetros de la dirección real del navegador. `useSearchParams` no basta: con dos «Atrás»
 * seguidos justo después de recargar se queda en la dirección intermedia, y la pantalla mostraba
 * otra semana. Solo se usa para el primer dibujo, que hace el servidor.
 */
export function useDireccion(): URLSearchParams {
  const delServidor = useSearchParams().toString();
  const texto = useSyncExternalStore(
    suscribir,
    () => window.location.search,
    () => delServidor,
  );
  return useMemo(() => new URLSearchParams(texto), [texto]);
}

/** Quita un parámetro que ya se usó, sin dejar un paso en el historial. */
export function olvidarParametro(nombre: string) {
  const url = new URL(window.location.href);
  url.searchParams.delete(nombre);
  window.history.replaceState(null, '', url);
  oyentes.forEach((avisar) => avisar());
}

/** Cambia la dirección sin pedir nada al servidor. */
export function cambiarDireccion(parametros: URLSearchParams, { reemplazar = false } = {}) {
  const texto = parametros.toString();
  const direccion = texto ? `?${texto}` : window.location.pathname;
  if (reemplazar) window.history.replaceState(null, '', direccion);
  else window.history.pushState(null, '', direccion);
  oyentes.forEach((avisar) => avisar());
}
