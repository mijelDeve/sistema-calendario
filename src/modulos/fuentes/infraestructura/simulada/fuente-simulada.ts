import { diaDe, instanteDe, lunesDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import type { Reloj } from '@/compartido/dominio/reloj';
import type { EventoDeFuente } from '../../aplicacion/puertos/fuente-de-eventos';

const WEB = { id: 'p-12', nombre: 'Web Cliente X', color: '#17766B' };
const APP = { id: 'p-15', nombre: 'App de reservas', color: '#A8482A' };
const MARCA = { id: 'p-18', nombre: 'Marca Norte', color: '#E3B7F2' };
const ENLACE = { 'mis-tareas': 'http://127.0.0.1:3300/', proyectos: 'http://127.0.0.1:3400/' };

/** Horas como `9.5` = 09:30. `dia` es 0 para el lunes de esta semana. */
type Ejemplo = Pick<EventoDeFuente, 'tipo' | 'titulo' | 'proyecto'> & {
  dia: number | null;
  horas?: [number, number];
  dias?: number;
  hecha?: boolean;
};

/** Datos de ejemplo alrededor de hoy, para desarrollo y pruebas (etapa 1). */
const EJEMPLOS: Ejemplo[] = [
  { tipo: 'reunion', titulo: 'Planificación semanal', proyecto: WEB, dia: 0, horas: [9, 10] },
  {
    tipo: 'tarea',
    titulo: 'Armar presupuesto',
    proyecto: APP,
    dia: 0,
    horas: [10.5, 12],
    hecha: true,
  },
  { tipo: 'tarea', titulo: 'Revisar contrato', proyecto: APP, dia: -3 },
  {
    tipo: 'tarea',
    titulo: 'Maquetar portada',
    proyecto: WEB,
    dia: 1,
    horas: [9, 11.5],
    hecha: true,
  },
  { tipo: 'personal', titulo: 'Dentista', dia: 1, horas: [15, 16] },
  { tipo: 'entrega', titulo: 'Entrega de portada', proyecto: WEB, dia: 2 },
  { tipo: 'tarea', titulo: 'Enviar propuesta', proyecto: APP, dia: 2 },
  { tipo: 'tarea', titulo: 'Responder correos', dia: 2, horas: [9, 9.75], hecha: true },
  {
    tipo: 'reunion',
    titulo: 'Revisión de avance con el cliente',
    proyecto: WEB,
    dia: 2,
    horas: [12, 13],
  },
  { tipo: 'reunion', titulo: 'Llamada con soporte', proyecto: APP, dia: 2, horas: [12.5, 13.5] },
  { tipo: 'tarea', titulo: 'Preparar demo', proyecto: APP, dia: 2, horas: [15, 16.5] },
  { tipo: 'hito', titulo: 'Versión de prueba lista', proyecto: APP, dia: 3 },
  { tipo: 'reunion', titulo: 'Diseño de pantallas', proyecto: APP, dia: 3, horas: [10, 11] },
  { tipo: 'tarea', titulo: 'Escribir textos del sitio', proyecto: WEB, dia: 3, horas: [11, 13] },
  { tipo: 'cobro', titulo: 'Cobro: segunda cuota', proyecto: WEB, dia: 4 },
  { tipo: 'tarea', titulo: 'Publicar cambios', proyecto: WEB, dia: 4, horas: [16, 17] },
  { tipo: 'personal', titulo: 'Almuerzo familiar', dia: 5, horas: [13, 15.5] },
  {
    tipo: 'reunion',
    titulo: 'Cierre con el equipo de Asia',
    proyecto: MARCA,
    dia: 7,
    horas: [23, 25],
  },
  { tipo: 'personal', titulo: 'Viaje a Arequipa', dia: 9, dias: 3 },
  {
    tipo: 'tarea',
    titulo: 'Comparar proveedores de hospedaje y escribir la recomendación final para el cliente',
    proyecto: MARCA,
    dia: 8,
  },
  { tipo: 'tarea', titulo: 'Ordenar facturas', dia: null },
  { tipo: 'tarea', titulo: 'Elegir tipografías', proyecto: WEB, dia: null },
];

function crear(e: Ejemplo, i: number, lunes: Dia, zona: string): EventoDeFuente {
  const origen =
    e.tipo === 'tarea' ? 'mis-tareas' : e.tipo === 'personal' ? 'calendario' : 'proyectos';
  const dia = e.dia === null ? null : sumarDias(lunes, e.dia);
  const [inicio, fin] =
    dia === null
      ? [null, null]
      : e.horas
        ? e.horas.map((h) => instanteDe(dia, h * 60, zona))
        : [dia, sumarDias(dia, (e.dias ?? 1) - 1)];
  return {
    id: `${e.tipo}-${i + 1}`,
    origen,
    tipo: e.tipo,
    titulo: e.titulo,
    todoElDia: !e.horas,
    inicio: inicio!,
    fin: fin!,
    zonaHoraria: zona,
    estado: e.tipo !== 'tarea' ? 'programada' : e.hecha ? 'hecha' : 'por_hacer',
    ...(e.proyecto && { proyecto: e.proyecto }),
    ...(origen !== 'calendario' && { enlace: ENLACE[origen] }),
    modificadoEn: instanteDe(lunes, 0, zona),
  };
}

export class FuenteSimulada {
  constructor(private readonly reloj: Reloj) {}

  private todos() {
    const zona = this.reloj.zonaHoraria;
    const lunes = lunesDe(diaDe(this.reloj.ahora(), zona));
    return EJEMPLOS.map((e, i) => crear(e, i, lunes, zona));
  }

  /** Puede devolver de más: el caso de uso recorta el rango. */
  async enRango() {
    return this.todos().filter((e) => e.inicio !== null);
  }

  async sinDia() {
    return this.todos().filter((e) => e.inicio === null);
  }
}
