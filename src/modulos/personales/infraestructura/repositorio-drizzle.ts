import 'server-only';
import { and, asc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { sumarDias, type Dia } from '@/compartido/dominio/fechas';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { RepositorioDePersonales } from '../aplicacion/puertos/repositorio-de-personales';
import { ultimoDiaDe, type CambioDeEvento, type EventoPersonal } from '../dominio/evento-personal';
import { tablaDePersonales as t } from './personales.esquema';

export class RepositorioDePersonalesDrizzle implements RepositorioDePersonales {
  constructor(private readonly bd: BaseDeDatos) {}

  async enRango(desde: Dia, hasta: Dia): Promise<readonly EventoPersonal[]> {
    // Un día más a cada lado: la zona del evento puede ser otra
    const filas = await this.bd
      .select()
      .from(t)
      .where(
        and(
          lte(t.dia, sumarDias(hasta, 1)),
          or(isNull(t.ultimoDia), gte(t.ultimoDia, sumarDias(desde, -1))),
        ),
      )
      .orderBy(asc(t.dia), asc(t.id));
    return filas.map(
      ({ ultimoDia: _ultimo, creadoEn: _creado, modificadoEn: _modificado, ...evento }) => evento,
    );
  }

  async guardar(cambios: readonly CambioDeEvento[], cuando: Date) {
    await this.bd.transaction(async (tx) => {
      for (const { id, evento } of cambios) {
        if (!evento) {
          await tx.delete(t).where(eq(t.id, id));
          continue;
        }
        const { id: _id, ...campos } = evento;
        const fila = {
          ...campos,
          excluidas: [...evento.excluidas],
          ultimoDia: ultimoDiaDe(evento),
          modificadoEn: cuando,
        };
        await tx
          .insert(t)
          .values({ id, ...fila, creadoEn: cuando })
          .onConflictDoUpdate({ target: t.id, set: fila });
      }
    });
  }
}
