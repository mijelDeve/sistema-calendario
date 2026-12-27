import { NextResponse, type NextRequest } from 'next/server';
import { leerHosts, rechazar } from '@/compartido/infraestructura/acceso-por-red';

const MENSAJES = {
  host: 'Dirección no permitida. Agrégala a APP_HOSTS.',
  origen: 'Origen no permitido.',
} as const;

/** Se ejecuta antes de cada petición: solo pasan los Host configurados y las escrituras de la app. */
export function proxy(peticion: NextRequest) {
  const motivo = rechazar(
    {
      metodo: peticion.method,
      host: peticion.headers.get('host'),
      origen: peticion.headers.get('origin'),
    },
    leerHosts(process.env.APP_HOSTS),
  );
  if (motivo) return new NextResponse(MENSAJES[motivo], { status: 403 });
  return NextResponse.next();
}
