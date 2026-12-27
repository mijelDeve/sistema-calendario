'use client';

import { DropdownMenu } from 'radix-ui';
import { cn } from '@/compartido/interfaz/utilidades';

export interface AccionDeEvento {
  readonly nombre: string;
  readonly hacer: () => void;
  readonly peligro?: boolean;
  readonly desactivada?: boolean;
}

/** Las acciones del panel, junto al puntero. */
export function MenuDelEvento({
  lugar,
  titulo,
  acciones,
  alCerrar,
}: {
  lugar: { x: number; y: number };
  titulo: string;
  acciones: () => readonly AccionDeEvento[];
  alCerrar: () => void;
}) {
  return (
    <DropdownMenu.Root open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DropdownMenu.Trigger asChild>
        <span aria-hidden className="fixed size-0" style={{ left: lugar.x, top: lugar.y }} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          aria-label={titulo}
          align="start"
          sideOffset={2}
          collisionPadding={8}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="border-borde bg-superficie text-texto rounded-panel shadow-flotante z-50 min-w-[190px] border p-1.5"
        >
          {acciones().map((a) => (
            <DropdownMenu.Item
              key={a.nombre}
              disabled={a.desactivada}
              onSelect={a.hacer}
              className={cn(
                'rounded-control data-highlighted:bg-hundida data-disabled:text-tenue flex min-h-8 cursor-default items-center px-2.5 text-[14px] outline-none',
                a.peligro && 'text-peligro',
              )}
            >
              {a.nombre}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
