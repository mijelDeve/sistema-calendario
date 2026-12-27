import { diaDe, type Dia } from '@/compartido/dominio/fechas';
import { elegirTema } from '@/compartido/interfaz/tema';
import { tieneFecha, type Evento } from '../dominio/evento';
import { NOMBRE_DE_ORIGEN } from './formato';
import { claveDeGrupo, nombreDeGrupo, type Grupo } from './grupos';
import type { Orden } from './menu-de-comandos';
import type { Filtros } from './use-filtros';
import { nombreDeVista, type Vista } from './vistas';

const ATAJO_DE: Partial<Record<Vista, string>> = {
  dia: 'D',
  '3': '3',
  semana: 'S',
  mes: 'M',
  agenda: 'A',
};

/** Todo lo que se puede pedir por su nombre en el menú de comandos. */
export function ordenesDe(a: {
  escritorio: boolean;
  filtros: Filtros;
  grupos: readonly Grupo[];
  crear: () => void;
  irAHoy: () => void;
  verVista: (vista: Vista) => void;
  /** Ausente con datos de ejemplo. */
  actualizar?: () => void;
  verAtajos: () => void;
  irAAjustes: () => void;
}): Orden[] {
  const { filtros } = a;
  const vistas: Vista[] = a.escritorio
    ? ['dia', '3', 'semana', 'mes', 'agenda']
    : ['dia', '3', 'mes'];
  return [
    { nombre: 'Crear evento', atajo: 'C', tambien: 'nuevo', hacer: a.crear },
    { nombre: 'Ir a hoy', atajo: 'H', hacer: a.irAHoy },
    ...vistas.map((v) => ({
      nombre: `Ver ${nombreDeVista(v).toLowerCase()}`,
      tambien: 'vista',
      atajo: ATAJO_DE[v],
      hacer: () => a.verVista(v),
    })),
    {
      nombre: filtros.conHechas ? 'Ocultar tareas hechas' : 'Mostrar tareas hechas',
      tambien: 'filtro completadas',
      hacer: filtros.alternarHechas,
    },
    {
      nombre: filtros.conCanceladas ? 'Ocultar canceladas' : 'Mostrar canceladas',
      tambien: 'filtro',
      hacer: filtros.alternarCanceladas,
    },
    ...a.grupos.map((g) => {
      const clave = claveDeGrupo(g);
      const verbo = filtros.ocultos.has(clave) ? 'Mostrar' : 'Ocultar';
      const sistema = g.origen === 'calendario' ? '' : ` de ${NOMBRE_DE_ORIGEN[g.origen]}`;
      return {
        nombre: `${verbo} ${nombreDeGrupo(g)}${sistema}`,
        tambien: 'filtro proyecto',
        hacer: () => filtros.alternarGrupo(clave),
      };
    }),
    { nombre: 'Tema claro', tambien: 'apariencia', hacer: () => elegirTema('claro') },
    { nombre: 'Tema oscuro', tambien: 'apariencia', hacer: () => elegirTema('oscuro') },
    { nombre: 'Tema como el sistema', tambien: 'apariencia', hacer: () => elegirTema('sistema') },
    ...(a.actualizar
      ? [{ nombre: 'Actualizar', tambien: 'conexiones sincronizar', hacer: a.actualizar }]
      : []),
    { nombre: 'Atajos de teclado', atajo: '?', tambien: 'ayuda', hacer: a.verAtajos },
    { nombre: 'Ajustes', tambien: 'preferencias', hacer: a.irAAjustes },
  ];
}

/** Primero lo que viene, luego lo más reciente. De una serie, solo la fecha que sigue. */
export function paraBuscar(eventos: readonly Evento[], hoy: Dia, zona: string): Evento[] {
  const conDia = eventos.map((e) => ({
    e,
    dia: !tieneFecha(e) ? hoy : e.todoElDia ? e.inicio : diaDe(e.inicio, zona),
  }));
  const series = new Set<string>();
  return [
    ...conDia.filter((x) => x.dia >= hoy).sort((a, b) => a.dia.localeCompare(b.dia)),
    ...conDia.filter((x) => x.dia < hoy).sort((a, b) => b.dia.localeCompare(a.dia)),
  ]
    .map((x) => x.e)
    .filter(({ propio }) => {
      if (!propio) return true;
      if (series.has(propio.id)) return false;
      series.add(propio.id);
      return true;
    });
}
