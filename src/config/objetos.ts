/** Mobiliario que se rompe. No detiene a nadie: todo lo que se mueve lo atraviesa y lo manda a volar. */
export type ClaseObjeto = 'poste' | 'barril' | 'explosivo' | 'robot' | 'bote' | 'banca' | 'caseta' | 'parada';

export interface DatosObjeto {
  /** Medidas completas: ancho (x), alto y largo (z). */
  ancho: number; alto: number; largo: number;
  puntos: number;
  color: number;
  /** Sale volando entero. Si no, se deshace en pedazos. */
  entero: boolean;
}

export const OBJETOS: Record<ClaseObjeto, DatosObjeto> = {
  poste: { ancho: 0.24, alto: 7, largo: 0.24, puntos: 150, color: 0x6c7887, entero: true },
  barril: { ancho: 0.62, alto: 1, largo: 0.62, puntos: 50, color: 0xff7a1a, entero: true },
  explosivo: { ancho: 0.66, alto: 1.05, largo: 0.66, puntos: 300, color: 0xd00000, entero: false },
  robot: { ancho: 0.6, alto: 1.75, largo: 0.45, puntos: 200, color: 0xe9eef5, entero: true },
  bote: { ancho: 0.6, alto: 1.05, largo: 0.6, puntos: 50, color: 0x2f8f6b, entero: true },
  banca: { ancho: 0.6, alto: 0.85, largo: 1.9, puntos: 80, color: 0x9a6a3c, entero: true },
  caseta: { ancho: 2, alto: 2.7, largo: 2, puntos: 500, color: 0x2f6fde, entero: false },
  parada: { ancho: 1.7, alto: 2.7, largo: 5, puntos: 600, color: 0x35c2dd, entero: false },
};

export const CLASES_OBJETO = Object.keys(OBJETOS) as ClaseObjeto[];

export const BARRIL = { tamano: 0.5, dano: 0.7, demora: 0.12 };
