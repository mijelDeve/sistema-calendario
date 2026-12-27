'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { pedirPlan, planDeLugar, type Plan } from '@/modulos/planificacion';
import { claveDe, diasQueToca, estaHecha, type Evento } from '../dominio/evento';
import { completarTarea, moverEvento, quitarDia, type Lugar } from '../dominio/mover-evento';
import { diaYNumero, lugarDe } from './formato';
import type { Historial } from './use-historial';

interface Cambio {
  /** Lo que la persona hizo y todavía se está guardando. */
  readonly provisional?: Evento;
  /** Lo último que respondió Mis Tareas, hasta que llegue en una lectura posterior. */
  readonly confirmado?: { readonly evento: Evento; readonly en: number };
}

interface Cola {
  turno: Promise<unknown>;
  pendientes: number;
  /** Cambia cuando algo falla: lo que esperaba detrás partía de un estado que no existió. */
  tanda: number;
}

/** Lo que llegó del servidor y el momento en que se pidió. */
interface Recibidos {
  readonly eventos: readonly Evento[];
  readonly pedidoEn: number;
}

/** ¿Una lectura ya incluye lo confirmado? */
function yaLlego({ evento, en }: NonNullable<Cambio['confirmado']>, recibidos: Recibidos) {
  const clave = claveDe(evento);
  const recibido = recibidos.eventos.find((e) => claveDe(e) === clave);
  return recibido
    ? (recibido.modificadoEn ?? '') >= (evento.modificadoEn ?? '')
    : recibidos.pedidoEn > en;
}

/**
 * Los eventos de los otros sistemas. Los cambios de una tarea se ven al instante, se guardan en
 * Mis Tareas uno tras otro y se pueden deshacer; si no se aceptan, la tarea vuelve a su lugar.
 * Con datos de ejemplo no se guarda nada: los cambios viven aquí y se pierden al recargar.
 */
export function useEventos(
  recibidos: Recibidos,
  zona: string,
  { registrar }: Historial,
  { deEjemplo, alFallar }: { deEjemplo: boolean; alFallar: () => void },
) {
  const [cambios, setCambios] = useState<ReadonlyMap<string, Cambio>>(new Map());
  const [anteriores, setAnteriores] = useState(recibidos.eventos);
  const colas = useRef(new Map<string, Cola>());
  /** La última versión que respondió Mis Tareas, por tarea. */
  const versiones = useRef(new Map<string, string>());

  if (anteriores !== recibidos.eventos) {
    setAnteriores(recibidos.eventos);
    setCambios((antes) => {
      const quedan = new Map<string, Cambio>();
      for (const [clave, { provisional, confirmado }] of antes) {
        const vigente = confirmado && !yaLlego(confirmado, recibidos) ? confirmado : undefined;
        if (provisional || vigente) quedan.set(clave, { provisional, confirmado: vigente });
      }
      return quedan;
    });
  }

  const eventos = useMemo(() => {
    const porClave = new Map(recibidos.eventos.map((e) => [claveDe(e), e]));
    for (const [clave, { provisional, confirmado }] of cambios) {
      const evento = provisional ?? confirmado?.evento;
      if (evento) porClave.set(clave, evento);
    }
    return [...porClave.values()];
  }, [recibidos.eventos, cambios]);

  /** `true` si quedó guardado. Si no, ya avisó por qué. */
  const guardar = useCallback(
    async (despues: Evento, plan: Plan): Promise<boolean> => {
      const clave = claveDe(despues);
      setCambios((antes) =>
        new Map(antes).set(clave, { ...antes.get(clave), provisional: despues }),
      );
      if (deEjemplo) return true;

      const cola = colas.current.get(clave) ?? {
        turno: Promise.resolve(),
        pendientes: 0,
        tanda: 0,
      };
      colas.current.set(clave, cola);
      const { tanda } = cola;
      cola.pendientes++;
      const envio = cola.turno.then(async () => {
        if (cola.tanda !== tanda) return null;
        const conocida = versiones.current.get(clave) ?? '';
        const vista = despues.modificadoEn ?? '';
        const r = await pedirPlan<Evento>(despues.id, plan, vista > conocida ? vista : conocida);
        if (r.tipo !== 'guardada') cola.tanda++;
        if (r.tipo !== 'rechazada' && r.evento.modificadoEn)
          versiones.current.set(clave, r.evento.modificadoEn);
        return r;
      });
      cola.turno = envio;
      const r = await envio;
      cola.pendientes--;

      const sigueOtro = cola.pendientes > 0;
      setCambios((antes) => {
        const actual = antes.get(clave);
        const confirmado =
          r && r.tipo !== 'rechazada' ? { evento: r.evento, en: Date.now() } : actual?.confirmado;
        const provisional = sigueOtro && r?.tipo === 'guardada' ? actual?.provisional : undefined;
        const nuevos = new Map(antes);
        if (provisional || confirmado) nuevos.set(clave, { provisional, confirmado });
        else nuevos.delete(clave);
        return nuevos;
      });
      if (r?.tipo === 'conflicto')
        toast.error('No se guardó: la tarea cambió en Mis Tareas. Esta es su versión actual.');
      if (r?.tipo === 'rechazada') {
        toast.error(`No se pudo guardar: ${r.motivo}`);
        alFallar();
      }
      return r?.tipo === 'guardada';
    },
    [deEjemplo, alFallar],
  );

  const cambiar = useCallback(
    async (
      antes: Evento,
      despues: Evento,
      planes: { ida: Plan; vuelta: Plan },
      mensaje: string,
    ) => {
      const olvidar = registrar(mensaje, () => void guardar(antes, planes.vuelta));
      if (!(await guardar(despues, planes.ida))) olvidar();
    },
    [guardar, registrar],
  );

  /** `false` si ese evento no se mueve desde el calendario. */
  const mover = useCallback(
    (evento: Evento, lugar: Lugar): boolean => {
      const movido = moverEvento(evento, lugar, zona);
      if (!movido) return false;
      if (movido.inicio === evento.inicio && movido.fin === evento.fin) return true;
      const limite = evento.fechaLimite;
      const pasado = limite && diasQueToca(movido, zona).primero > limite;
      void cambiar(
        evento,
        movido,
        { ida: planDeLugar(movido), vuelta: planDeLugar(evento) },
        `Quedó para el ${lugarDe(movido, zona)}${pasado ? `. Pasa su fecha límite, el ${diaYNumero(limite)}` : ''}`,
      );
      return true;
    },
    [cambiar, zona],
  );

  const dejarSinDia = useCallback(
    (evento: Evento) => {
      const planes = { ida: { dia: null }, vuelta: planDeLugar(evento) };
      void cambiar(evento, quitarDia(evento), planes, 'Quedó sin día');
    },
    [cambiar],
  );

  const alternarHecha = useCallback(
    (evento: Evento) => {
      const hecha = !estaHecha(evento);
      void cambiar(
        evento,
        completarTarea(evento, hecha),
        { ida: { completada: hecha }, vuelta: { completada: !hecha } },
        hecha ? 'Tarea completada' : 'Tarea reabierta',
      );
    },
    [cambiar],
  );

  return { eventos, mover, dejarSinDia, alternarHecha };
}
