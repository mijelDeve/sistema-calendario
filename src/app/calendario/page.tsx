import { connection } from 'next/server';
import { esDia } from '@/compartido/dominio/fechas';
import { verCalendario } from '@/composicion/calendario';
import { PantallaDeCalendario } from '@/modulos/agenda';

export default async function PaginaDeCalendario({ searchParams }: PageProps<'/calendario'>) {
  await connection();
  const { fecha } = await searchParams;
  const dia = esDia(fecha) ? { desde: fecha, hasta: fecha } : undefined;
  return <PantallaDeCalendario datos={await verCalendario(dia)} />;
}
