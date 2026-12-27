import {
  BanknoteIcon,
  CheckIcon,
  DiamondIcon,
  FlagIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/compartido/interfaz/utilidades';
import { estaHecha, type Evento, type TipoDeEvento } from '../dominio/evento';

const ICONOS: Record<Exclude<TipoDeEvento, 'tarea'>, LucideIcon> = {
  reunion: UsersIcon,
  hito: DiamondIcon,
  entrega: FlagIcon,
  cobro: BanknoteIcon,
  personal: UserIcon,
};

/** El dibujo de la casilla. Quien lo usa decide si se puede pulsar. */
export function Casilla({ hecha, className }: { hecha: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] border-(--c)',
        hecha && 'bg-(--c)',
        className,
      )}
    >
      {hecha && <CheckIcon className="text-superficie size-[75%]" strokeWidth={4} />}
    </span>
  );
}

/** El tipo se reconoce por la forma, no por el color (docs/diseno.md). */
export function Simbolo({ evento, className }: { evento: Evento; className?: string }) {
  if (evento.tipo === 'tarea') return <Casilla hecha={estaHecha(evento)} className={className} />;
  const Icono = ICONOS[evento.tipo];
  return <Icono aria-hidden className={cn('size-4 shrink-0 text-(--c)', className)} />;
}
