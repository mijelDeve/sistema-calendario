import { claveDe, type EventoConFecha } from './evento';

/** Reuniones y eventos personales con hora. Las tareas superpuestas no son un cruce (§8). */
const puedeCruzarse = (e: EventoConFecha) =>
  !e.todoElDia && e.estado !== 'cancelada' && (e.tipo === 'reunion' || e.tipo === 'personal');

/** Por clave de evento, los otros con los que se superpone. Consecutivos no es cruce. */
export function detectarCruces(eventos: readonly EventoConFecha[]): Map<string, EventoConFecha[]> {
  const cruces = new Map<string, EventoConFecha[]>();
  const anotar = (de: EventoConFecha, con: EventoConFecha) =>
    cruces.set(claveDe(de), [...(cruces.get(claveDe(de)) ?? []), con]);

  const ordenados = eventos
    .filter(puedeCruzarse)
    .map((e) => ({ e, inicio: Date.parse(e.inicio), fin: Date.parse(e.fin) }))
    .sort((a, b) => a.inicio - b.inicio);

  ordenados.forEach((a, i) => {
    for (const b of ordenados.slice(i + 1)) {
      if (b.inicio >= a.fin) break;
      if (b.fin <= a.inicio) continue;
      anotar(a.e, b.e);
      anotar(b.e, a.e);
    }
  });
  return cruces;
}
