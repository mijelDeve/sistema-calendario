/** Un Mis Tareas mínimo para los e2e: responde el contrato con unas pocas tareas fijas. */
import { createServer } from 'node:http';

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

const CON_DIA = [
  tarea('1', 'Tarea real de hoy', '2027-01-06T20:00:00Z', '2027-01-06T21:00:00Z', {
    proyecto: { id: 'p-1', nombre: 'Proyecto real', color: '#3b6e8f' },
    fechaLimite: '2027-01-08',
  }),
  tarea('2', '<img src=x onerror=alert(1)>', '2027-01-07'),
  tarea('3', 'Atrasada real', '2027-01-04'),
  tarea('4', 'Datos inválidos', '2027-02-30'),
  tarea('5', 'Tarea lejana', '2027-09-15'),
];

createServer((peticion, respuesta) => {
  const url = new URL(peticion.url ?? '/', 'http://x');
  const responder = (estado: number, cuerpo: unknown) =>
    respuesta.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo));
  if (url.pathname === '/listo') return responder(200, {});
  if (peticion.headers.authorization !== `Bearer ${'k'.repeat(64)}`) return responder(401, {});
  const [desde, hasta] = [url.searchParams.get('desde') ?? '', url.searchParams.get('hasta') ?? ''];
  const eventos = url.searchParams.has('sinFecha')
    ? [tarea('6', 'Sin día real', null)]
    : CON_DIA.filter((t) => t.inicio!.slice(0, 10) >= desde && t.inicio!.slice(0, 10) <= hasta);
  responder(200, { eventos, siguienteCursor: null });
}).listen(Number(process.env.PORT), '127.0.0.1');
