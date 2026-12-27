import type { Reloj } from '@/compartido/dominio/reloj';
import type { Resultado } from '@/compartido/dominio/resultado';
import {
  ORIGENES,
  type EstadoDeFuente,
  type FalloDeFuente,
  type OrigenExterno,
} from '../dominio/estado-de-fuente';
import type { CopiaLocal } from './puertos/copia-local';
import type { FuenteDeEventos, Rango } from './puertos/fuente-de-eventos';

export interface ResumenDeSincronizacion {
  readonly recibidos: number;
  readonly omitidos: number;
}

/**
 * Trae el rango completo y reemplaza su copia. Si algo falla antes de tenerlo todo, la copia
 * anterior queda intacta. `principal` es el rango de siempre: solo él marca la copia como al día.
 */
export async function sincronizarFuente(
  deps: { fuente: FuenteDeEventos; copia: CopiaLocal; reloj: Reloj },
  rango: Rango,
  { principal }: { principal: boolean },
): Promise<Resultado<ResumenDeSincronizacion, FalloDeFuente>> {
  const { fuente, copia } = deps;
  const lectura = await fuente.leer(rango);
  if (!lectura.ok) {
    await copia.anotarFallo(fuente.origen, lectura.error);
    return lectura;
  }
  const { eventos, invalidos, ilegibles } = lectura.valor;
  await copia.reemplazar(fuente.origen, rango, eventos, ilegibles > 0 ? 'todo' : invalidos);
  const omitidos = invalidos.length + ilegibles;
  if (principal) await copia.anotarExito(fuente.origen, deps.reloj.ahora(), omitidos);
  return { ok: true, valor: { recibidos: eventos.length, omitidos } };
}

const FALLOS: readonly string[] = ['sin_conexion', 'clave_invalida', 'respuesta_invalida'];

/** El estado de cada sistema, también de los que no están conectados. */
export async function verFuentes(
  deps: { copia: CopiaLocal },
  conectadas: readonly OrigenExterno[],
): Promise<readonly EstadoDeFuente[]> {
  const guardados = new Map((await deps.copia.estados()).map((e) => [e.origen, e]));
  return ORIGENES.map((origen) => {
    const guardado = guardados.get(origen);
    return {
      origen,
      conectada: conectadas.includes(origen),
      actualizadaEn: guardado?.actualizadaEn?.toISOString() ?? null,
      fallo:
        guardado?.fallo && FALLOS.includes(guardado.fallo)
          ? (guardado.fallo as FalloDeFuente)
          : null,
      omitidos: guardado?.omitidos ?? 0,
    };
  });
}
