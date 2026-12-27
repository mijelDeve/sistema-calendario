import { connection } from 'next/server';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { SelectorDeTema } from '@/compartido/interfaz/selector-de-tema';
import { verCalendario } from '@/composicion/calendario';
import { PreferenciasDelCalendario } from '@/modulos/agenda';
import { Conexiones } from '@/modulos/fuentes';

export const metadata = { title: 'Ajustes' };

export default async function PaginaDeAjustes() {
  await connection();
  const { agenda, fuentes, deEjemplo } = await verCalendario();
  return (
    <div className="flex min-h-dvh">
      <Navegacion />
      <main className="w-full min-w-0 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-6 lg:pb-8">
        <h1 className="mb-6 text-[22px] leading-7 font-semibold">Ajustes</h1>
        <SelectorDeTema />
        <PreferenciasDelCalendario />
        <Conexiones fuentes={fuentes} ahora={agenda.ahora} deEjemplo={deEjemplo} />
      </main>
    </div>
  );
}
