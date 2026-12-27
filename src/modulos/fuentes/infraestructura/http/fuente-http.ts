import 'server-only';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type {
  EventoDeFuente,
  FuenteDeEventos,
  Lectura,
  Rango,
} from '../../aplicacion/puertos/fuente-de-eventos';
import type { FalloDeFuente, OrigenExterno } from '../../dominio/estado-de-fuente';
import { enlaceSeguro, idLegible, leerEvento, pagina } from './contrato';

export interface ConfiguracionDeFuente {
  readonly origen: OrigenExterno;
  /** Dirección que usa el servidor. */
  readonly url: string;
  readonly clave: string;
  /** Dirección con la que la persona abre ese sistema: la única a la que se enlaza. */
  readonly urlPublica: string;
  /** Tiene tareas sin día (`?sinFecha=true`). */
  readonly conSinDia: boolean;
  readonly esperaMaxima?: number;
  readonly pausas?: readonly number[];
}

const ESPERA_MAXIMA = 10_000;
/** Pausas antes del segundo y del tercer intento. */
const PAUSAS = [500, 1500];
const PAGINAS_MAXIMAS = 100;

const dormir = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

/** Lee `GET /api/v1/eventos`, igual en todos los sistemas (CALENDARIO.md §6). */
export class FuenteHttp implements FuenteDeEventos {
  constructor(private readonly configuracion: ConfiguracionDeFuente) {}

  get origen() {
    return this.configuracion.origen;
  }

  async leer({ desde, hasta }: Rango): Promise<Resultado<Lectura, FalloDeFuente>> {
    const eventos = new Map<string, EventoDeFuente>();
    const invalidos = new Set<string>();
    let ilegibles = 0;

    const consultas: { parametros: Record<string, string>; tieneDia: boolean }[] = [
      { parametros: { desde, hasta }, tieneDia: true },
    ];
    if (this.configuracion.conSinDia)
      consultas.push({ parametros: { sinFecha: 'true' }, tieneDia: false });

    for (const { parametros, tieneDia } of consultas) {
      const datos = await this.todasLasPaginas(parametros);
      if (!datos.ok) return datos;
      for (const dato of datos.valor) {
        const evento = leerEvento(dato, this.origen, tieneDia);
        if (evento) {
          const { enlace, ...resto } = evento;
          const seguro = enlaceSeguro(enlace, this.configuracion.urlPublica);
          eventos.set(evento.id, { ...resto, ...(seguro && { enlace: seguro }) });
          continue;
        }
        const id = idLegible(dato);
        if (id === null) ilegibles++;
        else invalidos.add(id);
        console.warn(`[${this.origen}] Evento omitido por datos inválidos: ${id ?? 'sin id'}`);
      }
    }
    return exito({ eventos: [...eventos.values()], invalidos: [...invalidos], ilegibles });
  }

  private async todasLasPaginas(
    parametros: Record<string, string>,
  ): Promise<Resultado<unknown[], FalloDeFuente>> {
    const datos: unknown[] = [];
    const vistos = new Set<string>();
    let cursor: string | null = null;
    for (let i = 0; i < PAGINAS_MAXIMAS; i++) {
      const consulta: string = new URLSearchParams({
        ...parametros,
        ...(cursor && { cursor }),
      }).toString();
      const respuesta = await this.pedir(consulta);
      if (!respuesta.ok) return respuesta;
      const leida = pagina.safeParse(respuesta.valor);
      if (!leida.success) return fallo('respuesta_invalida');
      datos.push(...leida.data.eventos);
      cursor = leida.data.siguienteCursor;
      if (cursor === null) return exito(datos);
      if (vistos.has(cursor)) return fallo('respuesta_invalida');
      vistos.add(cursor);
    }
    return fallo('respuesta_invalida');
  }

  /** Reintenta solo lo que puede arreglarse solo: la red, el tiempo agotado, 429 y 5xx. */
  private async pedir(consulta: string): Promise<Resultado<unknown, FalloDeFuente>> {
    const { url, clave, esperaMaxima = ESPERA_MAXIMA, pausas = PAUSAS } = this.configuracion;
    for (let intento = 0; ; intento++) {
      try {
        const respuesta = await fetch(`${url.replace(/\/+$/, '')}/api/v1/eventos?${consulta}`, {
          headers: { Authorization: `Bearer ${clave}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(esperaMaxima),
          cache: 'no-store',
          // Una redirección podría llevar la clave a otro sitio
          redirect: 'error',
        });
        if (respuesta.ok) {
          const texto = await respuesta.text();
          try {
            return exito(JSON.parse(texto) as unknown);
          } catch {
            return fallo('respuesta_invalida');
          }
        }
        if (respuesta.status === 401 || respuesta.status === 403) return fallo('clave_invalida');
        if (respuesta.status !== 429 && respuesta.status < 500) return fallo('respuesta_invalida');
      } catch {
        // Sin red o tiempo agotado
      }
      const pausa = pausas[intento];
      if (pausa === undefined) return fallo('sin_conexion');
      await dormir(pausa);
    }
  }
}
