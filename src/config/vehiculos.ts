/** Tipos de vehículo: tamaño (metros), peso (kg) y puntos. */
export type TipoVehiculo =
  | 'auto' | 'deportivo' | 'camioneta' | 'autobus' | 'trailer' | 'volteo' | 'tractor' | 'pipa'
  | 'cohetes' | 'iman' | 'valores' | 'energia';

/** Vehículos bonus: al chocarlos hacen algo extra. */
export type Bonus = 'cohetes' | 'iman' | 'valores' | 'energia';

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
  bonus?: Bonus;
}

export const VEHICULOS: Record<TipoVehiculo, DatosVehiculo> = {
  auto: {
    nombre: 'Auto', plural: 'Autos', largo: 4.5, ancho: 1.95, alto: 1.4, masa: 1300, puntos: 500, resistencia: 30, frecuencia: 0.44,
    colores: [0xe8eef2, 0xa98bff, 0x2fb8ff, 0xffc531, 0x7a8794, 0x38d9a0],
  },
  deportivo: {
    nombre: 'Deportivo', plural: 'Deportivos', largo: 4.6, ancho: 2, alto: 1.26, masa: 1250, puntos: 1200, resistencia: 26, frecuencia: 0.13,
    colores: [0xffd60a, 0xe5383b, 0x12b5cb, 0xf8f9fa, 0x7cff4f],
  },
  camioneta: {
    nombre: 'Camioneta', plural: 'Camionetas', largo: 5.6, ancho: 2.1, alto: 2.3, masa: 2300, puntos: 800, resistencia: 38, frecuencia: 0.18,
    colores: [0xf5f0e6, 0xff8a3c, 0x5868ff, 0x2c3640],
  },
  autobus: {
    nombre: 'Autobús', plural: 'Autobuses', largo: 11.5, ancho: 2.5, alto: 3.2, masa: 9500, puntos: 2000, resistencia: 62, frecuencia: 0.1,
    colores: [0x19c2b0, 0xe64a8d, 0xf2f2f2],
  },
  trailer: {
    nombre: 'Tráiler', plural: 'Tráileres', largo: 14, ancho: 2.55, alto: 3.8, masa: 14000, puntos: 3000, resistencia: 78, frecuencia: 0.07,
    colores: [0xd6dde2, 0xc8443a, 0x2b5fb0],
  },
  volteo: {
    nombre: 'Volteo', plural: 'Volteos', largo: 8, ancho: 2.5, alto: 3.2, masa: 11000, puntos: 2200, resistencia: 70, frecuencia: 0.05,
    colores: [0xffb703, 0xf2f2f2, 0x4f772d],
  },
  tractor: {
    nombre: 'Tractor', plural: 'Tractores', largo: 4.6, ancho: 2.5, alto: 2.7, masa: 5200, puntos: 1500, resistencia: 50, frecuencia: 0.04,
    colores: [0x3fae49, 0xc1121f, 0x2f6fde],
  },
  // Lleva combustible: pocos golpes bastan para que explote, y arrasa con todo alrededor.
  pipa: {
    nombre: 'Pipa', plural: 'Pipas', largo: 12, ancho: 2.55, alto: 3.5, masa: 12000, puntos: 2500, resistencia: 24, frecuencia: 0.03,
    colores: [0xffa21a], minimo: 2,
  },
  cohetes: {
    nombre: 'Pirotécnico', plural: 'Pirotécnicos', largo: 5.8, ancho: 2.15, alto: 2.4, masa: 2600, puntos: 2000, resistencia: 40, frecuencia: 0,
    colores: [0xd00000], minimo: 1, bonus: 'cohetes',
  },
  iman: {
    nombre: 'Imán', plural: 'Imanes', largo: 6.4, ancho: 2.3, alto: 2.9, masa: 6500, puntos: 2000, resistencia: 60, frecuencia: 0,
    colores: [0x7b2cbf], minimo: 1, bonus: 'iman',
  },
  valores: {
    nombre: 'Blindado', plural: 'Blindados', largo: 6, ancho: 2.3, alto: 2.7, masa: 6000, puntos: 2000, resistencia: 70, frecuencia: 0,
    colores: [0x2d6a4f], minimo: 1, bonus: 'valores',
  },
  energia: {
    nombre: 'Batería', plural: 'Baterías', largo: 5.8, ancho: 2.15, alto: 2.4, masa: 2600, puntos: 2000, resistencia: 40, frecuencia: 0,
    colores: [0xe9f5ff], minimo: 1, bonus: 'energia',
  },
};

export const TIPOS = Object.keys(VEHICULOS) as TipoVehiculo[];

/** Autobuses, tráileres, volteos y pipas: suben más el multiplicador. */
export const esGrande = (t: TipoVehiculo): boolean => VEHICULOS[t].masa >= 8000;

/** Color con que se reconoce cada bonus. */
export const COLOR_BONUS: Record<Bonus, number> = { cohetes: 0xff5a36, iman: 0xc77dff, valores: 0x5dff8f, energia: 0x35e0ff };
