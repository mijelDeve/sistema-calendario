import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { EventoDeFuente } from '../aplicacion/puertos/fuente-de-eventos';

/** Copia desechable de los otros sistemas: si se vacía, se vuelve a descargar. */
export const tablaDeCopias = pgTable(
  'eventos_copiados',
  {
    origen: text('origen').notNull(),
    id: text('id').notNull(),
    /** Días que toca en `APP_TIMEZONE`, ambos incluidos. Nulos en una tarea sin día. */
    primerDia: date('primer_dia', { mode: 'string' }),
    ultimoDia: date('ultimo_dia', { mode: 'string' }),
    datos: jsonb('datos').$type<EventoDeFuente>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.origen, t.id] }),
    check('eventos_copiados_origen_check', sql`${t.origen} <> 'calendario'`),
    check('eventos_copiados_dias_check', sql`(${t.primerDia} is null) = (${t.ultimoDia} is null)`),
    index('eventos_copiados_dias_idx').on(t.primerDia, t.ultimoDia),
  ],
);

export const tablaDeFuentes = pgTable('fuentes', {
  origen: text('origen').primaryKey(),
  actualizadaEn: timestamp('actualizada_en', { withTimezone: true }),
  fallo: text('fallo'),
  omitidos: integer('omitidos').notNull().default(0),
});
