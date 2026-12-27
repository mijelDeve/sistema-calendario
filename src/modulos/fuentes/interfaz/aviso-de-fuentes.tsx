'use client';

import { TriangleAlertIcon } from 'lucide-react';
import Link from 'next/link';
import { estaDesactualizada, type EstadoDeFuente } from '../dominio/estado-de-fuente';
import { describirFallo } from './textos';

/** Una línea discreta: lo que se ve puede no ser lo actual. Si todo va bien, no aparece. */
export function AvisoDeFuentes({
  fuentes,
  ahora,
  sinServidor,
}: {
  fuentes: readonly EstadoDeFuente[];
  ahora: string;
  sinServidor: boolean;
}) {
  const sinConectar = fuentes.length > 0 && fuentes.every((f) => !f.conectada);
  const lineas = sinServidor
    ? ['El calendario no responde. Se muestra lo último que cargó.']
    : fuentes.filter((f) => estaDesactualizada(f, ahora)).map((f) => describirFallo(f, ahora));
  return (
    <div role="status">
      {(sinConectar || lineas.length > 0) && (
        <div className="border-borde text-aviso flex gap-2 border-y px-5 py-2 text-[13px] leading-[18px] lg:px-4">
          <TriangleAlertIcon aria-hidden className="mt-px size-4 shrink-0" />
          <div className="cifras">
            {sinConectar && !sinServidor ? (
              <p>
                Todavía no hay sistemas conectados.{' '}
                <Link href="/ajustes" className="underline underline-offset-2">
                  Ver Ajustes
                </Link>
              </p>
            ) : (
              lineas.map((linea) => <p key={linea}>{linea}</p>)
            )}
          </div>
        </div>
      )}
    </div>
  );
}
