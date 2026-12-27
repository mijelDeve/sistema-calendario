import 'server-only';
import type { EventoDeFuente } from '@/modulos/fuentes/aplicacion/puertos/fuente-de-eventos';
import { leerEventoConEnlace } from '@/modulos/fuentes/infraestructura/http/contrato';
import type { Plan, ResultadoDePlanificar } from '@/modulos/planificacion';
import { planificarTarea } from '@/modulos/planificacion/aplicacion/planificar-tarea';
import { PlanificadorHttp } from '@/modulos/planificacion/infraestructura/planificador-http';
import { copiaLocal } from './contenedor';
import { alTerminarDeSincronizar, sistemas } from './sincronizacion';

export async function planificar(cambio: {
  id: string;
  plan: Plan;
  modificadoEn: string;
}): Promise<ResultadoDePlanificar<EventoDeFuente>> {
  const misTareas = sistemas().find((s) => s.origen === 'mis-tareas');
  if (!misTareas) return { tipo: 'rechazada', motivo: 'Mis Tareas no está conectado' };
  const planificador = new PlanificadorHttp({
    url: misTareas.url,
    clave: misTareas.clave,
    leer: (dato) => leerEventoConEnlace(dato, 'mis-tareas', misTareas.urlPublica),
  });
  const copiar = async (evento: EventoDeFuente) => {
    await copiaLocal().guardar(evento);
    // Una sincronización que leyó antes del cambio lo pisaría al terminar
    alTerminarDeSincronizar('mis-tareas', () => copiaLocal().guardar(evento));
  };
  return planificarTarea({ planificador, copiar }, cambio);
}
