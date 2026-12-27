'use client';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PanelLeftIcon,
  PanelRightIcon,
  RefreshCwIcon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { diaDe, esDia, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { Boton } from '@/compartido/interfaz/boton';
import { Hoja } from '@/compartido/interfaz/hoja';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { useInterruptor } from '@/compartido/interfaz/use-interruptor';
import { ESCRITORIO, useMedio } from '@/compartido/interfaz/use-medio';
import { cn } from '@/compartido/interfaz/utilidades';
import type { DatosDelCalendario } from '@/composicion/calendario';
import { AvisoDeFuentes } from '@/modulos/fuentes';
import { compararEnElDia } from '../dominio/agrupar-por-dia';
import { detectarCruces } from '../dominio/detectar-cruces';
import { claveDe, estaHecha, tieneFecha, type Evento } from '../dominio/evento';
import { tareasAtrasadas } from '../dominio/tareas-atrasadas';
import { Grupos, MesPequeno, TareasPorPlanificar } from './barra-lateral';
import { estiloDeColor } from './color';
import { Detalle, TipoDelEvento } from './detalle';
import { cuando, NOMBRE_DE_TIPO, tituloDelPeriodo } from './formato';
import { claveDeGrupo, gruposDe } from './grupos';
import { Simbolo } from './simbolo';
import { useAhora } from './use-ahora';
import { useDatos } from './use-datos';
import { cambiarDireccion, useDireccion } from './use-direccion';
import { useEventos } from './use-eventos';
import { VistaAgenda } from './vista-agenda';
import { periodoDe, VISTAS, vistasPara, vistaVisible, type Vista } from './vistas';

// La rejilla depende del ancho y del desplazamiento: solo existe en el navegador
const Rejilla = dynamic(() => import('./rejilla'), { ssr: false });

const PROXIMOS = 5;

export function PantallaDeCalendario({
  datos,
  soloAgenda = false,
}: {
  datos: DatosDelCalendario;
  /** La ruta `/`: siempre la agenda. */
  soloAgenda?: boolean;
}) {
  const { zona } = datos.agenda;
  const editable = datos.deEjemplo;
  const ahora = useAhora(datos.agenda.ahora);
  const hoy = diaDe(ahora, zona);
  const escritorio = useMedio(ESCRITORIO);
  const parametros = useDireccion();

  const pedida = parametros.get('fecha');
  const fecha = esDia(pedida) ? pedida : hoy;
  const vista: Vista = soloAgenda
    ? 'agenda'
    : vistaVisible(parametros.get('vista'), escritorio ?? true);
  const { desde, hasta } = periodoDe(vista, fecha);
  const { agenda, fuentes, actualizando, sinServidor, actualizar, faltaDescargar } = useDatos(
    datos,
    { desde, hasta },
  );
  const { eventos, mover, alternarHecha, deshacer } = useEventos(agenda.eventos, zona);

  /** La dirección guarda vista y fecha. No pide nada al servidor: los datos ya están aquí. */
  const ir = (cambios: { vista?: Vista; fecha?: Dia }) => {
    const nuevos = new URLSearchParams(parametros);
    if (cambios.vista) nuevos.set('vista', cambios.vista);
    if (cambios.fecha === hoy) nuevos.delete('fecha');
    else if (cambios.fecha) nuevos.set('fecha', cambios.fecha);
    cambiarDireccion(nuevos);
  };
  const cambiarDePeriodo = (sentido: 1 | -1) =>
    ir({ fecha: sumarDias(fecha, sentido * VISTAS[vista].dias) });

  const [ocultos, setOcultos] = useState<ReadonlySet<string>>(new Set());
  const alternarGrupo = (clave: string) =>
    setOcultos((antes) => {
      const nuevos = new Set(antes);
      if (!nuevos.delete(clave)) nuevos.add(clave);
      return nuevos;
    });

  const grupos = useMemo(() => gruposDe(eventos), [eventos]);
  const visibles = useMemo(
    () => eventos.filter((e) => !ocultos.has(claveDeGrupo(e))),
    [eventos, ocultos],
  );
  const conFecha = useMemo(() => visibles.filter(tieneFecha), [visibles]);
  const sinDia = visibles.filter((e) => !tieneFecha(e) && !estaHecha(e));
  const atrasadas = useMemo(() => tareasAtrasadas(conFecha, hoy, zona), [conFecha, hoy, zona]);
  const cruces = useMemo(() => detectarCruces(conFecha), [conFecha]);

  const [claveElegida, setClaveElegida] = useState<string | null>(null);
  const elegido = visibles.find((e) => claveDe(e) === claveElegida) ?? null;
  const tituloDelPanel = useRef<HTMLHeadingElement>(null);
  const origenDelFoco = useRef<HTMLElement | null>(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [izquierda, alternarIzquierda] = useInterruptor('barra-izquierda');
  const [derecha, alternarDerecha] = useInterruptor('panel-derecho');

  const elegir = (evento: Evento, conTeclado = false) => {
    setFiltrosAbiertos(false);
    setClaveElegida(claveDe(evento));
    if (!escritorio) return;
    if (!derecha) alternarDerecha();
    // Con teclado, el foco pasa al panel y Esc lo devuelve al evento
    origenDelFoco.current = conTeclado ? (document.activeElement as HTMLElement) : null;
    if (conTeclado) requestAnimationFrame(() => tituloDelPanel.current?.focus());
  };
  const cerrarDetalle = () => {
    setClaveElegida(null);
    if (origenDelFoco.current?.isConnected) origenDelFoco.current.focus();
    origenDelFoco.current = null;
  };

  useEffect(() => {
    const alPulsar = (tecla: KeyboardEvent) => {
      const en = tecla.target as HTMLElement;
      if (en.closest('input, select, textarea, [role=dialog]')) return;
      if ((tecla.ctrlKey || tecla.metaKey) && !tecla.shiftKey && tecla.key.toLowerCase() === 'z') {
        if (deshacer()) tecla.preventDefault();
      }
      if (tecla.key === 'Escape') cerrarDetalle();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  });

  const irAlDia = (dia: Dia) => ir({ fecha: dia });
  const comunes = {
    zona,
    editable,
    cruces,
    elegido: claveElegida,
    alElegir: elegir,
    alAlternarHecha: alternarHecha,
  };
  const filtros = <Grupos grupos={grupos} ocultos={ocultos} alAlternar={alternarGrupo} />;
  const porPlanificar = (
    <TareasPorPlanificar
      atrasadas={atrasadas}
      sinDia={sinDia}
      zona={zona}
      editable={editable}
      alElegir={elegir}
      alAlternarHecha={alternarHecha}
    />
  );
  const detalle = elegido && (
    <Detalle
      key={claveDe(elegido)}
      evento={elegido}
      cruces={cruces.get(claveDe(elegido)) ?? []}
      hoy={hoy}
      zona={zona}
      editable={editable}
      alMover={(lugar) => mover(elegido, lugar)}
      alAlternarHecha={() => alternarHecha(elegido)}
    />
  );
  const proximos = conFecha
    .filter((e) => (e.todoElDia ? e.fin >= hoy : e.fin > ahora) && !estaHecha(e))
    .sort(
      (a, b) =>
        (a.todoElDia ? a.inicio : diaDe(a.inicio, zona)).localeCompare(
          b.todoElDia ? b.inicio : diaDe(b.inicio, zona),
        ) || compararEnElDia(a, b),
    )
    .slice(0, PROXIMOS);

  return (
    <div className="flex h-dvh">
      <Navegacion
        lateralVisible={izquierda}
        lateral={
          <>
            <MesPequeno fecha={fecha} hoy={hoy} desde={desde} hasta={hasta} alIrA={irAlDia} />
            {porPlanificar}
            {filtros}
            {datos.deEjemplo && (
              <p className="text-secundario mt-5 px-2 text-[13px] leading-[18px]">
                Datos de ejemplo. Los cambios se pierden al recargar.
              </p>
            )}
          </>
        }
      />

      <main className="lg:bg-superficie flex min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)]">
        <header className="flex flex-wrap items-center gap-x-1 px-2 pt-2 pb-2 pl-5 lg:px-4 lg:pt-3">
          <Boton
            variante="fantasma"
            tamano="icono"
            className="-ml-2 hidden lg:inline-flex"
            aria-label="Barra izquierda"
            aria-pressed={izquierda}
            onClick={alternarIzquierda}
          >
            <PanelLeftIcon aria-hidden />
          </Boton>
          <h1
            className={cn(
              'cifras min-w-0 flex-1 basis-0 font-[640] lg:text-[20px] lg:leading-7',
              // En el celular, un mes largo ocupa dos líneas antes que empujar los botones
              soloAgenda ? 'text-[22px] leading-7' : 'text-[18px] leading-[22px]',
            )}
          >
            {soloAgenda ? 'Agenda' : tituloDelPeriodo(desde, hasta)}
          </h1>
          <div className="flex items-center">
            <Boton
              variante="fantasma"
              tamano="icono"
              aria-label="Anterior"
              onClick={() => cambiarDePeriodo(-1)}
            >
              <ChevronLeftIcon aria-hidden />
            </Boton>
            <Boton onClick={() => irAlDia(hoy)}>Hoy</Boton>
            <Boton
              variante="fantasma"
              tamano="icono"
              aria-label="Siguiente"
              onClick={() => cambiarDePeriodo(1)}
            >
              <ChevronRightIcon aria-hidden />
            </Boton>
          </div>
          {!datos.deEjemplo && (
            <Boton
              variante="fantasma"
              tamano="icono"
              className="hidden lg:inline-flex"
              aria-label={actualizando ? 'Actualizando' : 'Actualizar'}
              onClick={() => void actualizar()}
            >
              <RefreshCwIcon aria-hidden className={cn(actualizando && 'animate-spin')} />
            </Boton>
          )}
          <Boton
            variante="fantasma"
            tamano="icono"
            className="lg:hidden"
            aria-label="Filtros y tareas sin día"
            onClick={() => setFiltrosAbiertos(true)}
          >
            <ListFilterIcon aria-hidden />
          </Boton>
          {!soloAgenda && (
            <div
              role="group"
              aria-label="Vista"
              className="bg-hundida rounded-control mt-1 mr-3 flex w-full p-0.5 lg:mt-0 lg:mr-0 lg:w-auto"
            >
              {vistasPara(escritorio ?? true).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={v === vista}
                  onClick={() => ir({ vista: v })}
                  className={cn(
                    'text-secundario min-h-11 flex-1 rounded-[6px] px-3 font-medium lg:min-h-8 lg:text-sm',
                    v === vista && 'bg-superficie text-texto',
                  )}
                >
                  {VISTAS[v].nombre}
                </button>
              ))}
            </div>
          )}
          <Boton
            variante="fantasma"
            tamano="icono"
            className="-mr-2 hidden lg:inline-flex"
            aria-label="Panel derecho"
            aria-pressed={derecha}
            onClick={alternarDerecha}
          >
            <PanelRightIcon aria-hidden />
          </Boton>
        </header>
        {!actualizando && (
          <AvisoDeFuentes fuentes={fuentes} ahora={ahora} sinServidor={sinServidor} />
        )}
        {faltaDescargar && !sinServidor && (
          <p role="status" className="text-secundario px-5 pb-2 text-[13px] lg:px-4">
            Descargando estos días…
          </p>
        )}

        <div
          className={cn(
            'min-h-0 flex-1',
            vista !== 'agenda' &&
              'bg-superficie pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0',
          )}
        >
          {vista === 'agenda' ? (
            <VistaAgenda
              fecha={fecha}
              hoy={hoy}
              ahora={ahora}
              eventos={conFecha}
              atrasadas={atrasadas}
              alIrA={irAlDia}
              {...comunes}
            />
          ) : (
            <Rejilla
              vista={vista}
              fecha={fecha}
              ahora={ahora}
              eventos={conFecha}
              alMover={(clave, lugar) => {
                const evento = eventos.find((e) => claveDe(e) === clave);
                return evento ? mover(evento, lugar) : false;
              }}
              alCambiarDePeriodo={cambiarDePeriodo}
              {...comunes}
            />
          )}
        </div>
      </main>

      {derecha && (
        <aside
          aria-label="Detalle"
          className="border-borde hidden w-[288px] shrink-0 overflow-y-auto border-l p-5 lg:block"
        >
          {elegido ? (
            <>
              <TipoDelEvento evento={elegido} />
              <h2
                ref={tituloDelPanel}
                tabIndex={-1}
                className="mt-1.5 mb-4 text-[20px] leading-7 font-[640] wrap-anywhere outline-none"
              >
                {elegido.titulo}
              </h2>
              {detalle}
            </>
          ) : (
            <>
              <h2 className="text-secundario pb-1 text-[13px] font-semibold">Lo próximo</h2>
              {proximos.length === 0 && <p className="py-2">Nada pendiente.</p>}
              <ul>
                {proximos.map((e) => {
                  const { fecha: cuandoEs, horario } = cuando(e, zona);
                  return (
                    <li key={claveDe(e)} style={estiloDeColor(e)}>
                      <button
                        type="button"
                        onClick={(clic) => elegir(e, clic.detail === 0)}
                        className="rounded-control [@media(hover:hover)]:hover:bg-hundida -mx-2 flex w-[calc(100%+1rem)] gap-2.5 px-2 py-2 text-left"
                      >
                        <Simbolo evento={e} className="mt-[3px]" />
                        <span className="min-w-0">
                          <span className="sr-only">{NOMBRE_DE_TIPO[e.tipo]}: </span>
                          <span className="block font-[560] wrap-anywhere">{e.titulo}</span>
                          <span className="text-secundario cifras block text-[13px] leading-[18px]">
                            {cuandoEs}, {horario.toLowerCase()}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </aside>
      )}

      {escritorio === false && (
        <>
          <Hoja
            abierta={elegido !== null}
            alCambiar={(abierta) => !abierta && setClaveElegida(null)}
            titulo={elegido?.titulo ?? ''}
            descripcion={elegido ? NOMBRE_DE_TIPO[elegido.tipo] : undefined}
          >
            {detalle}
          </Hoja>
          <Hoja
            abierta={filtrosAbiertos}
            alCambiar={setFiltrosAbiertos}
            titulo="Filtros y tareas sin día"
          >
            <div className="-mt-5 pb-[env(safe-area-inset-bottom)]">
              {porPlanificar}
              {filtros}
              {!datos.deEjemplo && (
                <Boton className="mt-5" disabled={actualizando} onClick={() => void actualizar()}>
                  <RefreshCwIcon aria-hidden className={cn(actualizando && 'animate-spin')} />
                  {actualizando ? 'Actualizando…' : 'Actualizar'}
                </Boton>
              )}
            </div>
          </Hoja>
        </>
      )}
    </div>
  );
}
