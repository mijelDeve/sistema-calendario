import type { Reloj } from '@/compartido/dominio/reloj';

export class RelojDelSistema implements Reloj {
  constructor(readonly zonaHoraria: string) {}

  ahora(): Date {
    return new Date();
  }
}

/** Siempre la misma hora: para que los e2e y las capturas no dependan del día en que corren. */
export class RelojDetenido implements Reloj {
  constructor(
    readonly zonaHoraria: string,
    private readonly instante: string,
  ) {}

  ahora(): Date {
    return new Date(this.instante);
  }
}
