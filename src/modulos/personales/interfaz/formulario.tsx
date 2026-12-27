'use client';

import { CheckIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { CAMPO } from '@/compartido/interfaz/campo';
import { DIAS } from '@/compartido/interfaz/textos-de-fecha';
import { cn } from '@/compartido/interfaz/utilidades';
import { COLORES, crearEventoPersonal, type ErrorDeEvento } from '../dominio/evento-personal';
import { FRECUENCIAS } from '../dominio/repeticion';
import { describirRepeticion, UNIDAD } from './textos';
import {
  alCambiarInicio,
  alCambiarTodoElDia,
  eventoDe,
  type Borrador,
  type Valores,
} from './valores';

/** En el panel angosto no cabe el reloj del navegador: la hora se escribe. */
const HORA = 'max-w-[45%] lg:max-w-[40%] lg:[&::-webkit-calendar-picker-indicator]:hidden';
const ID = 'formulario-de-evento';
const NOMBRE_DE_COLOR: Record<(typeof COLORES)[number], string> = {
  '#2F6FB5': 'Azul',
  '#17766B': 'Verde azulado',
  '#4C7A28': 'Verde',
  '#9A6B00': 'Mostaza',
  '#B4532A': 'Naranja',
  '#B3364B': 'Rojo',
  '#8A4FA3': 'Morado',
};

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="pb-1 text-[13px] font-medium">{titulo}</legend>
      {children}
    </fieldset>
  );
}

/** Los campos de un evento, iguales en el panel de escritorio y en el del celular. */
export function Formulario({
  borrador,
  error,
  colorDe,
  alCambiar,
  alGuardar,
  alCancelar,
}: {
  borrador: Borrador;
  error: ErrorDeEvento | null;
  /** El color, legible en ambos temas. */
  colorDe: (hex: string | undefined) => string;
  alCambiar: (valores: Valores) => void;
  alGuardar: () => void;
  alCancelar: () => void;
}) {
  const v = borrador.valores;
  const poner = (cambios: Partial<Valores>) => alCambiar({ ...v, ...cambios });
  const mal = (campo: string) => (error?.campo === campo ? true : undefined);
  const previa = crearEventoPersonal({ ...eventoDe(borrador), titulo: v.titulo.trim() || '-' });
  const regla = previa.ok ? previa.valor.repeticion : null;

  return (
    <form
      id={ID}
      noValidate
      onSubmit={(envio) => {
        envio.preventDefault();
        alGuardar();
      }}
      onKeyDown={(tecla) => {
        if (tecla.key !== 'Escape') return;
        tecla.stopPropagation();
        alCancelar();
      }}
      className="flex flex-col gap-4"
    >
      <input
        id="titulo-del-evento"
        data-enfoque
        aria-label="Título"
        placeholder="Título"
        autoComplete="off"
        maxLength={200}
        aria-invalid={mal('titulo')}
        value={v.titulo}
        onChange={(e) => poner({ titulo: e.target.value })}
        className={cn(CAMPO, 'font-[560]')}
      />

      <div className="flex flex-col gap-3">
        <label className="flex min-h-11 items-center gap-2.5 lg:min-h-8">
          <input
            type="checkbox"
            className="accent-acento size-[18px]"
            checked={v.todoElDia}
            onChange={(e) => alCambiar(alCambiarTodoElDia(v, e.target.checked))}
          />
          Todo el día
        </label>
        <Grupo titulo="Empieza">
          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Día de inicio"
              aria-invalid={mal('dia')}
              value={v.dia}
              onChange={(e) => alCambiar(alCambiarInicio(v, { dia: e.target.value }))}
              className={CAMPO}
            />
            {!v.todoElDia && (
              <input
                type="time"
                aria-label="Hora de inicio"
                aria-invalid={mal('dia')}
                value={v.hora}
                onChange={(e) => alCambiar(alCambiarInicio(v, { hora: e.target.value }))}
                className={cn(CAMPO, HORA)}
              />
            )}
          </div>
        </Grupo>
        <Grupo titulo="Termina">
          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Día de fin"
              aria-invalid={mal('fin')}
              min={v.dia}
              value={v.diaFin}
              onChange={(e) => poner({ diaFin: e.target.value })}
              className={CAMPO}
            />
            {!v.todoElDia && (
              <input
                type="time"
                aria-label="Hora de fin"
                aria-invalid={mal('fin')}
                value={v.horaFin}
                onChange={(e) => poner({ horaFin: e.target.value })}
                className={cn(CAMPO, HORA)}
              />
            )}
          </div>
        </Grupo>
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-[13px] font-medium">
          <span className="block pb-1">Repetir</span>
          <select
            className={CAMPO}
            value={v.repite}
            onChange={(e) => poner({ repite: e.target.value as Valores['repite'] })}
          >
            <option value="no">No se repite</option>
            {FRECUENCIAS.map((f) => (
              <option key={f} value={f}>
                Cada {UNIDAD[f][0]}
              </option>
            ))}
          </select>
        </label>
        {v.repite !== 'no' && (
          <>
            <label className="flex items-center gap-2">
              Cada
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                aria-label="Cada cuánto se repite"
                aria-invalid={mal('cada')}
                value={v.cada}
                onChange={(e) => poner({ cada: e.target.value })}
                className={cn(CAMPO, 'w-20')}
              />
              {UNIDAD[v.repite][v.cada === '1' ? 0 : 1]}
            </label>
            {v.repite === 'semanal' && (
              <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-1">
                {DIAS.map((nombre, d) => {
                  const elegido = v.diasSemana.includes(d);
                  return (
                    <button
                      key={nombre}
                      type="button"
                      aria-label={nombre}
                      aria-pressed={elegido}
                      onClick={() => {
                        const otros = v.diasSemana.filter((x) => x !== d);
                        // Al menos un día
                        if (elegido && otros.length === 0) return;
                        poner({
                          diasSemana: elegido ? otros : [...otros, d].sort((a, b) => a - b),
                        });
                      }}
                      className={cn(
                        'rounded-control border-borde-fuerte min-h-11 border text-[13px] font-semibold uppercase lg:min-h-8',
                        elegido && 'bg-acento border-acento text-acento-texto',
                      )}
                    >
                      {nombre.charAt(0)}
                    </button>
                  );
                })}
              </div>
            )}
            <Grupo titulo="Deja de repetirse">
              <div className="flex gap-2">
                <select
                  aria-label="Fin de la repetición"
                  className={CAMPO}
                  value={v.conFin ? 'dia' : 'nunca'}
                  onChange={(e) => poner({ conFin: e.target.value === 'dia' })}
                >
                  <option value="nunca">Nunca</option>
                  <option value="dia">En una fecha</option>
                </select>
                {v.conFin && (
                  <input
                    type="date"
                    aria-label="Se repite hasta el día"
                    aria-invalid={mal('hasta')}
                    min={v.dia}
                    value={v.hasta}
                    onChange={(e) => poner({ hasta: e.target.value })}
                    className={CAMPO}
                  />
                )}
              </div>
            </Grupo>
            {previa.ok && regla && (
              <p className="text-secundario text-[13px] leading-[18px]">
                {describirRepeticion(regla, previa.valor.dia)}.
              </p>
            )}
          </>
        )}
      </div>

      <label className="text-[13px] font-medium">
        <span className="block pb-1">Lugar</span>
        <input
          autoComplete="off"
          maxLength={300}
          value={v.lugar}
          onChange={(e) => poner({ lugar: e.target.value })}
          className={CAMPO}
        />
      </label>

      <Grupo titulo="Color">
        <div className="-mx-1.5 flex flex-wrap">
          {[null, ...COLORES].map((color) => (
            <label
              key={color ?? 'ninguno'}
              style={{ color: colorDe(color ?? undefined) }}
              className="has-focus-visible:outline-acento rounded-control grid size-11 cursor-pointer place-items-center has-focus-visible:outline-2 lg:size-[30px]"
            >
              <input
                type="radio"
                name="color"
                className="sr-only"
                aria-label={color ? NOMBRE_DE_COLOR[color] : 'Gris'}
                checked={v.color === color}
                onChange={() => poner({ color })}
              />
              <span
                aria-hidden
                className="grid size-6 place-items-center rounded-full bg-current lg:size-5"
              >
                {v.color === color && (
                  <CheckIcon className="text-superficie size-4 lg:size-3.5" strokeWidth={3.5} />
                )}
              </span>
            </label>
          ))}
        </div>
      </Grupo>

      <label className="text-[13px] font-medium">
        <span className="block pb-1">Notas</span>
        <textarea
          rows={3}
          maxLength={5000}
          value={v.notas}
          onChange={(e) => poner({ notas: e.target.value })}
          className={cn(CAMPO, 'block resize-y py-2')}
        />
      </label>
    </form>
  );
}

/** Aparte del formulario: en el celular van al pie del panel, siempre a la vista. */
export function BotonesDelFormulario({
  error,
  alCancelar,
  alElegir,
}: {
  error: ErrorDeEvento | null;
  alCancelar: () => void;
  /** En una serie, en vez de «Guardar» se pregunta qué fechas cambian. */
  alElegir?: (que: 'fecha' | 'serie') => void;
}) {
  return (
    <>
      <p role="alert" className="text-peligro w-full text-[13px] leading-[18px] empty:hidden">
        {error?.mensaje}
      </p>
      {alElegir ? (
        <>
          <p className="w-full font-semibold">¿Qué quieres cambiar?</p>
          <Boton variante="principal" autoFocus onClick={() => alElegir('fecha')}>
            Solo esta fecha
          </Boton>
          <Boton onClick={() => alElegir('serie')}>Toda la serie</Boton>
        </>
      ) : (
        <Boton type="submit" form={ID} variante="principal">
          Guardar
        </Boton>
      )}
      <Boton variante={alElegir ? 'fantasma' : 'secundario'} onClick={alCancelar}>
        {alElegir ? 'Volver' : 'Cancelar'}
      </Boton>
    </>
  );
}
