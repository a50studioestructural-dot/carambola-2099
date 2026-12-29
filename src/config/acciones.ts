/** Lo que cada auto suma a la explosión. Distancias en metros, velocidades en m/s y tiempos en segundos. */
export const ACCIONES = {
  relampago: { saltos: 5, alcance: 32, entre: 0.11 },
  tractor: { dura: 3, velocidad: 27, ancho: 4.4, frente: 6, avienta: 19, sube: 8, dano: 32 },
  ejecutivo: { autos: 6, minimo: 7, alcance: 75, velocidad: 34, dura: 1.9 },
  bravio: { dura: 1.25, velocidad: 62, radio: 4.2, avienta: 17, sube: 9, dano: 60 },
  rino: { alcance: 34, vecindad: 15, minimo: 14, maximo: 75, rapidez: 44, tamano: 2 },
  centella: { sube: 17, planeo: 1.8, velocidad: 34, caida: 60, tamano: 2.2 },
  volcan: { rocas: 8, alcance: 60, primero: 0.1, entre: 0.09, vuelo: 1.05, tamano: 0.85 },
  titan: { velocidad: 48, alcance: 46, sube: 12, dano: 20 },
};
