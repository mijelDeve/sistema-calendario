import 'server-only';
import { z } from 'zod';

/** Una variable vacía (`MIS_TAREAS_URL=`) cuenta como no definida. */
const opcional = <T extends z.ZodType>(tipo: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), tipo.optional());
const direccion = opcional(
  z.url({ protocol: /^https?$/, error: 'Debe ser una URL http o https.' }),
);
const clave = opcional(z.string().min(32, 'La clave es demasiado corta.'));

const esquema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'DATABASE_URL debe ser una URL de PostgreSQL.',
  }),
  APP_TIMEZONE: z
    .string()
    .default('America/Lima')
    .refine((zona) => {
      try {
        new Intl.DateTimeFormat('es', { timeZone: zona });
        return true;
      } catch {
        return false;
      }
    }, 'APP_TIMEZONE debe ser una zona IANA, como America/Lima.'),
  // Sistemas conectados: sin URL y clave, esa fuente queda sin conectar
  MIS_TAREAS_URL: direccion,
  MIS_TAREAS_CLAVE: clave,
  /** Con la que se abre desde el navegador. Si falta, se usa la misma URL. */
  MIS_TAREAS_URL_PUBLICA: direccion,
  PROYECTOS_URL: direccion,
  PROYECTOS_CLAVE: clave,
  PROYECTOS_URL_PUBLICA: direccion,
  /** Muestra datos inventados en lugar de los sistemas conectados. */
  APP_DATOS_DE_EJEMPLO: opcional(z.enum(['si', 'no'])),
  /** Solo para los e2e: detiene el reloj en ese instante. */
  APP_AHORA_DE_PRUEBA: z.iso.datetime().optional(),
});

export type Entorno = z.infer<typeof esquema>;

let cache: Entorno | undefined;

/** Variables de entorno validadas. Se leen al usarlas, no al compilar. */
export function entorno(): Entorno {
  if (!cache) {
    const resultado = esquema.safeParse(process.env);
    if (!resultado.success) {
      throw new Error(`Configuración inválida:\n${z.prettifyError(resultado.error)}`);
    }
    cache = resultado.data;
  }
  return cache;
}
