import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { EventoDeFuente } from '@/modulos/fuentes/aplicacion/puertos/fuente-de-eventos';
import { CopiaLocalDrizzle } from '@/modulos/fuentes/infraestructura/copia-local-drizzle';
import { tablaDeCopias } from '@/modulos/fuentes/infraestructura/copia.esquema';
import { leerEventoConEnlace } from '@/modulos/fuentes/infraestructura/http/contrato';
import { planificarTarea } from '../aplicacion/planificar-tarea';
import type { Plan } from '../dominio/plan';
import { PlanificadorHttp } from './planificador-http';

const VERSION = '2027-01-01T00:00:00.000Z';
const tarea = (extra = {}) => ({
  id: 'tarea-1',
  origen: 'mis-tareas',
  tipo: 'tarea',
  titulo: 'T',
  todoElDia: true,
  inicio: '2027-01-14',
  fin: '2027-01-14',
  zonaHoraria: 'America/Lima',
  estado: 'por_hacer',
  enlace: '/?tarea=1',
  modificadoEn: '2027-01-02T00:00:00Z',
  ...extra,
});

let responder: { estado: number; cuerpo: unknown; colgar?: boolean };
let recibida: { peticion: IncomingMessage; cuerpo: unknown } | null;
let servidor: Server;
let url: string;
const copia = () => new CopiaLocalDrizzle(baseDeDatos(), 'America/Lima');

const planificar = (plan: Plan, destino = url) =>
  planificarTarea(
    {
      planificador: new PlanificadorHttp({
        url: destino,
        clave: 'k'.repeat(64),
        leer: (d) => leerEventoConEnlace(d, 'mis-tareas', 'http://tareas.casa:3300'),
        esperaMaxima: 200,
      }),
      copiar: (e: EventoDeFuente) => copia().guardar(e),
    },
    { id: 'tarea-1', plan, modificadoEn: VERSION },
  );

beforeAll(async () => {
  servidor = createServer(async (peticion, respuesta) => {
    let texto = '';
    for await (const parte of peticion) texto += parte;
    recibida = { peticion, cuerpo: JSON.parse(texto) };
    if (responder.colgar) return;
    respuesta.writeHead(responder.estado).end(JSON.stringify(responder.cuerpo));
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  recibida = null;
  await baseDeDatos().delete(tablaDeCopias);
});
afterAll(async () => {
  servidor.closeAllConnections();
  await new Promise((listo) => servidor.close(listo));
  await cerrarBaseDeDatos();
});

describe('planificar una tarea', () => {
  it('envía solo lo que cambia, con la clave y la versión, y copia la respuesta', async () => {
    responder = { estado: 200, cuerpo: { evento: tarea() } };
    const r = await planificar({ dia: '2027-01-14', horaInicio: null });
    expect(recibida!.peticion.method).toBe('PATCH');
    expect(recibida!.peticion.url).toBe('/api/v1/tareas/tarea-1/planificacion');
    expect(recibida!.peticion.headers.authorization).toBe(`Bearer ${'k'.repeat(64)}`);
    expect(recibida!.cuerpo).toEqual({
      dia: '2027-01-14',
      horaInicio: null,
      modificadoEn: VERSION,
    });
    expect(r).toMatchObject({
      tipo: 'guardada',
      evento: { enlace: 'http://tareas.casa:3300/?tarea=1' },
    });
    expect(await copia().enRango('2027-01-14', '2027-01-14')).toHaveLength(1);
  });

  it('quitar el día la deja en la copia como «Sin día»', async () => {
    await copia().guardar(tarea({ modificadoEn: VERSION }) as EventoDeFuente);
    responder = { estado: 200, cuerpo: { evento: tarea({ inicio: null, fin: null }) } };
    await planificar({ dia: null });
    expect(await copia().sinDia()).toHaveLength(1);
    expect(await copia().enRango('2027-01-01', '2027-01-31')).toHaveLength(0);
  });

  it('un 409 devuelve y copia la versión actual', async () => {
    const evento = tarea({ inicio: '2027-01-20', fin: '2027-01-20' });
    responder = { estado: 409, cuerpo: { error: { code: 'conflict', message: 'x' }, evento } };
    expect(await planificar({ completada: true })).toMatchObject({
      tipo: 'conflicto',
      evento: { inicio: '2027-01-20' },
    });
    expect(await copia().enRango('2027-01-20', '2027-01-20')).toHaveLength(1);
  });

  it('la copia no retrocede a una versión anterior', async () => {
    await copia().guardar(
      tarea({ titulo: 'Nueva', modificadoEn: '2027-01-03T00:00:00.000Z' }) as EventoDeFuente,
    );
    await copia().guardar(
      tarea({ titulo: 'Vieja', modificadoEn: '2027-01-02T00:00:00.000Z' }) as EventoDeFuente,
    );
    const [guardada] = await copia().enRango('2027-01-14', '2027-01-14');
    expect(guardada!.titulo).toBe('Nueva');
  });

  it('cada rechazo dice por qué y no toca la copia', async () => {
    const casos: [number, unknown, string][] = [
      [401, {}, 'Mis Tareas rechazó la clave'],
      [404, {}, 'la tarea ya no existe en Mis Tareas'],
      [
        400,
        { error: { message: 'No es válida.', fields: { duracionMinutos: 'De 15 a 1440.' } } },
        'De 15 a 1440.',
      ],
      [500, {}, 'Mis Tareas dio una respuesta inesperada'],
      [200, { evento: tarea({ inicio: '2027-02-30' }) }, 'Mis Tareas dio una respuesta inesperada'],
    ];
    for (const [estado, cuerpo, motivo] of casos) {
      responder = { estado, cuerpo };
      expect(await planificar({ completada: true })).toEqual({ tipo: 'rechazada', motivo });
    }
    responder = { estado: 200, cuerpo: {}, colgar: true };
    const sinRespuesta = { tipo: 'rechazada', motivo: 'Mis Tareas no responde' };
    expect(await planificar({ completada: true })).toEqual(sinRespuesta);
    expect(await planificar({ completada: true }, 'http://127.0.0.1:9')).toEqual(sinRespuesta);
    expect(await copia().enRango('2027-01-01', '2027-12-31')).toHaveLength(0);
  });
});
