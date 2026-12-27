/** Un Mis Tareas mínimo para los e2e: responde el contrato con unas pocas tareas y las planifica. */
import { createServer, type IncomingMessage } from 'node:http';

const tarea = (id: string, titulo: string, inicio: string | null, fin = inicio, extra = {}) => ({
  id: `tarea-${id}`,
  origen: 'mis-tareas',
  tipo: 'tarea',
  titulo,
  todoElDia: inicio === null || !inicio.includes('T'),
  inicio,
  fin,
  zonaHoraria: 'America/Lima',
  estado: 'por_hacer',
  enlace: `/?tarea=${id}`,
  modificadoEn: '2027-01-01T00:00:00Z',
  ...extra,
});

type Tarea = ReturnType<typeof tarea>;

const CON_DIA = [
  tarea('1', 'Tarea real de hoy', '2027-01-06T20:00:00Z', '2027-01-06T21:00:00Z', {
    proyecto: { id: 'p-1', nombre: 'Proyecto real', color: '#3b6e8f' },
    fechaLimite: '2027-01-08',
  }),
  tarea('2', '<img src=x onerror=alert(1)>', '2027-01-07'),
  tarea('3', 'Atrasada real', '2027-01-04'),
  tarea('4', 'Datos inválidos', '2027-02-30'),
  tarea('5', 'Tarea lejana', '2027-09-15'),
  // Para planificacion.spec.ts: cada prueba cambia solo las suyas
  tarea('mover', 'Mover con mouse', '2027-01-19T15:00:00Z', '2027-01-19T16:00:00Z', {
    fechaLimite: '2027-01-19',
  }),
  tarea('completar', 'Completar en la semana', '2027-01-20T15:00:00Z', '2027-01-20T16:00:00Z'),
  tarea('conflicto', 'Cambió en otro lado', '2027-01-21T15:00:00Z', '2027-01-21T16:00:00Z'),
  tarea('rechazo', 'Siempre rechazada', '2027-01-22T15:00:00Z', '2027-01-22T16:00:00Z'),
  tarea('lenta', 'Tarda en guardar', '2027-01-18T15:00:00Z', '2027-01-18T16:00:00Z'),
  tarea('panel', 'Cambiar con el panel', '2027-01-25'),
  // Un mes con 500 eventos, para medir (rapidez.spec.ts)
  ...Array.from({ length: 500 }, (_, i) => {
    const dia = `2027-06-${String((i % 30) + 1).padStart(2, '0')}`;
    const hora = 13 + (Math.floor(i / 30) % 10);
    return tarea(`mes-${i}`, `Carga ${i}`, `${dia}T${hora}:00:00Z`, `${dia}T${hora}:45:00Z`);
  }),
];
const SIN_DIA = [tarea('6', 'Sin día real', null), tarea('planear', 'Planear con mouse', null)];

let version = 0;
const nuevaVersion = () => new Date(Date.UTC(2027, 0, 2) + ++version).toISOString();
const existe = (t: Tarea | undefined): t is Tarea => t !== undefined;

async function planificar(id: string, peticion: IncomingMessage) {
  const todas = [...CON_DIA, ...SIN_DIA];
  const t = todas.find((x) => x.id === id);
  let texto = '';
  for await (const parte of peticion) texto += parte;
  const plan = JSON.parse(texto);
  if (!existe(t)) return { estado: 404, cuerpo: {} };
  if (id === 'tarea-rechazo') return { estado: 500, cuerpo: {} };
  if (id === 'tarea-lenta') await new Promise((listo) => setTimeout(listo, 1500));
  if (id === 'tarea-conflicto' && t.modificadoEn === '2027-01-01T00:00:00Z')
    Object.assign(t, {
      inicio: '2027-01-21T20:00:00Z',
      fin: '2027-01-21T21:00:00Z',
      modificadoEn: nuevaVersion(),
    });
  if (Date.parse(plan.modificadoEn) !== Date.parse(t.modificadoEn))
    return { estado: 409, cuerpo: { error: { code: 'conflict', message: '' }, evento: t } };
  if (plan.completada !== undefined) t.estado = plan.completada ? 'hecha' : 'por_hacer';
  if (plan.dia === null) Object.assign(t, { inicio: null, fin: null, todoElDia: true });
  else if (plan.dia && plan.horaInicio) {
    const inicio = new Date(`${plan.dia}T${plan.horaInicio}:00-05:00`);
    const fin = new Date(inicio.getTime() + (plan.duracionMinutos ?? 60) * 60_000);
    Object.assign(t, {
      todoElDia: false,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
    });
  } else if (plan.dia) Object.assign(t, { inicio: plan.dia, fin: plan.dia, todoElDia: true });
  t.modificadoEn = nuevaVersion();
  return { estado: 200, cuerpo: { evento: t } };
}

createServer(async (peticion, respuesta) => {
  const url = new URL(peticion.url ?? '/', 'http://x');
  const responder = (estado: number, cuerpo: unknown) =>
    respuesta.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo));
  if (url.pathname === '/listo') return responder(200, {});
  if (peticion.headers.authorization !== `Bearer ${'k'.repeat(64)}`) return responder(401, {});
  const id = /^\/api\/v1\/tareas\/([^/]+)\/planificacion$/.exec(url.pathname)?.[1];
  if (id && peticion.method === 'PATCH') {
    const { estado, cuerpo } = await planificar(id, peticion);
    return responder(estado, cuerpo);
  }
  const [desde, hasta] = [url.searchParams.get('desde') ?? '', url.searchParams.get('hasta') ?? ''];
  const eventos = url.searchParams.has('sinFecha')
    ? [...CON_DIA, ...SIN_DIA].filter((t) => t.inicio === null)
    : [...CON_DIA, ...SIN_DIA].filter((t) => {
        const dia = t.inicio?.slice(0, 10);
        return dia !== undefined && dia >= desde && dia <= hasta;
      });
  responder(200, { eventos, siguienteCursor: null });
}).listen(Number(process.env.PORT), '127.0.0.1');
