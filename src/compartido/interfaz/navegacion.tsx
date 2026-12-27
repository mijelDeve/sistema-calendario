'use client';

import { CalendarDaysIcon, ListIcon, PlusIcon, Settings2Icon, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SelectorSistemas } from './selector-de-sistemas';
import { cn } from './utilidades';

const enlaceLateral =
  'rounded-control text-texto aria-[current=page]:bg-acento-suave [@media(hover:hover)]:hover:bg-hundida flex min-h-8 items-center gap-2.5 px-2.5';
const enlaceInferior =
  'text-secundario aria-[current=page]:text-acento flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] leading-[14px] font-semibold';

const DESTINOS: { href: string; nombre: string; Icono: LucideIcon }[] = [
  { href: '/', nombre: 'Agenda', Icono: ListIcon },
  { href: '/calendario', nombre: 'Calendario', Icono: CalendarDaysIcon },
  { href: '/ajustes', nombre: 'Ajustes', Icono: Settings2Icon },
];

/**
 * Barra lateral en escritorio y barra inferior en el celular, igual que en los otros sistemas.
 * `lateral` es lo que la pantalla pone en la barra: mes pequeño, filtros y tareas sin día.
 */
export function Navegacion({
  lateral,
  lateralVisible = true,
  alCrear,
}: {
  lateral?: ReactNode;
  lateralVisible?: boolean;
  /** Crea un evento aquí mismo. Sin esto, «Crear» lleva a la agenda. */
  alCrear?: () => void;
}) {
  const ruta = usePathname();
  const actual = (href: string) => (ruta === href ? 'page' : undefined);

  const inferior = ({ href, nombre, Icono }: (typeof DESTINOS)[number]) => (
    <Link key={href} href={href} aria-current={actual(href)} className={enlaceInferior}>
      <Icono className="size-5" aria-hidden />
      {nombre}
    </Link>
  );
  const crear = (
    <>
      <span className="bg-acento text-acento-texto grid h-[22px] w-9 place-items-center rounded-full">
        <PlusIcon className="size-4" strokeWidth={2.75} aria-hidden />
      </span>
      Crear
    </>
  );

  return (
    <>
      <aside
        className={cn(
          'border-borde sticky top-0 hidden h-dvh w-[256px] shrink-0 flex-col border-r px-3 py-4',
          lateralVisible && 'lg:flex',
        )}
      >
        <div className="flex items-start justify-between pb-3 pl-2.5">
          <Link href="/calendario" className="rounded-control text-[15px] font-semibold">
            Calendario
          </Link>
          <SelectorSistemas className="-my-2" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{lateral}</div>
        <nav
          aria-label="Principal"
          className="border-borde mt-2 flex flex-col gap-0.5 border-t pt-2"
        >
          {/* En escritorio, la agenda es una vista más del calendario */}
          {DESTINOS.slice(lateral ? 2 : 1).map(({ href, nombre, Icono }) => (
            <Link key={href} href={href} aria-current={actual(href)} className={enlaceLateral}>
              <Icono className="text-secundario size-[18px]" aria-hidden />
              {nombre}
            </Link>
          ))}
        </nav>
      </aside>

      <nav
        aria-label="Principal"
        className="border-borde bg-superficie fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {DESTINOS.slice(0, 2).map(inferior)}
        {alCrear ? (
          <button type="button" onClick={alCrear} className={enlaceInferior}>
            {crear}
          </button>
        ) : (
          <Link href="/?crear=si" className={enlaceInferior}>
            {crear}
          </Link>
        )}
        {DESTINOS.slice(2).map(inferior)}
        <SelectorSistemas
          conEtiqueta
          className={`pulsable size-auto rounded-none [@media(hover:hover)]:hover:bg-transparent ${enlaceInferior}`}
        />
      </nav>
    </>
  );
}
