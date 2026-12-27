import 'server-only';
import { and, eq, gte, isNull, lte, notInArray, or, sql } from 'drizzle-orm';
import { diasDelIntervalo, type Dia } from '@/compartido/dominio/fechas';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { CopiaLocal } from '../aplicacion/puertos/copia-local';
import type { EventoDeFuente, Rango } from '../aplicacion/puertos/fuente-de-eventos';
import type { FalloDeFuente, OrigenExterno } from '../dominio/estado-de-fuente';
import { tablaDeCopias as t, tablaDeFuentes } from './copia.esquema';

const POR_INSERCION = 500;
const tocaElRango = ({ desde, hasta }: Rango) =>
  and(lte(t.primerDia, hasta), gte(t.ultimoDia, desde));

const LO_NUEVO = {
  primerDia: sql`excluded.primer_dia`,
  ultimoDia: sql`excluded.ultimo_dia`,
  datos: sql`excluded.datos`,
};

export class CopiaLocalDrizzle implements CopiaLocal {
  constructor(
    private readonly bd: BaseDeDatos,
    private readonly zona: string,
  ) {}

  private filaDe(origen: OrigenExterno, datos: EventoDeFuente) {
    const dias =
      datos.inicio === null || datos.fin === null
        ? null
        : datos.todoElDia
          ? { primero: datos.inicio, ultimo: datos.fin }
          : diasDelIntervalo(datos.inicio, datos.fin, this.zona);
    return {
      origen,
      id: datos.id,
      primerDia: dias?.primero ?? null,
      ultimoDia: dias?.ultimo ?? null,
      datos,
    };
  }

  async guardar(evento: EventoDeFuente) {
    if (evento.origen === 'calendario') return;
    await this.bd
      .insert(t)
      .values(this.filaDe(evento.origen, evento))
      .onConflictDoUpdate({
        target: [t.origen, t.id],
        set: LO_NUEVO,
        // Los instantes se guardan todos con el mismo formato: se comparan como texto
        setWhere: sql`excluded.datos->>'modificadoEn' >= ${t.datos}->>'modificadoEn'`,
      });
  }

  async reemplazar(
    origen: OrigenExterno,
    rango: Rango,
    eventos: readonly EventoDeFuente[],
    conservar: readonly string[] | 'todo',
  ) {
    const filas = eventos.map((datos) => this.filaDe(origen, datos));
    await this.bd.transaction(async (tx) => {
      if (conservar !== 'todo') {
        const vigentes = [...eventos.map((e) => e.id), ...conservar];
        await tx
          .delete(t)
          .where(
            and(
              eq(t.origen, origen),
              or(tocaElRango(rango), isNull(t.primerDia)),
              vigentes.length > 0 ? notInArray(t.id, vigentes) : undefined,
            ),
          );
      }
      for (let i = 0; i < filas.length; i += POR_INSERCION) {
        await tx
          .insert(t)
          .values(filas.slice(i, i + POR_INSERCION))
          .onConflictDoUpdate({
            target: [t.origen, t.id],
            set: LO_NUEVO,
          });
      }
    });
  }

  async enRango(desde: Dia, hasta: Dia): Promise<readonly EventoDeFuente[]> {
    const filas = await this.bd
      .select({ datos: t.datos })
      .from(t)
      .where(tocaElRango({ desde, hasta }));
    return filas.map((f) => f.datos);
  }

  async sinDia(): Promise<readonly EventoDeFuente[]> {
    const filas = await this.bd.select({ datos: t.datos }).from(t).where(isNull(t.primerDia));
    return filas.map((f) => f.datos);
  }

  async anotarExito(origen: OrigenExterno, cuando: Date, omitidos: number) {
    const estado = { actualizadaEn: cuando, fallo: null, omitidos };
    await this.bd
      .insert(tablaDeFuentes)
      .values({ origen, ...estado })
      .onConflictDoUpdate({ target: tablaDeFuentes.origen, set: estado });
  }

  async anotarFallo(origen: OrigenExterno, fallo: FalloDeFuente) {
    await this.bd
      .insert(tablaDeFuentes)
      .values({ origen, fallo })
      .onConflictDoUpdate({ target: tablaDeFuentes.origen, set: { fallo } });
  }

  async estados() {
    return this.bd.select().from(tablaDeFuentes);
  }
}
