'use client';

import { RefreshCwIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { cn } from '@/compartido/interfaz/utilidades';
import { antiguedad, estaDesactualizada, type EstadoDeFuente } from '../dominio/estado-de-fuente';
import { actualizarFuentes } from './acciones';
import { describirFallo, NOMBRE_DE_FUENTE } from './textos';

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

function resumen(f: EstadoDeFuente, ahora: string): string {
  if (!f.conectada) return 'Sin conectar. Faltan su dirección y su clave en el archivo .env.';
  if (estaDesactualizada(f, ahora))
    return mayuscula(describirFallo(f, ahora).slice(NOMBRE_DE_FUENTE[f.origen].length + 2));
  return `Actualizado ${antiguedad(f.actualizadaEn!, ahora)}.`;
}

/** Estado de cada sistema conectado y botón para actualizar ahora. */
export function Conexiones(iniciales: {
  fuentes: readonly EstadoDeFuente[];
  ahora: string;
  deEjemplo: boolean;
}) {
  const [{ fuentes, ahora }, setDatos] = useState(iniciales);
  const [actualizando, iniciar] = useTransition();
  const actualizar = () =>
    iniciar(async () => {
      try {
        const datos = await actualizarFuentes();
        setDatos({ ...datos, deEjemplo: iniciales.deEjemplo });
      } catch {
        toast.error('El calendario no responde.');
      }
    });

  return (
    <section aria-labelledby="titulo-conexiones" className="mt-8 max-w-[560px]">
      <h2 id="titulo-conexiones" className="text-[15px] font-semibold">
        Sistemas conectados
      </h2>
      {iniciales.deEjemplo ? (
        <p className="text-secundario mt-2">Se muestran datos de ejemplo.</p>
      ) : (
        <>
          <ul className="border-borde mt-2 border-t">
            {fuentes.map((f) => (
              <li key={f.origen} className="border-borde border-b py-3">
                <span className="block font-[560]">{NOMBRE_DE_FUENTE[f.origen]}</span>
                <span
                  className={cn(
                    'cifras block text-[13px] leading-[18px]',
                    estaDesactualizada(f, ahora) ? 'text-aviso' : 'text-secundario',
                  )}
                >
                  {resumen(f, ahora)}
                </span>
                {f.omitidos > 0 && (
                  <span className="text-aviso cifras block text-[13px] leading-[18px]">
                    {f.omitidos === 1
                      ? '1 evento omitido por tener datos inválidos.'
                      : `${f.omitidos} eventos omitidos por tener datos inválidos.`}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {fuentes.some((f) => f.conectada) && (
            <Boton className="mt-4" onClick={actualizar} disabled={actualizando}>
              <RefreshCwIcon aria-hidden className={cn(actualizando && 'animate-spin')} />
              {actualizando ? 'Actualizando…' : 'Actualizar ahora'}
            </Boton>
          )}
        </>
      )}
    </section>
  );
}
