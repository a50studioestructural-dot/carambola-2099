/**
 * Valores que definen cómo se siente el choque.
 * Los que están en CONTROLES_AJUSTE se pueden mover en vivo desde el panel F3.
 */
export const ajustes = {
  // Física
  gravedad: 15.5,
  friccionSuelo: 0.6,
  friccionVehiculo: 0.35,
  rebote: 0.18,
  /** Resistencia al avance de los destrozados, para que la acción no se aleje del cruce. */
  arrastreJugador: 0.55,
  arrastreVehiculo: 0.12,

  // Manejo
  masaJugador: 4400,
  velocidadMax: 65,
  aceleracion: 17,
  frenado: 28,
  agarre: 9,
  agarreFrenoMano: 1.6,
  giro: 1.9,

  // Choque
  /** Por debajo de esta velocidad relativa (m/s), nadie sale volando. */
  umbralVuelo: 11,
  /** Cuánto impulso hacia arriba da cada m/s por encima del umbral. */
  impulsoVuelo: 0.44,
  vueloMax: 14,
  /** Nadie sube más rápido que esto (m/s), aunque quede prensado entre otros. */
  topeSubida: 17,
  /** Cuánto giran los vehículos al salir despedidos. */
  volteo: 0.13,

  // Embestida: lo que hace que mi auto pegue como bala de cañón y no como tabique
  /** Parte de mi velocidad que conservo al pegarle a un vehículo ligero y a uno pesado. */
  conservaLigero: 0.8,
  conservaPesado: 0.5,
  /** Qué tanto de mi velocidad se lleva el que recibe el golpe. */
  empuje: 1.2,

  // Control del auto destrozado
  controlAire: 50,
  controlSuelo: 24,
  controlVelocidad: 24,
  /** Segundos de control disponibles, y cuánto recupera cada vehículo que golpeo yo mismo. */
  controlDuracion: 4,
  controlPorGolpe: 0.4,

  // Turbo de los pads
  turboDuracion: 2.2,
  turboAceleracion: 55,
  turboVelocidad: 1.35,
  /** Con turbo, mi auto pega como si pesara estas veces más. */
  turboFuerza: 2,

  // Explosiones
  /** Multiplica el daño de cada golpe: más alto, más explosiones. */
  dano: 1.2,
  explosionRadio: 13,
  explosionFuerza: 20,
  /** Daño que reparte a los vecinos: es lo que propaga la cadena. */
  explosionDano: 17,

  // Nitro y explosión del jugador
  /** Multiplica el empuje del nitro, antes y después del impacto. */
  nitroFuerza: 1,
  detonacionFuerza: 27,
  /** Qué tan alto me lanza mi propia explosión (m/s). */
  detonacionSubida: 15,

  // Sensación
  camaraLentaVelocidad: 0.2,
  camaraLentaDuracion: 0.9,
  camaraLentaSalida: 0.7,
  sacudida: 1,
  volumen: 0.65,
};

export type Ajustes = typeof ajustes;
export const AJUSTES_INICIALES: Readonly<Ajustes> = Object.freeze({ ...ajustes });

export const CONTROLES_AJUSTE: { clave: keyof Ajustes; nombre: string; min: number; max: number; paso: number }[] = [
  { clave: 'masaJugador', nombre: 'Peso de mi auto (kg)', min: 800, max: 6000, paso: 100 },
  { clave: 'velocidadMax', nombre: 'Velocidad máxima (m/s)', min: 25, max: 80, paso: 1 },
  { clave: 'gravedad', nombre: 'Gravedad', min: 5, max: 25, paso: 0.5 },
  { clave: 'impulsoVuelo', nombre: 'Fuerza de vuelo', min: 0, max: 0.8, paso: 0.02 },
  { clave: 'volteo', nombre: 'Volteretas', min: 0, max: 0.4, paso: 0.01 },
  { clave: 'empuje', nombre: 'Empuje de la embestida', min: 0, max: 1.5, paso: 0.05 },
  { clave: 'dano', nombre: 'Facilidad para explotar', min: 0, max: 3, paso: 0.1 },
  { clave: 'explosionFuerza', nombre: 'Fuerza de explosión', min: 0, max: 40, paso: 1 },
  { clave: 'controlAire', nombre: 'Control en el aire', min: 0, max: 60, paso: 1 },
  { clave: 'nitroFuerza', nombre: 'Fuerza del nitro', min: 0.3, max: 2.5, paso: 0.1 },
  { clave: 'detonacionFuerza', nombre: 'Mi explosión: fuerza', min: 5, max: 60, paso: 1 },
  { clave: 'detonacionSubida', nombre: 'Mi explosión: qué tanto me lanza', min: 0, max: 35, paso: 1 },
  { clave: 'camaraLentaVelocidad', nombre: 'Cámara lenta: velocidad', min: 0.05, max: 1, paso: 0.01 },
  { clave: 'camaraLentaDuracion', nombre: 'Cámara lenta: duración (s)', min: 0, max: 3, paso: 0.1 },
  { clave: 'sacudida', nombre: 'Sacudida de cámara', min: 0, max: 3, paso: 0.1 },
  { clave: 'volumen', nombre: 'Volumen', min: 0, max: 1, paso: 0.05 },
];
