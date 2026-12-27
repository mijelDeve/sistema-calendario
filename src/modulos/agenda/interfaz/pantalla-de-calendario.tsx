'use client';

import { PlusIcon, RefreshCwIcon, SearchIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { diaDe, esDia, minutosDe, sumarDias, type Dia } from '@/compartido/dominio/fechas';
import { Boton } from '@/compartido/interfaz/boton';
import { Hoja } from '@/compartido/interfaz/hoja';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { usePreferencias } from '@/compartido/interfaz/preferencias';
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
  nuevoId,
  preguntaPorLaSerie,
  ocurrenciasEntre,
  quitarFecha,
  reubicar,
  separarFecha,
  sueltoDe,
  tieneCambios,
  trasladar,
  usePersonales,
  type Borrador,
  type CambioDeEvento,
  type EventoPersonal,
  type LugarNuevo,
} from '@/modulos/personales';
import { compararEnElDia } from '../dominio/agrupar-por-dia';
import { detectarCruces } from '../dominio/detectar-cruces';
import { claveDe, estaHecha, sePuedeCambiar, tieneFecha, type Evento } from '../dominio/evento';
import { DURACION_POR_DEFECTO, sePuedeQuitarDia, type Lugar } from '../dominio/mover-evento';
import { tareasAtrasadas } from '../dominio/tareas-atrasadas';
import { AyudaDeAtajos } from './ayuda-de-atajos';
import { Estados, Grupos, MesPequeno, TareasPorPlanificar } from './barra-lateral';
import { Cabecera } from './cabecera';
import { colorDe, estiloDeColor } from './color';
import { Detalle, TipoDelEvento } from './detalle';
import { cuando, lugarDe, NOMBRE_DE_TIPO } from './formato';
import { gruposDe } from './grupos';
import { accionesDe } from './acciones-del-evento';
import { MenuDeComandos } from './menu-de-comandos';
import { MenuDelEvento } from './menu-del-evento';
import { MesDelCelular } from './mes-del-celular';
import { ordenesDe, paraBuscar } from './ordenes';
import { PreguntaDeSerie } from './pregunta-de-serie';
import { eventoDeOcurrencia } from './propios';
import { Simbolo } from './simbolo';
import { useAhora } from './use-ahora';
import { useAtajos, type Direccion } from './use-atajos';
import { useDatos } from './use-datos';
import { cambiarDireccion, olvidarParametro, useDireccion } from './use-direccion';
import { useEventos } from './use-eventos';
import { useFiltros } from './use-filtros';
import { useHistorial } from './use-historial';
import { VistaAgenda } from './vista-agenda';
import { correr, esVista, periodoDe, tituloDe, vistaVisible, type Vista } from './vistas';

// La rejilla depende del ancho y del desplazamiento: solo existe en el navegador
const Rejilla = dynamic(() => import('./rejilla'), { ssr: false });

const PROXIMOS = 5;
const PASO = 15;

/** Una pregunta pendiente sobre una serie. Al mover, mientras se elige se ve la fecha en su nuevo lugar. */
type Pregunta =
  | { accion: 'eliminar' }
  | {
      accion: 'mover';
      /** La fecha de la que se parte. */
      origen: { evento: EventoPersonal; dia: Dia };
      idSuelto: string;
      /** Lo que pasaría con cada respuesta. */
      fecha: Movimiento;
      serie: Movimiento;
    };
interface Movimiento {
  readonly cambios: readonly CambioDeEvento[];
  readonly mensaje: string;
  /** Qué queda elegido después. */
  readonly clave: string | null;
}

const aplicar = (eventos: readonly EventoPersonal[], cambios: readonly CambioDeEvento[]) => [
  ...eventos.filter((e) => !cambios.some((c) => c.id === e.id)),
  ...cambios.flatMap((c) => (c.evento ? [c.evento] : [])),
];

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
  const preferencias = usePreferencias();
  const filtros = useFiltros(parametros);
  const router = useRouter();

  const pedida = parametros.get('fecha');
  const fecha = esDia(pedida) ? pedida : hoy;
  const vista: Vista = soloAgenda
    ? 'agenda'
    : vistaVisible(
        parametros.get('vista'),
        escritorio ?? true,
        esVista(preferencias.vistaInicial) ? preferencias.vistaInicial : 'semana',
      );
  const { desde, hasta } = periodoDe(vista, fecha);
  const { agenda, fuentes, actualizando, sinServidor, actualizar, faltaDescargar, ...recibido } =
    useDatos(
      datos,
      { desde, hasta },
      {
        desde: periodoDe(vista, correr(vista, fecha, -1)).desde,
        hasta: periodoDe(vista, correr(vista, fecha, 1)).hasta,
      },
    );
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
  /** Al guardar una fecha de una serie: ¿solo esta o todas? */
  const [preguntaAlGuardar, setPreguntaAlGuardar] = useState(false);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  useEffect(() => {
    if (pidenCrear) olvidarParametro('crear');
  }, [pidenCrear]);

  /** Lo que se escribe se ve en su lugar antes de guardarlo. */
  const propios = useMemo(() => {
    if (pregunta?.accion === 'mover') return aplicar(personales, pregunta.fecha.cambios);
    if (!borrador) return personales;
    const escrito = eventoDe(borrador);
    const previa = crearEventoPersonal({
      ...escrito,
      titulo: escrito.titulo.trim() || 'Sin título',
    });
    if (!previa.ok) return personales;
    return [...personales.filter((e) => e.id !== borrador.id), previa.valor];
  }, [personales, borrador, pregunta]);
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

  /** La dirección guarda vista, fecha y filtros. No pide nada al servidor: los datos ya están aquí. */
  const ir = (cambios: { vista?: Vista; fecha?: Dia }) => {
    const nuevos = new URLSearchParams(parametros);
    if (cambios.vista) nuevos.set('vista', cambios.vista);
    if (cambios.fecha === hoy) nuevos.delete('fecha');
    else if (cambios.fecha) nuevos.set('fecha', cambios.fecha);
    // La agenda del celular es otra pantalla
    if (soloAgenda && cambios.vista && cambios.vista !== 'agenda')
      router.push(`/calendario?${nuevos}`);
    else cambiarDireccion(nuevos);
  };
  const cambiarDePeriodo = (sentido: 1 | -1) => ir({ fecha: correr(vista, fecha, sentido) });

  const grupos = useMemo(() => gruposDe(eventos), [eventos]);
  const visibles = useMemo(() => eventos.filter(filtros.seVe), [eventos, filtros]);
  const conFecha = useMemo(() => visibles.filter(tieneFecha), [visibles]);
  const sinDia = visibles.filter(
    (e) => !tieneFecha(e) && !estaHecha(e) && e.estado !== 'cancelada',
  );
  const atrasadas = tareasAtrasadas(conFecha, hoy, zona);
  const cruces = useMemo(() => detectarCruces(conFecha), [conFecha]);

  const [claveElegida, setClaveElegida] = useState<string | null>(null);
  const elegido = visibles.find((e) => claveDe(e) === claveElegida) ?? null;
  const propioDe = (e: Evento | null) => e?.propio && propios.find((p) => p.id === e.propio!.id);
  const propioElegido = propioDe(elegido);
  const [comandos, setComandos] = useState(false);
  const [ayuda, setAyuda] = useState(false);
  const [menu, setMenu] = useState<{ clave: string; x: number; y: number } | null>(null);
  const tituloDelPanel = useRef<HTMLHeadingElement>(null);
  const origenDelFoco = useRef<HTMLElement | null>(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [izquierda, alternarIzquierda] = useInterruptor('barra-izquierda');
  const [derecha, alternarDerecha] = useInterruptor('panel-derecho');

  /** Deja la serie como estaba. */
  const olvidarPregunta = () => {
    if (pregunta?.accion === 'mover') {
      const { evento, dia } = pregunta.origen;
      setClaveElegida(`calendario:${evento.id}_${dia}`);
      toast('No se movió nada', { id: 'cambio' });
    }
    setPregunta(null);
  };

  const abrirBorrador = (nuevoBorrador: Borrador) => {
    setFiltrosAbiertos(false);
    olvidarPregunta();
    setPreguntaAlGuardar(false);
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
    setPreguntaAlGuardar(false);
    setError(null);
  };

  /** Se ve al instante y se puede deshacer. Si no se guarda, vuelve a como estaba. */
  const guardarCambios = async (
    cambios: readonly CambioDeEvento[],
    mensaje: string,
  ): Promise<boolean> => {
    const antes = cambios.map(({ id }) => ({
      id,
      evento: personales.find((e) => e.id === id) ?? null,
    }));
    const avisarSiFalla = (motivo: string | null) => {
      if (motivo) toast.error(`No se pudo guardar: ${motivo}`);
      return motivo === null;
    };
    const olvidar = historial.registrar(
      mensaje,
      () => void cambiarPersonal(antes).then(avisarSiFalla),
    );
    const motivo = await cambiarPersonal(cambios);
    if (motivo) olvidar();
    return avisarSiFalla(motivo);
  };

  const guardarBorrador = async (que?: 'fecha' | 'serie') => {
    if (!borrador) return;
    const soloFecha = que === 'fecha';
    const resultado = crearEventoPersonal(soloFecha ? sueltoDe(borrador) : eventoDe(borrador));
    if (!resultado.ok) {
      setPreguntaAlGuardar(false);
      setError(resultado.error);
      return;
    }
    if (!que && preguntaPorLaSerie(borrador)) {
      setPreguntaAlGuardar(true);
      return;
    }
    const evento = resultado.valor;
    const { original } = borrador;
    const primera = ocurrenciasEntre(evento, evento.dia, evento.dia)[0];
    const lugar = primera && lugarDe(eventoDeOcurrencia(primera), zona);
    setBorrador(null);
    setPreguntaAlGuardar(false);
    setError(null);
    const cambios =
      soloFecha && original
        ? separarFecha(original.evento, original.dia, evento)
        : [{ id: evento.id, evento }];
    const mensaje = !original
      ? `Evento creado: ${lugar}`
      : soloFecha
        ? 'Cambió solo esta fecha'
        : 'Cambios guardados';
    if (!(await guardarCambios(cambios, mensaje))) abrirBorrador(borrador);
  };

  const moverPropio = (propio: NonNullable<Evento['propio']>, lugar: Lugar): boolean => {
    // Mover otra vez lo que espera respuesta parte de la misma fecha de la serie
    const pendiente =
      pregunta?.accion === 'mover' && pregunta.idSuelto === propio.id ? pregunta : null;
    const evento = pendiente?.origen.evento ?? propios.find((e) => e.id === propio.id);
    if (!evento) return false;
    const origen = pendiente?.origen ?? { evento, dia: propio.dia };
    const movido = trasladar(origen, lugar, zona);
    const { minutos, duracion } = movido.evento;
    if (borrador?.id === evento.id) {
      setBorrador(reubicar(borrador, { dia: movido.dia, minutos, duracion }));
      return true;
    }
    const comprobar = (e: EventoPersonal) => {
      const r = crearEventoPersonal(e);
      if (r.ok) return r.valor;
      toast.error(r.error.mensaje);
      return null;
    };
    const completo = comprobar(movido.evento);
    if (!completo) return false;
    const ocurrencia = ocurrenciasEntre(completo, movido.dia, movido.dia)
      .filter((o) => o.dia === movido.dia)
      .map(eventoDeOcurrencia)[0];
    const donde = ocurrencia ? ` para el ${lugarDe(ocurrencia, zona)}` : '';
    const clave = ocurrencia ? claveDe(ocurrencia) : null;
    const cambios = [{ id: evento.id, evento: completo }];
    if (!evento.repeticion) {
      if (elegido?.propio?.id === evento.id && clave) setClaveElegida(clave);
      void guardarCambios(cambios, `Quedó${donde}`);
      return true;
    }

    const idSuelto = pendiente?.idSuelto ?? nuevoId();
    const suelto = comprobar({
      ...evento,
      id: idSuelto,
      dia: movido.dia,
      minutos,
      duracion,
      repeticion: null,
    });
    if (!suelto) return false;
    if (borrador) descartar();
    setFiltrosAbiertos(false);
    setPregunta({
      accion: 'mover',
      origen,
      idSuelto,
      fecha: {
        cambios: separarFecha(evento, origen.dia, suelto),
        mensaje: `Solo esta fecha: quedó${donde}`,
        clave: `calendario:${idSuelto}`,
      },
      serie: { cambios, mensaje: `Toda la serie se movió, esta${donde}`, clave },
    });
    setClaveElegida(`calendario:${idSuelto}`);
    if (escritorio && !derecha) alternarDerecha();
    return true;
  };

  const eliminarPropio = (evento: Evento, que: 'fecha' | 'serie') => {
    const propio = propioDe(evento);
    if (!propio || !evento.propio) return;
    const despues = que === 'fecha' ? quitarFecha(propio, evento.propio.dia) : null;
    const mensaje = !propio.repeticion
      ? 'Evento eliminado'
      : que === 'fecha'
        ? 'Fecha eliminada'
        : 'Serie eliminada';
    setPregunta(null);
    cerrarDetalle();
    void guardarCambios([{ id: propio.id, evento: despues }], mensaje);
  };
  const pedirEliminar = (evento: Evento) => {
    if (pregunta?.accion === 'mover') return;
    if (!propioDe(evento)?.repeticion) return eliminarPropio(evento, 'serie');
    elegir(evento);
    setPregunta({ accion: 'eliminar' });
  };
  const responder = (que: 'fecha' | 'serie') => {
    if (pregunta?.accion === 'eliminar' && elegido) eliminarPropio(elegido, que);
    if (pregunta?.accion !== 'mover') return;
    const { cambios, mensaje, clave } = pregunta[que];
    setPregunta(null);
    setClaveElegida(clave);
    void guardarCambios(cambios, mensaje);
  };
  const editarPropio = (evento: Evento) => {
    const propio = propioDe(evento);
    if (propio && evento.propio) abrirBorrador(editar({ evento: propio, dia: evento.propio.dia }));
  };

  const elegir = (evento: Evento, conTeclado = false) => {
    // El que se está escribiendo ya está abierto
    if (borrador && evento.propio?.id === borrador.id) return;
    if (pregunta?.accion === 'mover' && evento.propio?.id === pregunta.idSuelto) return;
    if (borrador) descartar();
    olvidarPregunta();
    setFiltrosAbiertos(false);
    setClaveElegida(claveDe(evento));
    if (!escritorio) return;
    if (!derecha) alternarDerecha();
    // Con teclado, el foco pasa al panel y Esc lo devuelve al evento
    origenDelFoco.current = conTeclado ? (document.activeElement as HTMLElement) : null;
    if (conTeclado) requestAnimationFrame(() => tituloDelPanel.current?.focus());
  };
  const cerrarDetalle = () => {
    olvidarPregunta();
    setClaveElegida(null);
    if (origenDelFoco.current?.isConnected) origenDelFoco.current.focus();
    origenDelFoco.current = null;
  };

  const moverEvento = (evento: Evento, lugar: Lugar) =>
    evento.propio ? moverPropio(evento.propio, lugar) : mover(evento, lugar);
  /** Un día a los lados, o 15 minutos arriba y abajo. */
  const moverConTeclado = (hacia: Direccion): boolean => {
    if (!elegido || !tieneFecha(elegido) || !sePuedeCambiar(elegido, editable)) return false;
    const minutos = elegido.todoElDia ? null : minutosDe(elegido.inicio, zona);
    const dia = elegido.todoElDia ? elegido.inicio : diaDe(elegido.inicio, zona);
    if (hacia === 'izquierda' || hacia === 'derecha') {
      const destino = sumarDias(dia, hacia === 'derecha' ? 1 : -1);
      if (moverEvento(elegido, { dia: destino, minutos }) && (destino < desde || destino > hasta))
        ir({ fecha: destino });
      return true;
    }
    if (minutos === null) return true;
    const nuevos = minutos + (hacia === 'abajo' ? PASO : -PASO);
    if (nuevos >= 0 && nuevos < 1440) moverEvento(elegido, { dia, minutos: nuevos });
    return true;
  };

  useAtajos({
    comandos: () => setComandos(true),
    deshacer: () => {
      if (pregunta?.accion !== 'mover') return historial.deshacer();
      olvidarPregunta();
      return true;
    },
    escapar: () => {
      if (preguntaAlGuardar) setPreguntaAlGuardar(false);
      else if (borrador) descartar();
      else if (pregunta) olvidarPregunta();
      else cerrarDetalle();
    },
    crear: crearDesdeBoton,
    hoy: () => ir({ fecha: hoy }),
    periodo: cambiarDePeriodo,
    vista: (v) => ir({ vista: v }),
    mover: moverConTeclado,
    eliminar: () => {
      if (elegido && propioElegido) pedirEliminar(elegido);
    },
    ayuda: () => setAyuda(true),
    escribiendo: borrador !== null,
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
  const panelDeFiltros = (
    <>
      <Grupos grupos={grupos} ocultos={filtros.ocultos} alAlternar={filtros.alternarGrupo} />
      <Estados filtros={filtros} />
    </>
  );

  const eventoDelMenu = menu && visibles.find((e) => claveDe(e) === menu.clave);
  const alPedirMenu = (clic: MouseEvent) => {
    // Con el dedo, mantener presionado arrastra
    if (!escritorio || (clic.nativeEvent as PointerEvent).pointerType === 'touch') return;
    const sobre = clic.target as HTMLElement;
    const clave = (
      sobre.closest<HTMLElement>('[data-clave]') ??
      sobre.closest('.group')?.querySelector<HTMLElement>('[data-clave]')
    )?.dataset.clave;
    if (!clave || borrador || pregunta) return;
    clic.preventDefault();
    setMenu({ clave, x: clic.clientX, y: clic.clientY });
  };

  const ordenes = () =>
    ordenesDe({
      escritorio: escritorio ?? true,
      filtros,
      grupos,
      crear: crearDesdeBoton,
      irAHoy: () => irAlDia(hoy),
      verVista: (v) => ir({ vista: v }),
      actualizar: datos.deEjemplo ? undefined : () => void actualizar(),
      verAtajos: () => setAyuda(true),
      irAAjustes: () => router.push('/ajustes'),
    });
  const accionesDelMenu = (evento: Evento) =>
    accionesDe(evento, {
      hoy,
      zona,
      editable,
      abrir: () => elegir(evento),
      editar: () => editarPropio(evento),
      eliminar: () => pedirEliminar(evento),
      alternarHecha: () => alternarHecha(evento),
      mover: (lugar) => moverEvento(evento, lugar),
      quitarDia: () => dejarSinDia(evento),
    });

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
        soloDatos={pregunta?.accion === 'mover'}
        propio={
          propioElegido && elegido.propio
            ? {
                repeticion:
                  propioElegido.repeticion &&
                  describirRepeticion(propioElegido.repeticion, propioElegido.dia),
                notas: propioElegido.notas,
                alEditar: () => editarPropio(elegido),
                alEliminar: () => pedirEliminar(elegido),
              }
            : undefined
        }
      />
      {pregunta && (
        <PreguntaDeSerie
          key={pregunta.accion}
          accion={pregunta.accion}
          alElegir={responder}
          alCancelar={olvidarPregunta}
        />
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
        setPreguntaAlGuardar(false);
        setError(null);
      }}
      alGuardar={() => void guardarBorrador()}
      alCancelar={descartar}
    />
  );
  const botones = (
    <BotonesDelFormulario
      error={error}
      alCancelar={preguntaAlGuardar ? () => setPreguntaAlGuardar(false) : descartar}
      alElegir={preguntaAlGuardar ? (que) => void guardarBorrador(que) : undefined}
    />
  );
  const series = new Set<string>();
  const proximos = conFecha
    .filter(
      (e) =>
        (e.todoElDia ? e.fin >= hoy : e.fin > ahora) && !estaHecha(e) && e.estado !== 'cancelada',
    )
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
    <div className="flex h-dvh" onContextMenu={alPedirMenu}>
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
            {panelDeFiltros}
            {datos.deEjemplo && (
              <p className="text-secundario mt-5 px-2 text-[13px] leading-[18px]">
                Datos de ejemplo. Los cambios se pierden al recargar.
              </p>
            )}
          </>
        }
      />

      <main className="lg:bg-superficie flex min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)]">
        <Cabecera
          titulo={soloAgenda ? 'Agenda' : tituloDe(vista, fecha)}
          soloAgenda={soloAgenda}
          vista={vista}
          alCambiarVista={(v) => ir({ vista: v })}
          alCambiarDePeriodo={cambiarDePeriodo}
          alIrAHoy={() => irAlDia(hoy)}
          alBuscar={() => setComandos(true)}
          alFiltrar={() => setFiltrosAbiertos(true)}
          actualizar={
            datos.deEjemplo ? undefined : { enCurso: actualizando, pedir: () => void actualizar() }
          }
          izquierda={{ abierta: izquierda, alternar: alternarIzquierda }}
          derecha={{ abierta: derecha, alternar: alternarDerecha }}
        />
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
          ) : vista === 'mes' && !escritorio ? (
            <MesDelCelular
              fecha={fecha}
              hoy={hoy}
              desde={desde}
              eventos={conFecha}
              alIrA={irAlDia}
              alCambiarDePeriodo={cambiarDePeriodo}
              {...comunes}
            />
          ) : (
            <Rejilla
              preferencias={preferencias}
              alIrAlDia={(dia) => ir({ vista: 'dia', fecha: dia })}
              vista={vista}
              fecha={fecha}
              ahora={ahora}
              eventos={conFecha}
              alMover={(clave, lugar) => {
                const evento = eventos.find((e) => claveDe(e) === clave);
                return evento ? moverEvento(evento, lugar) : false;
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
            <Boton
              className="mb-1"
              onClick={() => {
                setFiltrosAbiertos(false);
                setComandos(true);
              }}
            >
              <SearchIcon aria-hidden />
              Buscar o ir a una fecha
            </Boton>
            <div className="pb-[env(safe-area-inset-bottom)]">
              {porPlanificar}
              {panelDeFiltros}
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

      {menu && eventoDelMenu && (
        <MenuDelEvento
          key={`${menu.x},${menu.y}`}
          lugar={menu}
          titulo={eventoDelMenu.titulo}
          acciones={() => accionesDelMenu(eventoDelMenu)}
          alCerrar={() => setMenu(null)}
        />
      )}
      {comandos && (
        <MenuDeComandos
          hoy={hoy}
          minutosAhora={minutosDe(ahora, zona)}
          zona={zona}
          eventos={paraBuscar(visibles, hoy, zona)}
          ordenes={ordenes()}
          porDefecto={lugarParaCrear(ahora, zona, hoy, hoy)}
          alIrA={irAlDia}
          alAbrir={(evento) => {
            if (tieneFecha(evento))
              irAlDia(evento.todoElDia ? evento.inicio : diaDe(evento.inicio, zona));
            elegir(evento);
          }}
          alCrear={(lugar, titulo) => {
            ir({ fecha: lugar.dia });
            const b = nuevo(lugar, zona);
            abrirBorrador({ ...b, valores: { ...b.valores, titulo } });
          }}
          alCerrar={() => setComandos(false)}
        />
      )}
      <AyudaDeAtajos abierta={ayuda} alCambiar={setAyuda} />
    </div>
  );
}
