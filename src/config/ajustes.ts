/**
 * Valores que definen cómo se siente el choque.
 * Los que están en CONTROLES_AJUSTE se pueden mover en vivo desde el panel F3.
 */
export const ajustes = {
  // Física
  gravedad: 13,
  friccionSuelo: 0.6,
  friccionVehiculo: 0.35,
  rebote: 0.18,
  /** Resistencia al avance de los destrozados, para que la acción no se aleje del cruce. */
  arrastreJugador: 0.55,
  arrastreVehiculo: 0.12,

  // Manejo
  masaJugador: 2400,
  velocidadMax: 50,
  aceleracion: 15,
  frenado: 28,
  agarre: 9,
  agarreFrenoMano: 1.6,
  giro: 1.9,

  // Choque
  /** Por debajo de esta velocidad relativa (m/s), nadie sale volando. */
  umbralVuelo: 11,
  /** Cuánto impulso hacia arriba da cada m/s por encima del umbral. */
  impulsoVuelo: 0.24,
  vueloMax: 11,
  /** Nadie sube más rápido que esto (m/s), aunque quede prensado entre otros. */
  topeSubida: 16,
  /** Cuánto giran los vehículos al salir despedidos. */
  volteo: 0.1,

  // Sensación
  camaraLentaVelocidad: 0.16,
  camaraLentaDuracion: 0.9,
  camaraLentaSalida: 0.7,
  sacudida: 1,
  volumen: 0.8,
};

export type Ajustes = typeof ajustes;
export const AJUSTES_INICIALES: Readonly<Ajustes> = Object.freeze({ ...ajustes });

export const CONTROLES_AJUSTE: { clave: keyof Ajustes; nombre: string; min: number; max: number; paso: number }[] = [
  { clave: 'masaJugador', nombre: 'Peso de mi auto (kg)', min: 800, max: 6000, paso: 100 },
  { clave: 'velocidadMax', nombre: 'Velocidad máxima (m/s)', min: 25, max: 80, paso: 1 },
  { clave: 'gravedad', nombre: 'Gravedad', min: 5, max: 25, paso: 0.5 },
  { clave: 'impulsoVuelo', nombre: 'Fuerza de vuelo', min: 0, max: 0.8, paso: 0.02 },
  { clave: 'volteo', nombre: 'Volteretas', min: 0, max: 0.4, paso: 0.01 },
  { clave: 'camaraLentaVelocidad', nombre: 'Cámara lenta: velocidad', min: 0.05, max: 1, paso: 0.01 },
  { clave: 'camaraLentaDuracion', nombre: 'Cámara lenta: duración (s)', min: 0, max: 3, paso: 0.1 },
  { clave: 'sacudida', nombre: 'Sacudida de cámara', min: 0, max: 3, paso: 0.1 },
  { clave: 'volumen', nombre: 'Volumen', min: 0, max: 1, paso: 0.05 },
];
