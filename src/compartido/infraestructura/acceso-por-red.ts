/**
 * Sin login, la protección es la red (CALENDARIO.md §11). Esto cubre lo que la red no puede:
 * otra página abierta en mi navegador que intente usar la app desde dentro de la VPN.
 */
const SIEMPRE_PERMITIDOS = ['localhost', '127.0.0.1'];
const DE_LECTURA = ['GET', 'HEAD', 'OPTIONS'];

export interface PeticionDeRed {
  readonly metodo: string;
  readonly host: string | null;
  readonly origen: string | null;
}

export type MotivoDeRechazo = 'host' | 'origen';

/** `APP_HOSTS`: nombres o IP separados por comas, sin puerto. */
export function leerHosts(valor: string | undefined): ReadonlySet<string> {
  const propios = (valor ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...SIEMPRE_PERMITIDOS, ...propios]);
}

/** Interpreta un `Host` (con o sin puerto). `null` si trae algo más que nombre y puerto. */
function leerHost(host: string | null): URL | null {
  if (!host || /[/@?#\\\s]/.test(host)) return null;
  try {
    return new URL(`http://${host}`);
  } catch {
    return null;
  }
}

function hostDelOrigen(origen: string | null): string | null {
  try {
    const url = new URL(origen ?? '');
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.host : null;
  } catch {
    return null;
  }
}

/** `null` si la petición se acepta. */
export function rechazar(
  peticion: PeticionDeRed,
  permitidos: ReadonlySet<string>,
): MotivoDeRechazo | null {
  const host = leerHost(peticion.host);
  // Un Host ajeno que apunta a esta IP es DNS rebinding
  if (!host || !permitidos.has(host.hostname)) return 'host';
  if (DE_LECTURA.includes(peticion.metodo.toUpperCase())) return null;
  // El navegador siempre manda Origin al escribir; debe ser esta misma app
  return hostDelOrigen(peticion.origen) === host.host ? null : 'origen';
}
