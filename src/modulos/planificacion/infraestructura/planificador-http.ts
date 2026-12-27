import 'server-only';
import { z } from 'zod';
import type { PlanificadorDeTareas } from '../aplicacion/puertos/planificador-de-tareas';
import type { Plan, ResultadoDePlanificar } from '../dominio/plan';

const ESPERA_MAXIMA = 10_000;

const conEvento = z.object({ evento: z.unknown() });
const conError = z.object({
  error: z.object({
    message: z.string().max(300),
    fields: z.record(z.string(), z.string().max(300)).optional(),
  }),
});

const rechazada = (motivo: string) => ({ tipo: 'rechazada' as const, motivo });

/** `PATCH /api/v1/tareas/{id}/planificacion` de Mis Tareas. */
export class PlanificadorHttp<Evento> implements PlanificadorDeTareas<Evento> {
  constructor(
    private readonly configuracion: {
      readonly url: string;
      readonly clave: string;
      /** Valida un evento recibido. `null` si no sirve. */
      readonly leer: (dato: unknown) => Evento | null;
      readonly esperaMaxima?: number;
    },
  ) {}

  /** Sin reintentos: quien espera es una persona, y ella decide si lo intenta otra vez. */
  async planificar(
    id: string,
    plan: Plan,
    modificadoEn: string,
  ): Promise<ResultadoDePlanificar<Evento>> {
    const { url, clave, leer, esperaMaxima = ESPERA_MAXIMA } = this.configuracion;
    let estado: number;
    let cuerpo: unknown;
    try {
      const respuesta = await fetch(
        `${url.replace(/\/+$/, '')}/api/v1/tareas/${encodeURIComponent(id)}/planificacion`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...plan, modificadoEn }),
          signal: AbortSignal.timeout(esperaMaxima),
          cache: 'no-store',
          // Una redirección podría llevar la clave a otro sitio
          redirect: 'error',
        },
      );
      estado = respuesta.status;
      const texto = await respuesta.text();
      try {
        cuerpo = JSON.parse(texto);
      } catch {
        cuerpo = null;
      }
    } catch {
      return rechazada('Mis Tareas no responde');
    }

    if (estado === 200 || estado === 409) {
      const evento = leer(conEvento.safeParse(cuerpo).data?.evento);
      if (evento) return { tipo: estado === 200 ? 'guardada' : 'conflicto', evento };
    }
    if (estado === 401 || estado === 403) return rechazada('Mis Tareas rechazó la clave');
    if (estado === 404) return rechazada('la tarea ya no existe en Mis Tareas');
    if (estado === 400) {
      const error = conError.safeParse(cuerpo).data?.error;
      if (error) return rechazada(Object.values(error.fields ?? {})[0] ?? error.message);
    }
    return rechazada('Mis Tareas dio una respuesta inesperada');
  }
}
