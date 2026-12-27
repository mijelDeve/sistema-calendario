import { connection } from 'next/server';
import { esDia } from '@/compartido/dominio/fechas';
import { verCalendario } from '@/composicion/calendario';
import { PantallaDeCalendario } from '@/modulos/agenda';

/** Agenda: la pantalla inicial del celular. En escritorio, el arranque lleva a la semana. */
export default async function PaginaDeAgenda({ searchParams }: PageProps<'/'>) {
  await connection();
  const { fecha } = await searchParams;
  const dia = esDia(fecha) ? { desde: fecha, hasta: fecha } : undefined;
  return <PantallaDeCalendario datos={await verCalendario(dia)} soloAgenda />;
}
