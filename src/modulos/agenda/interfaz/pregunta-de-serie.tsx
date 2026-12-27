'use client';

import { Boton } from '@/compartido/interfaz/boton';

/** Un evento suelto se cambia o se elimina al momento y se puede deshacer. En una serie, se elige qué. */
export function PreguntaDeSerie({
  accion,
  alElegir,
  alCancelar,
}: {
  accion: 'mover' | 'eliminar';
  alElegir: (que: 'fecha' | 'serie') => void;
  alCancelar: () => void;
}) {
  const variante = accion === 'eliminar' ? 'peligro' : 'secundario';
  return (
    <section aria-labelledby="titulo-de-serie" className="border-borde mt-5 border-t pt-4">
      <h3 id="titulo-de-serie" className="pb-2 font-semibold">
        ¿Qué quieres {accion}?
      </h3>
      <div className="flex flex-col items-start gap-2">
        <Boton variante={variante} autoFocus onClick={() => alElegir('fecha')}>
          Solo esta fecha
        </Boton>
        <Boton variante={variante} onClick={() => alElegir('serie')}>
          Toda la serie
        </Boton>
        <Boton variante="fantasma" onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </section>
  );
}
