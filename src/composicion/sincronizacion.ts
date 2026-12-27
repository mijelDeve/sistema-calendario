import 'server-only';
import { entorno } from '@/compartido/infraestructura/entorno';
import { rangoHabitual, mesesDe, type Periodo } from '@/modulos/agenda/aplicacion/ver-agenda';
import { sincronizarFuente, verFuentes } from '@/modulos/fuentes/aplicacion/sincronizar-fuente';
import type {
  FuenteDeEventos,
  Rango,
} from '@/modulos/fuentes/aplicacion/puertos/fuente-de-eventos';
import type { OrigenExterno } from '@/modulos/fuentes';
import { FuenteHttp } from '@/modulos/fuentes/infraestructura/http/fuente-http';
import { copiaLocal, reloj } from './contenedor';

const CADA = 5 * 60_000;

/** Los sistemas con dirección y clave configuradas. */
export function sistemas() {
  const e = entorno();
  if (e.APP_DATOS_DE_EJEMPLO === 'si') return [];
  return [
    {
      origen: 'mis-tareas' as const,
      url: e.MIS_TAREAS_URL,
      clave: e.MIS_TAREAS_CLAVE,
      publica: e.MIS_TAREAS_URL_PUBLICA,
      conSinDia: true,
    },
    {
      origen: 'proyectos' as const,
      url: e.PROYECTOS_URL,
      clave: e.PROYECTOS_CLAVE,
      publica: e.PROYECTOS_URL_PUBLICA,
      conSinDia: false,
    },
  ].flatMap(({ origen, url, clave, publica, conSinDia }) =>
    url && clave ? [{ origen, url, clave, urlPublica: publica ?? url, conSinDia }] : [],
  );
}

const fuentes = (): FuenteDeEventos[] => sistemas().map((s) => new FuenteHttp(s));

/**
 * Lo que está en curso por fuente. Vive en `globalThis` porque Next.js puede cargar este archivo
 * más de una vez (arranque y acciones), y la regla es una sola sincronización por fuente.
 */
const global = globalThis as unknown as {
  __calendarioEnCurso?: Map<string, { rango: string; promesa: Promise<void> }>;
};
const enCurso = (global.__calendarioEnCurso ??= new Map());

/** Nunca lanza: los errores esperados quedan anotados y los demás, en el registro. */
function sincronizarUna(fuente: FuenteDeEventos, rango: Rango, principal: boolean): Promise<void> {
  const clave = `${rango.desde}/${rango.hasta}`;
  const actual = enCurso.get(fuente.origen);
  // El mismo rango ya se está pidiendo: basta con esperarlo
  if (actual?.rango === clave) return actual.promesa;
  const promesa = (actual?.promesa ?? Promise.resolve())
    .then(async () => {
      const r = await sincronizarFuente({ fuente, copia: copiaLocal(), reloj: reloj() }, rango, {
        principal,
      });
      if (!r.ok) console.warn(`[${fuente.origen}] Sin actualizar: ${r.error}`);
    })
    .catch((error: unknown) => console.error(`[${fuente.origen}] La sincronización falló:`, error))
    .finally(() => {
      if (enCurso.get(fuente.origen)?.promesa === promesa) enCurso.delete(fuente.origen);
    });
  enCurso.set(fuente.origen, { rango: clave, promesa });
  return promesa;
}

/** Si hay una sincronización en curso, hace algo cuando termine. */
export function alTerminarDeSincronizar(origen: OrigenExterno, hacer: () => Promise<void>) {
  void enCurso
    .get(origen)
    ?.promesa.then(hacer)
    .catch((error: unknown) => console.error(`[${origen}] No se pudo copiar un cambio:`, error));
}

/** El rango habitual de todas las fuentes y, si `periodo` queda fuera, también sus meses. */
export async function sincronizar(periodo?: Periodo): Promise<void> {
  const habitual = rangoHabitual(reloj());
  const fuera = periodo && (periodo.desde < habitual.desde || periodo.hasta > habitual.hasta);
  await Promise.all(
    fuentes().map(async (fuente) => {
      await sincronizarUna(fuente, habitual, true);
      if (fuera) await sincronizarUna(fuente, mesesDe(periodo), false);
    }),
  );
}

export const estadoDeLasFuentes = () =>
  verFuentes(
    { copia: copiaLocal() },
    fuentes().map((f) => f.origen),
  );

export function iniciarSincronizacionPeriodica() {
  if (fuentes().length === 0) {
    console.info('[calendario] Ningún sistema conectado: ver .env.example.');
    return;
  }
  void sincronizar();
  setInterval(() => void sincronizar(), CADA).unref();
}
