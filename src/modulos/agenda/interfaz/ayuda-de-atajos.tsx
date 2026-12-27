'use client';

import { Hoja } from '@/compartido/interfaz/hoja';
import { ATAJOS } from './use-atajos';

export function AyudaDeAtajos({
  abierta,
  alCambiar,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
}) {
  return (
    <Hoja abierta={abierta} alCambiar={alCambiar} titulo="Atajos de teclado">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2.5">
        {ATAJOS.map(([teclas, accion]) => (
          <div key={teclas} className="contents">
            <dt>
              <kbd className="bg-hundida rounded-[6px] px-2 py-0.5 [font-family:inherit] text-[13px] font-semibold whitespace-nowrap">
                {teclas}
              </kbd>
            </dt>
            <dd>{accion}</dd>
          </div>
        ))}
      </dl>
    </Hoja>
  );
}
