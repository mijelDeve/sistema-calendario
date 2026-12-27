'use client';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PlusIcon,
  PanelLeftIcon,
  PanelRightIcon,
  RefreshCwIcon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { diaDe, esDia, minutosDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { Boton } from '@/compartido/interfaz/boton';
import { Hoja } from '@/compartido/interfaz/hoja';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { useInterruptor } from '@/compartido/interfaz/use-interruptor';
import { ESCRITORIO, useMedio } from '@/compartido/interfaz/use-medio';
import { cn } from '@/compartido/interfaz/utilidades';
import type { DatosDelCalendario } from '@/composicion/calendario';
import { AvisoDeFuentes } from '@/modulos/fuentes';
import {
  BotonesDelFormulario,
  crearEventoPersonal,
  describirRepeticion,
  editar,
  eventoDe,
  Formulario,
  nuevo,
  ocurrenciasEntre,
  quitarFecha,
  reubicar,
  tieneCambios,
  trasladar,
  usePersonales,
  type Borrador,
  type EventoPersonal,
  type LugarNuevo,
} from '@/modulos/personales';
import { compararEnElDia } from '../dominio/agrupar-por-dia';
import { detectarCruces } from '../dominio/detectar-cruces';
import { claveDe, estaHecha, tieneFecha, type Evento } from '../dominio/evento';
import { DURACION_POR_DEFECTO, sePuedeQuitarDia, type Lugar } from '../dominio/mover-evento';
import { tareasAtrasadas } from '../dominio/tareas-atrasadas';
import { Grupos, MesPequeno, TareasPorPlanificar } from './barra-lateral';
import { colorDe, estiloDeColor } from './color';
import { Detalle, TipoDelEvento } from './detalle';
import { PreguntaDeSerie } from './eliminar';
import { cuando, lugarDe, NOMBRE_DE_TIPO, tituloDelPeriodo } from './formato';
import { claveDeGrupo, gruposDe } from './grupos';
import { eventoDeOcurrencia } from './propios';
import { Simbolo } from './simbolo';
import { useAhora } from './use-ahora';
import { useDatos } from './use-datos';
import { cambiarDireccion, olvidarParametro, useDireccion } from './use-direccion';
import { useEventos } from './use-eventos';
import { useHistorial } from './use-historial';
import { VistaAgenda } from './vista-agenda';
import { periodoDe, VISTAS, vistasPara, vistaVisible, type Vista } from './vistas';

// La rejilla depende del ancho y del desplazamiento: solo existe en el navegador
const Rejilla = dynamic(() => import('./rejilla'), { ssr: false });

const PROXIMOS = 5;
type ErrorDelBorrador =
  Extract<ReturnType<typeof crearEventoPersonal>, { ok: false }>['error'] | null;

/** Sin elegir un lugar: la próxima hora en punto de hoy, o el primer día a la vista. */
function lugarParaCrear(ahora: string, zona: string, desde: Dia, hasta: Dia): LugarNuevo {
  const hoy = diaDe(ahora, zona);
  return {
    dia: hoy >= desde && hoy <= hasta ? hoy : desde,
    minutos: Math.min(23, Math.floor(minutosDe(ahora, zona) / 60) + 1) * 60,
    duracion: DURACION_POR_DEFECTO,
  };
}

export function PantallaDeCalendario({
  datos,
  soloAgenda = false,
}: {
  datos: DatosDelCalendario;
  /** La ruta `/`: siempre la agenda. */
  soloAgenda?: boolean;
}) {
  const { zona } = datos.agenda;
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
  const { agenda, fuentes, actualizando, sinServidor, actualizar, faltaDescargar, ...recibido } =
    useDatos(datos, { desde, hasta });
  const historial = useHistorial();
  /** Las tareas se cambian en Mis Tareas: tiene que estar conectado. */
  const editable = datos.deEjemplo || fuentes.some((f) => f.origen === 'mis-tareas' && f.conectada);
  const {
    eventos: ajenos,
    mover,
    dejarSinDia,
    alternarHecha,
  } = useEventos({ eventos: agenda.eventos, pedidoEn: recibido.pedidoEn }, zona, historial, {
    deEjemplo: datos.deEjemplo,
    alFallar: actualizar,
  });
  const { personales, cambiar: cambiarPersonal } = usePersonales({
    eventos: recibido.personales,
    pedidoEn: recibido.pedidoEn,
  });

  /** «Crear» desde otra página llega en la dirección. */
  const pidenCrear = useSearchParams().has('crear');
  const [borrador, setBorrador] = useState<Borrador | null>(() =>
    pidenCrear ? nuevo(lugarParaCrear(ahora, zona, desde, hasta), zona) : null,
  );
  const [error, setError] = useState<ErrorDelBorrador>(null);
  useEffect(() => {
    if (pidenCrear) olvidarParametro('crear');
  }, [pidenCrear]);

  /** Lo que se escribe se ve en su lugar antes de guardarlo. */
  const propios = useMemo(() => {
    if (!borrador) return personales;
    const escrito = eventoDe(borrador);
    const previa = crearEventoPersonal({
      ...escrito,
      titulo: escrito.titulo.trim() || 'Sin título',
    });
    if (!previa.ok) return personales;
    return [...personales.filter((e) => e.id !== borrador.id), previa.valor];
  }, [personales, borrador]);
  const eventos = useMemo<readonly Evento[]>(() => {
    const [primero, ultimo] = [
      desde < agenda.desde ? desde : agenda.desde,
      hasta > agenda.hasta ? hasta : agenda.hasta,
    ];
    return [
      ...ajenos,
      ...propios.flatMap((e) => ocurrenciasEntre(e, primero, ultimo)).map(eventoDeOcurrencia),
    ];
  }, [ajenos, propios, agenda.desde, agenda.hasta, desde, hasta]);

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
  const propioElegido = elegido?.propio && personales.find((e) => e.id === elegido.propio!.id);
  const [eliminando, setEliminando] = useState(false);
  const tituloDelPanel = useRef<HTMLHeadingElement>(null);
  const origenDelFoco = useRef<HTMLElement | null>(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [izquierda, alternarIzquierda] = useInterruptor('barra-izquierda');
  const [derecha, alternarDerecha] = useInterruptor('panel-derecho');

  const abrirBorrador = (nuevoBorrador: Borrador) => {
    setFiltrosAbiertos(false);
    setEliminando(false);
    setClaveElegida(null);
    setError(null);
    setBorrador(nuevoBorrador);
    if (!escritorio) return;
    if (!derecha) alternarDerecha();
    requestAnimationFrame(() => document.getElementById('titulo-del-evento')?.focus());
  };
  const crear = (lugar: LugarNuevo) =>
    // Otro clic mueve lo que se está creando, sin perder lo escrito
    abrirBorrador(borrador && !borrador.original ? reubicar(borrador, lugar) : nuevo(lugar, zona));
  const crearDesdeBoton = () => crear(lugarParaCrear(ahora, zona, desde, hasta));

  /** Cerrar sin guardar no pregunta: lo escrito se puede recuperar. */
  const descartar = () => {
    if (borrador && tieneCambios(borrador)) {
      const perdido = borrador;
      toast('Cambios descartados', {
        id: 'descartado',
        action: { label: 'Recuperar', onClick: () => abrirBorrador(perdido) },
      });
    }
    setBorrador(null);
    setError(null);
  };

  /** Se ve al instante y se puede deshacer. Si no se guarda, vuelve a como estaba. */
  const guardarCambio = async (
    id: string,
    antes: EventoPersonal | null,
    despues: EventoPersonal | null,
    mensaje: string,
  ): Promise<boolean> => {
    const avisarSiFalla = (motivo: string | null) => {
      if (motivo) toast.error(`No se pudo guardar: ${motivo}`);
      return motivo === null;
    };
    const olvidar = historial.registrar(
      mensaje,
      () => void cambiarPersonal(id, antes).then(avisarSiFalla),
    );
    const motivo = await cambiarPersonal(id, despues);
    if (motivo) olvidar();
    return avisarSiFalla(motivo);
  };

  const guardarBorrador = async () => {
    if (!borrador) return;
    const resultado = crearEventoPersonal(eventoDe(borrador));
    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }
    const evento = resultado.valor;
    const primera = ocurrenciasEntre(evento, evento.dia, evento.dia)[0];
    const lugar = primera && lugarDe(eventoDeOcurrencia(primera), zona);
    setBorrador(null);
    setError(null);
    const antes = borrador.original?.evento ?? null;
    const mensaje = antes ? 'Cambios guardados' : `Evento creado: ${lugar}`;
    if (!(await guardarCambio(evento.id, antes, evento, mensaje))) abrirBorrador(borrador);
  };

  const moverPropio = (propio: NonNullable<Evento['propio']>, lugar: Lugar) => {
    const evento = propios.find((e) => e.id === propio.id);
    if (!evento) return false;
    const movido = trasladar({ evento, dia: propio.dia }, lugar, zona);
    if (borrador?.id === evento.id) {
      const { minutos, duracion } = movido.evento;
      setBorrador(reubicar(borrador, { dia: movido.dia, minutos, duracion }));
      return true;
    }
    const resultado = crearEventoPersonal(movido.evento);
    if (!resultado.ok) {
      toast.error(resultado.error.mensaje);
      return false;
    }
    const nuevoLugar = ocurrenciasEntre(resultado.valor, movido.dia, movido.dia)
      .filter((o) => o.dia === movido.dia)
      .map(eventoDeOcurrencia)[0];
    if (elegido?.propio?.id === evento.id && nuevoLugar) setClaveElegida(claveDe(nuevoLugar));
    const donde = nuevoLugar ? ` para el ${lugarDe(nuevoLugar, zona)}` : '';
    const mensaje = evento.repeticion ? `Toda la serie se movió, esta${donde}` : `Quedó${donde}`;
    void guardarCambio(evento.id, evento, resultado.valor, mensaje);
    return true;
  };

  const eliminar = (que: 'fecha' | 'serie') => {
    if (!propioElegido || !elegido?.propio) return;
    const despues = que === 'fecha' ? quitarFecha(propioElegido, elegido.propio.dia) : null;
    const mensaje = !propioElegido.repeticion
      ? 'Evento eliminado'
      : que === 'fecha'
        ? 'Fecha eliminada'
        : 'Serie eliminada';
    cerrarDetalle();
    void guardarCambio(propioElegido.id, propioElegido, despues, mensaje);
  };
  const pedirEliminar = () => (propioElegido?.repeticion ? setEliminando(true) : eliminar('serie'));

  const elegir = (evento: Evento, conTeclado = false) => {
    // El que se está escribiendo ya está abierto
    if (borrador && evento.propio?.id === borrador.id) return;
    if (borrador) descartar();
    setEliminando(false);
    setFiltrosAbiertos(false);
    setClaveElegida(claveDe(evento));
    if (!escritorio) return;
    if (!derecha) alternarDerecha();
    // Con teclado, el foco pasa al panel y Esc lo devuelve al evento
    origenDelFoco.current = conTeclado ? (document.activeElement as HTMLElement) : null;
    if (conTeclado) requestAnimationFrame(() => tituloDelPanel.current?.focus());
  };
  const cerrarDetalle = () => {
    setEliminando(false);
    setClaveElegida(null);
    if (origenDelFoco.current?.isConnected) origenDelFoco.current.focus();
    origenDelFoco.current = null;
  };

  useEffect(() => {
    const alPulsar = (tecla: KeyboardEvent) => {
      const en = tecla.target as HTMLElement;
      if (en.closest('input, select, textarea, [role=dialog]')) return;
      if ((tecla.ctrlKey || tecla.metaKey) && !tecla.shiftKey && tecla.key.toLowerCase() === 'z') {
        if (historial.deshacer()) tecla.preventDefault();
      }
      if (tecla.key === 'Escape') {
        if (borrador) descartar();
        else cerrarDetalle();
      }
      if (tecla.ctrlKey || tecla.metaKey || tecla.altKey || borrador) return;
      if (tecla.key === 'Delete' && propioElegido) pedirEliminar();
      if (tecla.key.toLowerCase() === 'c') {
        // Sin esto, la letra se escribiría en el título
        tecla.preventDefault();
        crearDesdeBoton();
      }
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  });

  const claveDelBorrador = borrador
    ? (eventos
        .filter((e) => e.propio?.id === borrador.id)
        .map((e) => ({ e, dia: e.propio!.dia }))
        .sort(
          (a, b) => Number(b.dia === borrador.valores.dia) - Number(a.dia === borrador.valores.dia),
        )
        .map(({ e }) => claveDe(e))[0] ?? null)
    : null;
  const irAlDia = (dia: Dia) => ir({ fecha: dia });
  const comunes = {
    zona,
    editable,
    cruces,
    elegido: claveDelBorrador ?? claveElegida,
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
    <>
      <Detalle
        key={claveDe(elegido)}
        evento={elegido}
        cruces={cruces.get(claveDe(elegido)) ?? []}
        hoy={hoy}
        zona={zona}
        editable={editable}
        alMover={(lugar) => mover(elegido, lugar)}
        alQuitarDia={sePuedeQuitarDia(elegido) ? () => dejarSinDia(elegido) : undefined}
        alAlternarHecha={() => alternarHecha(elegido)}
        propio={
          propioElegido && elegido.propio
            ? {
                repeticion:
                  propioElegido.repeticion &&
                  describirRepeticion(propioElegido.repeticion, propioElegido.dia),
                notas: propioElegido.notas,
                alEditar: () =>
                  abrirBorrador(editar({ evento: propioElegido, dia: elegido.propio!.dia })),
                alEliminar: pedirEliminar,
              }
            : undefined
        }
      />
      {eliminando && (
        <PreguntaDeSerie alElegir={eliminar} alCancelar={() => setEliminando(false)} />
      )}
    </>
  );
  const tituloDelFormulario = borrador?.original ? 'Editar evento' : 'Nuevo evento';
  const formulario = borrador && (
    <Formulario
      borrador={borrador}
      error={error}
      colorDe={colorDe}
      alCambiar={(valores) => {
        setBorrador({ ...borrador, valores });
        setError(null);
      }}
      alGuardar={() => void guardarBorrador()}
      alCancelar={descartar}
    />
  );
  const botones = <BotonesDelFormulario error={error} alCancelar={descartar} />;
  const series = new Set<string>();
  const proximos = conFecha
    .filter((e) => (e.todoElDia ? e.fin >= hoy : e.fin > ahora) && !estaHecha(e))
    .sort(
      (a, b) =>
        (a.todoElDia ? a.inicio : diaDe(a.inicio, zona)).localeCompare(
          b.todoElDia ? b.inicio : diaDe(b.inicio, zona),
        ) || compararEnElDia(a, b),
    )
    // De una serie, solo la fecha que sigue
    .filter(({ propio }) => {
      if (!propio) return true;
      if (series.has(propio.id) || propio.id === borrador?.id) return false;
      series.add(propio.id);
      return true;
    })
    .slice(0, PROXIMOS);

  return (
    <div className="flex h-dvh">
      <Navegacion
        lateralVisible={izquierda}
        alCrear={crearDesdeBoton}
        lateral={
          <>
            <Boton variante="principal" className="mb-4 ml-2" onClick={crearDesdeBoton}>
              <PlusIcon aria-hidden />
              Crear evento
            </Boton>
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
        {/* Fijo también mientras se actualiza: si apareciera y desapareciera, movería la rejilla */}
        <AvisoDeFuentes fuentes={fuentes} ahora={ahora} sinServidor={sinServidor} />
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
                if (!evento) return false;
                return evento.propio ? moverPropio(evento.propio, lugar) : mover(evento, lugar);
              }}
              alCambiarDePeriodo={cambiarDePeriodo}
              alCrear={crear}
              {...comunes}
            />
          )}
        </div>
      </main>

      {/* En el celular no existe: el formulario está en el panel inferior y no debe repetirse */}
      {derecha && escritorio !== false && (
        <aside
          aria-label="Detalle"
          className="border-borde hidden w-[288px] shrink-0 overflow-y-auto border-l p-5 lg:block"
        >
          {formulario ? (
            <>
              <h2 className="mb-4 text-[20px] leading-7 font-[640]">{tituloDelFormulario}</h2>
              {formulario}
              <div className="bg-lienzo border-borde sticky -bottom-5 -mx-5 mt-5 flex flex-wrap gap-2 border-t px-5 py-3">
                {botones}
              </div>
            </>
          ) : elegido ? (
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
            abierta={borrador !== null}
            alCambiar={(abierta) => !abierta && descartar()}
            titulo={tituloDelFormulario}
            pie={botones}
          >
            {formulario}
          </Hoja>
          <Hoja
            abierta={elegido !== null && !borrador}
            alCambiar={(abierta) => !abierta && cerrarDetalle()}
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
