/** Tipos de vehículo: tamaño (metros), peso (kg) y puntos. */
export type TipoVehiculo = 'auto' | 'camioneta' | 'autobus' | 'trailer' | 'pipa';

export interface DatosVehiculo {
  nombre: string;
  plural: string;
  largo: number;
  ancho: number;
  alto: number;
  masa: number;
  puntos: number;
  /** Daño que aguanta antes de explotar. */
  resistencia: number;
  /** Qué tan seguido aparece en el tráfico. */
  frecuencia: number;
  colores: number[];
  /** Cuántos hay siempre, como mínimo, en un cruce. */
  minimo?: number;
}

export const VEHICULOS: Record<TipoVehiculo, DatosVehiculo> = {
  auto: {
    nombre: 'Auto', plural: 'Autos', largo: 4.5, ancho: 1.95, alto: 1.4, masa: 1300, puntos: 500, resistencia: 30, frecuencia: 0.56,
    colores: [0xe8eef2, 0xa98bff, 0x2fb8ff, 0xffc531, 0x7a8794, 0x38d9a0],
  },
  camioneta: {
    nombre: 'Camioneta', plural: 'Camionetas', largo: 5.6, ancho: 2.1, alto: 2.3, masa: 2300, puntos: 800, resistencia: 38, frecuencia: 0.22,
    colores: [0xf5f0e6, 0xff8a3c, 0x5868ff, 0x2c3640],
  },
  autobus: {
    nombre: 'Autobús', plural: 'Autobuses', largo: 11.5, ancho: 2.5, alto: 3.2, masa: 9500, puntos: 2000, resistencia: 62, frecuencia: 0.12,
    colores: [0x19c2b0, 0xe64a8d, 0xf2f2f2],
  },
  trailer: {
    nombre: 'Tráiler', plural: 'Tráileres', largo: 14, ancho: 2.55, alto: 3.8, masa: 14000, puntos: 3000, resistencia: 78, frecuencia: 0.1,
    colores: [0xd6dde2, 0xc8443a, 0x2b5fb0],
  },
  // Lleva combustible: pocos golpes bastan para que explote, y arrasa con todo alrededor.
  pipa: {
    nombre: 'Pipa', plural: 'Pipas', largo: 12, ancho: 2.55, alto: 3.5, masa: 12000, puntos: 2500, resistencia: 24, frecuencia: 0.03,
    colores: [0xffa21a], minimo: 2,
  },
};

export const TIPOS = Object.keys(VEHICULOS) as TipoVehiculo[];

/** El auto del jugador. */
export const JUGADOR = { largo: 4.7, ancho: 2.05, alto: 1.25, color: 0xff2e63 };
