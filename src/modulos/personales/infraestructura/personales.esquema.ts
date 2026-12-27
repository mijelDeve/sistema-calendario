import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Repeticion } from '../dominio/repeticion';

/** Eventos propios: no existen en ningún otro lugar. Deben estar en los respaldos (§12). */
export const tablaDePersonales = pgTable(
  'eventos_personales',
  {
    id: uuid('id').primaryKey(),
    titulo: text('titulo').notNull(),
    dia: date('dia', { mode: 'string' }).notNull(),
    /** Desde la medianoche en `zona_horaria`. Nulo: todo el día. */
    minutos: integer('minutos'),
    /** Minutos si tiene hora; días si es de todo el día. */
    duracion: integer('duracion').notNull(),
    zonaHoraria: text('zona_horaria').notNull(),
    lugar: text('lugar'),
    notas: text('notas'),
    color: text('color'),
    repeticion: jsonb('repeticion').$type<Repeticion>(),
    excluidas: date('excluidas', { mode: 'string' })
      .array()
      .notNull()
      .default(sql`'{}'`),
    /** Calculado, para buscar por rango. Nulo: se repite sin fin. */
    ultimoDia: date('ultimo_dia', { mode: 'string' }),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull(),
    modificadoEn: timestamp('modificado_en', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('eventos_personales_titulo_check', sql`btrim(${t.titulo}) <> ''`),
    check('eventos_personales_minutos_check', sql`${t.minutos} between 0 and 1439`),
    check('eventos_personales_duracion_check', sql`${t.duracion} > 0`),
    index('eventos_personales_dias_idx').on(t.dia, t.ultimoDia),
  ],
);
