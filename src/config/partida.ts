/** Reglas de tiempo de una partida de CRUCE (segundos). */
export const PARTIDA = {
  vistaPrevia: 7,
  /** Sin impacto en este tiempo, el intento termina en cero. */
  limiteAproximacion: 20,
  /** Todo quieto durante este tiempo = fin. */
  calma: 2,
  /** Tope desde el primer impacto. */
  limiteChoque: 60,
  /** Tras el primer impacto sigue llegando tráfico durante este tiempo. */
  traficoExtra: 5,
  /** Rapidez (m/s) que hay que perder de golpe contra un muro para destruir el auto. Rozar no cuenta. */
  golpeMuro: 20,
};
