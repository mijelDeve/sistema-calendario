'use client';

import { CAMPO } from '@/compartido/interfaz/campo';
import { preferir, usePreferencias } from '@/compartido/interfaz/preferencias';
import { cn } from '@/compartido/interfaz/utilidades';
import { horaVisible } from './formato';
import { esVista, FIJAS, nombreDeVista } from './vistas';

const HORAS = Array.from({ length: 25 }, (_, h) => h);
const CASILLA = 'flex min-h-11 items-center gap-2.5 lg:min-h-9';

/** Cómo se ve el calendario en este dispositivo (§9). */
export function PreferenciasDelCalendario() {
  const p = usePreferencias();
  const horas = (desde: number, hasta: number) =>
    HORAS.filter((h) => h >= desde && h <= hasta).map((h) => (
      <option key={h} value={h}>
        {h === 24 ? 'Medianoche' : horaVisible(h * 60)}
      </option>
    ));
  return (
    <section aria-labelledby="titulo-preferencias" className="mt-8 max-w-[420px]">
      <h2 id="titulo-preferencias" className="text-[15px] font-semibold">
        Calendario
      </h2>
      <p className="text-secundario mt-0.5 text-[14px]">Se guarda en este dispositivo.</p>
      <div className="mt-3 flex flex-col gap-4">
        <label className="text-[14px] font-medium">
          <span className="block pb-1">Vista inicial en escritorio</span>
          <select
            className={CAMPO}
            value={esVista(p.vistaInicial) ? p.vistaInicial : 'semana'}
            onChange={(e) => preferir({ vistaInicial: e.target.value })}
          >
            {FIJAS.map((v) => (
              <option key={v} value={v}>
                {nombreDeVista(v)}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="pb-1 text-[14px] font-medium">Horario visible</legend>
          <div className="flex items-center gap-2">
            <select
              aria-label="Desde"
              className={cn(CAMPO, 'min-w-0 flex-1')}
              value={p.desde}
              onChange={(e) => preferir({ desde: Number(e.target.value) })}
            >
              {horas(0, p.hasta - 1)}
            </select>
            a
            <select
              aria-label="Hasta"
              className={cn(CAMPO, 'min-w-0 flex-1')}
              value={p.hasta}
              onChange={(e) => preferir({ hasta: Number(e.target.value) })}
            >
              {horas(p.desde + 1, 24)}
            </select>
          </div>
          <p className="text-secundario mt-1 text-[13px] leading-[18px]">
            Si hay algo fuera de este horario, la vista se amplía para mostrarlo.
          </p>
        </fieldset>
        <div>
          <label className={CASILLA}>
            <input
              type="checkbox"
              className="accent-acento size-[18px] shrink-0"
              checked={p.finesDeSemana}
              onChange={(e) => preferir({ finesDeSemana: e.target.checked })}
            />
            Mostrar sábado y domingo en la semana y el mes
          </label>
          <label className={CASILLA}>
            <input
              type="checkbox"
              className="accent-acento size-[18px] shrink-0"
              checked={p.reloj12}
              onChange={(e) => preferir({ reloj12: e.target.checked })}
            />
            Hora de 12 horas (3:00 pm)
          </label>
        </div>
      </div>
    </section>
  );
}
