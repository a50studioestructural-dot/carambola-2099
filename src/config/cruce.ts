/**
 * El cruce de la Fase 1. Metros; el centro del cruce es (0, 0).
 * El jugador llega desde +z y avanza hacia -z. Se circula por la derecha.
 */
export type Eje = 'x' | 'z';

export interface Carril {
  eje: Eje;
  /** Posición lateral del carril. */
  lado: number;
  /** Sentido de avance sobre el eje. */
  sentido: 1 | -1;
}

export interface DatosCruce {
  semilla: number;
  vehiculos: number;
  /** Segundos que tarda en repetirse el tráfico antes del primer impacto. */
  periodo: number;
  velocidad: Record<Eje, number>;
  /** Separación mínima entre vehículos del mismo carril (m). */
  separacion: number;
  /** Margen de seguridad al cruzarse dos carriles (m). */
  margenCruce: number;
  carriles: Carril[];
}

export const CRUCE: DatosCruce = {
  // Elegida midiendo: entrar a fondo casi siempre choca, pero el momento cambia mucho el resultado.
  semilla: 2107,
  vehiculos: 40,
  periodo: 15,
  velocidad: { x: 17, z: 15 },
  separacion: 7,
  margenCruce: 0.8,
  carriles: [
    { eje: 'x', lado: -5.4, sentido: -1 },
    { eje: 'x', lado: -1.9, sentido: -1 },
    { eje: 'x', lado: 1.9, sentido: 1 },
    { eje: 'x', lado: 5.4, sentido: 1 },
    { eje: 'z', lado: -5.4, sentido: 1 },
    { eje: 'z', lado: -1.9, sentido: 1 },
  ],
};

/** Medidas del escenario. */
export const ESCENARIO = {
  /** Media anchura de cada avenida. */
  mediaCalle: 7.6,
  /** Distancia del eje de la calle a los edificios. */
  fachada: 15,
  /** Boca de los túneles por donde entra y sale el tráfico. */
  tunel: { x: 117, z: 102, fondo: 21, alto: 6 },
  /** Final de la calle a la que sigue el jugador si no choca. */
  finNorte: -150,
  rampa: { x: 3.7, ancho: 7.4, zBaja: 58, zAlta: 168, zFin: 206, alto: 11, muro: 1 },
  salida: { x: 3.7, z: 197 },
};

/** Altura de la rampa de aproximación en un punto z. */
export function alturaRampa(z: number): number {
  const { zBaja, zAlta, alto } = ESCENARIO.rampa;
  const t = Math.min(1, Math.max(0, (z - zBaja) / (zAlta - zBaja)));
  return alto * t * t * (3 - 2 * t);
}
