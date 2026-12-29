/** Reglas de puntos, combos, nitro y barra de explosión. */
export const PUNTUACION = {
  /** Cada eslabón de la carambola suma este porcentaje al valor del vehículo. */
  bonoCarambola: 0.25,
  /** Eslabones que cuentan como máximo. */
  carambolaMax: 12,
  /** Chocar con turbo o nitro encendido. */
  bonoImpulso: 0.5,

  combo: {
    /** Segundos para encadenar la siguiente acción. */
    ventana: 3,
    max: 10,
    /** Cuánto sube el multiplicador cada acción. "grande" se suma si el autobús, tráiler o pipa lo golpeé yo. */
    sube: { directo: 0.35, detonado: 0.15, grande: 0.3, pipa: 0.6, vuelo: 0.5, bonus: 0.5 },
  },

  /** Mi auto en el aire: puntos por segundo a partir del mínimo. */
  vuelo: { minimo: 1, porSegundo: 600 },
  pipaExplota: 2500,
};

export const NITRO = {
  /** Barra (0 a 1) con la que empieza cada intento de CRUCE. */
  inicial: 0.5,
  /** Segundos que dura una barra llena. */
  duracion: 3.2,
  aceleracion: 42,
  /** Tope de velocidad con nitro, respecto a la máxima. */
  velocidad: 1.3,
  /** En el aire o destrozado, empuja como cohete. */
  empujeChoque: 62,
  velocidadChoque: 42,
  /** Cuánto carga la barra. Las acciones de riesgo cargan más. */
  carga: { vehiculo: 0.015, directo: 0.07, vuelo: 0.2, pipa: 0.25 },
};

export const DETONACION = {
  /** Vehículos chocados para llenar la barra; cada uso pide más. */
  primera: 8,
  aumento: 5,
  radio: 20,
  dano: 30,
  /** Impulso que me da hacia donde apunto. La fuerza y la subida se ajustan en F3. */
  avance: 17,
  /** Con la barra llena, el intento espera un poco más antes de terminar. */
  espera: 4,
};
