'use client';

import { Boton } from '@/compartido/interfaz/boton';

/** Un evento suelto se elimina al momento y se puede deshacer. En una serie, se elige qué. */
export function PreguntaDeSerie({
  alElegir,
  alCancelar,
}: {
  alElegir: (que: 'fecha' | 'serie') => void;
  alCancelar: () => void;
}) {
  return (
    <section aria-labelledby="titulo-eliminar" className="border-borde mt-5 border-t pt-4">
      <h3 id="titulo-eliminar" className="pb-2 font-semibold">
        ¿Qué quieres eliminar?
      </h3>
      <div className="flex flex-col items-start gap-2">
        <Boton variante="peligro" autoFocus onClick={() => alElegir('fecha')}>
          Solo esta fecha
        </Boton>
        <Boton variante="peligro" onClick={() => alElegir('serie')}>
          Toda la serie
        </Boton>
        <Boton variante="fantasma" onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </section>
  );
}
