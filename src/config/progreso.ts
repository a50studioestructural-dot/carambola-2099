import type { Medalla } from './autos';

/** Medallas del cruce, créditos y premios. */
export const MEDALLAS: Medalla[] = ['bronce', 'plata', 'oro'];
export const NOMBRE_MEDALLA: Record<Medalla, string> = { bronce: 'Bronce', plata: 'Plata', oro: 'Oro' };

export type IdCruce = 'avenidas';
export const CRUCES: Record<IdCruce, { nombre: string; medallas: Record<Medalla, number> }> = {
  avenidas: { nombre: 'Doce carriles', medallas: { bronce: 350000, plata: 650000, oro: 950000 } },
};

export const CREDITOS = {
  /** Puntos que valen un crédito. */
  puntosPorCredito: 1000,
  /** Premio único la primera vez que se gana cada medalla. */
  medalla: { bronce: 1000, plata: 2500, oro: 5000 } as Record<Medalla, number>,
};
