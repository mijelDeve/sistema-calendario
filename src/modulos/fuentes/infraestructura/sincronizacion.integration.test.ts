import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reloj } from '@/compartido/dominio/reloj';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { sincronizarFuente, verFuentes } from '../aplicacion/sincronizar-fuente';
import type { OrigenExterno } from '../dominio/estado-de-fuente';
import { CopiaLocalDrizzle } from './copia-local-drizzle';
import { FuenteHttp } from './http/fuente-http';

const LIMA = 'America/Lima';
const CLAVE = 'k'.repeat(64);
const enero = { desde: '2027-01-01', hasta: '2027-01-31' };
const febrero = { desde: '2027-02-01', hasta: '2027-02-28' };
let ahora = new Date('2027-01-06T16:00:00Z');
const reloj: Reloj = { ahora: () => ahora, zonaHoraria: LIMA };

type Respuesta = { estado?: number; cuerpo?: unknown; texto?: string; colgar?: boolean };
/** Qué responde el servidor falso a cada consulta. */
let responder: (consulta: URLSearchParams, intento: number) => Respuesta;
let peticiones: string[];
let servidor: Server;
let url: string;

const pagina = (eventos: unknown[], siguienteCursor: string | null = null): Respuesta => ({
  cuerpo: { eventos, siguienteCursor },
});
const tarea = (id: string, dia: string | null, extra = {}) => ({
  id,
  origen: 'mis-tareas',
  tipo: 'tarea',
  titulo: `T ${id}`,
  todoElDia: true,
  inicio: dia,
  fin: dia,
  zonaHoraria: LIMA,
  estado: 'por_hacer',
  modificadoEn: '2027-01-01T00:00:00Z',
  ...extra,
});
/** Lo habitual: unas tareas con día y otras sin día, filtradas por el rango pedido. */
const datos =
  (...tareas: ReturnType<typeof tarea>[]) =>
  (consulta: URLSearchParams) =>
    pagina(
      tareas.filter((t) =>
        consulta.has('sinFecha')
          ? t.inicio === null
          : t.inicio !== null &&
            t.inicio >= consulta.get('desde')! &&
            t.inicio <= consulta.get('hasta')!,
      ),
    );

beforeAll(async () => {
  servidor = createServer((peticion, respuesta) => {
    const consulta = new URL(peticion.url!, 'http://x').searchParams;
    peticiones.push(consulta.toString());
    if (peticion.headers.authorization !== `Bearer ${CLAVE}`) {
      respuesta.writeHead(401).end('{}');
      return;
    }
    const r = responder(consulta, peticiones.length);
    if (r.colgar) return;
    respuesta.writeHead(r.estado ?? 200).end(r.texto ?? JSON.stringify(r.cuerpo ?? {}));
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(async () => {
  servidor.closeAllConnections();
  await new Promise((listo) => servidor.close(listo));
  await cerrarBaseDeDatos();
});
beforeEach(async () => {
  peticiones = [];
  ahora = new Date('2027-01-06T16:00:00Z');
  await baseDeDatos().execute(sql`truncate eventos_copiados, fuentes`);
});

const copia = () => new CopiaLocalDrizzle(baseDeDatos(), LIMA);
const sincronizar = (rango = enero, opciones: { origen?: OrigenExterno; clave?: string } = {}) =>
  sincronizarFuente(
    {
      fuente: new FuenteHttp({
        origen: opciones.origen ?? 'mis-tareas',
        url,
        clave: opciones.clave ?? CLAVE,
        urlPublica: 'http://mis-tareas.vpn:3300',
        conSinDia: opciones.origen !== 'proyectos',
        esperaMaxima: 150,
        pausas: [5, 5],
      }),
      copia: copia(),
      reloj,
    },
    rango,
    { principal: true },
  );
const ids = async ({ desde, hasta } = enero) =>
  (await copia().enRango(desde, hasta)).map((e) => e.id).sort();
const sinDia = async () => (await copia().sinDia()).map((e) => e.id).sort();
const estado = async () => (await verFuentes({ copia: copia() }, ['mis-tareas']))[0]!;

describe('sincronización', () => {
  it('copia el rango y las tareas sin día; repetirla no duplica', async () => {
    responder = datos(tarea('a', '2027-01-01'), tarea('b', '2027-01-31'), tarea('c', null));
    for (let i = 0; i < 2; i++)
      expect(await sincronizar()).toEqual({ ok: true, valor: { recibidos: 3, omitidos: 0 } });
    expect(await ids()).toEqual(['a', 'b']);
    expect(await sinDia()).toEqual(['c']);
    expect(await estado()).toMatchObject({
      actualizadaEn: '2027-01-06T16:00:00.000Z',
      fallo: null,
    });
  });

  it('quita lo eliminado y sigue a lo que cambia de mes o pierde su día', async () => {
    responder = datos(tarea('a', '2027-01-05'), tarea('b', '2027-01-06'), tarea('c', '2027-01-07'));
    await sincronizar();
    responder = datos(tarea('b', '2027-02-10'), tarea('c', null));
    await sincronizar();
    expect(await ids()).toEqual([]);
    expect(await sinDia()).toEqual(['c']);
    await sincronizar(febrero);
    expect(await ids(febrero)).toEqual(['b']);
    // Sincronizar enero no toca lo de febrero
    await sincronizar(enero);
    expect(await ids(febrero)).toEqual(['b']);
  });

  it('una falla a mitad de camino deja la copia anterior intacta', async () => {
    responder = datos(tarea('a', '2027-01-05'), tarea('b', null));
    await sincronizar();
    ahora = new Date('2027-01-06T17:00:00Z');
    const primera = (r: Respuesta) => (c: URLSearchParams) =>
      c.has('cursor') ? r : pagina([tarea('z', '2027-01-09')], 'c1');
    const casos: [Respuesta, string][] = [
      [{ estado: 500 }, 'sin_conexion'],
      [{ colgar: true }, 'sin_conexion'],
      [{ texto: '<html>' }, 'respuesta_invalida'],
      [{ cuerpo: { eventos: 'x' } }, 'respuesta_invalida'],
      [{ estado: 404 }, 'respuesta_invalida'],
      // El mismo cursor una y otra vez
      [pagina([], 'c1'), 'respuesta_invalida'],
    ];
    for (const [respuesta, fallo] of casos) {
      responder = primera(respuesta);
      expect(await sincronizar()).toEqual({ ok: false, error: fallo });
      expect(await ids()).toEqual(['a']);
      expect(await sinDia()).toEqual(['b']);
      // Sigue diciendo de cuándo son los datos que se ven
      expect(await estado()).toMatchObject({ actualizadaEn: '2027-01-06T16:00:00.000Z', fallo });
    }
  });

  it('también si falla la lista de tareas sin día', async () => {
    responder = datos(tarea('a', '2027-01-05'));
    await sincronizar();
    responder = (c) => (c.has('sinFecha') ? { estado: 503 } : pagina([]));
    expect((await sincronizar()).ok).toBe(false);
    expect(await ids()).toEqual(['a']);
  });

  it('reintenta una falla pasajera, pero no una clave rechazada', async () => {
    responder = (c, intento) =>
      intento < 3 ? { estado: 503 } : datos(tarea('a', '2027-01-05'))(c);
    expect((await sincronizar()).ok).toBe(true);
    peticiones = [];
    expect(await sincronizar(enero, { clave: 'x'.repeat(64) })).toEqual({
      ok: false,
      error: 'clave_invalida',
    });
    expect(peticiones).toHaveLength(1);
    expect(await ids()).toEqual(['a']);
  });

  it('junta todas las páginas', async () => {
    responder = (c) => {
      if (c.has('sinFecha')) return pagina([]);
      return c.get('cursor') === 'c1'
        ? pagina([tarea('b', '2027-01-06')])
        : pagina([tarea('a', '2027-01-05')], 'c1');
    };
    await sincronizar();
    expect(await ids()).toEqual(['a', 'b']);
  });

  it('omite y cuenta un evento inválido sin borrar su copia ni frenar al resto', async () => {
    responder = datos(tarea('a', '2027-01-05'), tarea('b', '2027-01-06'));
    await sincronizar();
    const malo = tarea('a', '2027-01-05', { titulo: '' });
    responder = datos(malo, tarea('c', '2027-01-07'));
    expect(await sincronizar()).toMatchObject({ valor: { recibidos: 1, omitidos: 1 } });
    expect(await ids()).toEqual(['a', 'c']);
    expect((await estado()).omitidos).toBe(1);

    // Sin id no se sabe cuál es: no se quita nada
    responder = datos(tarea('', '2027-01-05'));
    await sincronizar();
    expect(await ids()).toEqual(['a', 'c']);
  });

  it('las fuentes no se pisan aunque repitan un id', async () => {
    responder = datos(tarea('a', '2027-01-05'));
    await sincronizar();
    responder = () => pagina([{ ...tarea('a', '2027-01-05'), origen: 'proyectos', tipo: 'hito' }]);
    await sincronizar(enero, { origen: 'proyectos' });
    expect(await ids()).toEqual(['a', 'a']);
    responder = () => pagina([]);
    await sincronizar(enero, { origen: 'proyectos' });
    expect(await ids()).toEqual(['a']);
  });

  it('una reunión que pasa la medianoche está en los dos meses, según la hora de Lima', async () => {
    const reunion = {
      ...tarea('r', null),
      origen: 'proyectos',
      tipo: 'reunion',
      todoElDia: false,
      estado: 'programada',
      // 31 de enero, 23:00 a 01:00 en Lima
      inicio: '2027-02-01T04:00:00Z',
      fin: '2027-02-01T06:00:00Z',
    };
    responder = () => pagina([reunion]);
    await sincronizar(enero, { origen: 'proyectos' });
    expect(await ids(enero)).toEqual(['r']);
    expect(await ids(febrero)).toEqual(['r']);
  });

  it('guarda el enlace completo y descarta el que lleva a otro sitio', async () => {
    responder = datos(
      tarea('a', '2027-01-05', { enlace: '/?tarea=1' }),
      tarea('b', '2027-01-05', { enlace: 'https://otro.example/' }),
    );
    await sincronizar();
    const enlaces = (await copia().enRango(enero.desde, enero.hasta)).map((e) => e.enlace);
    expect(enlaces.sort()).toEqual(['http://mis-tareas.vpn:3300/?tarea=1', undefined]);
  });
});
