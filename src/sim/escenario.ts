import { ESCENARIO } from '../config/cruce';
import { crearAzar } from './azar';

export type ClaseBloque = 'edificio' | 'tunel' | 'muro';

/** Caja fija del escenario: centro y medias medidas. La usan la física y el dibujo. */
export interface Bloque {
  clase: ClaseBloque;
  x: number; y: number; z: number;
  hx: number; hy: number; hz: number;
}

function caja(clase: ClaseBloque, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Bloque {
  return {
    clase,
    x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2,
    hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2,
  };
}

export function crearBloques(): Bloque[] {
  const { fachada, tunel, mediaCalle, finNorte, rampa } = ESCENARIO;
  const azar = crearAzar(77);
  const bloques: Bloque[] = [];

  // Manzanas: en cada esquina, una hilera sobre cada avenida y edificios altos detrás.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const finZ = sz > 0 ? 205 : 150;
      for (let d = fachada; d < 140; ) {
        const ancho = 14 + azar() * 12;
        const alto = 18 + azar() * 46;
        bloques.push(caja('edificio', sx * d, sx * (d + ancho), 0, alto, sz * fachada, sz * (fachada + 18)));
        d += ancho + 1.5;
      }
      for (let d = fachada + 19.5; d < finZ; ) {
        const ancho = 14 + azar() * 12;
        const alto = 18 + azar() * 46;
        bloques.push(caja('edificio', sx * fachada, sx * (fachada + 18), 0, alto, sz * d, sz * (d + ancho)));
        d += ancho + 1.5;
      }
      for (let i = 0; i < 7; i++) {
        const x = 45 + azar() * 90;
        const z = 45 + azar() * 90;
        const l = 10 + azar() * 8;
        bloques.push(caja('edificio', sx * (x - l), sx * (x + l), 0, 60 + azar() * 90, sz * (z - l), sz * (z + l)));
      }
    }
  }

  const m = mediaCalle + 0.3;
  const g = 0.5;
  // Túneles de la avenida este-oeste.
  for (const s of [-1, 1]) {
    const a = s * tunel.x;
    const b = s * (tunel.x + tunel.fondo);
    bloques.push(caja('tunel', a, b, 0, tunel.alto, m, m + g));
    bloques.push(caja('tunel', a, b, 0, tunel.alto, -m - g, -m));
    bloques.push(caja('tunel', a, b, tunel.alto, tunel.alto + 1.6, -m - g, m + g));
    bloques.push(caja('tunel', b, b + s * g, 0, tunel.alto, -m - g, m + g));
  }
  // Túneles de los carriles que vienen de frente al jugador.
  for (const s of [-1, 1]) {
    const a = s * tunel.z;
    const b = s * (tunel.z + tunel.fondo);
    bloques.push(caja('tunel', -m - g, -m, 0, tunel.alto, a, b));
    bloques.push(caja('tunel', -0.35, -0.05, 0, tunel.alto, a, b));
    bloques.push(caja('tunel', -m - g, -0.05, tunel.alto, tunel.alto + 1.6, a, b));
    bloques.push(caja('tunel', -m - g, -0.05, 0, tunel.alto, b, b + s * g));
  }

  bloques.push(caja('muro', -fachada, fachada, 0, 4, finNorte - 1, finNorte));
  bloques.push(caja('muro', -0.2, rampa.x + rampa.ancho / 2, rampa.alto, rampa.alto + 4, rampa.zFin, rampa.zFin + 1));
  bloques.push(caja('muro', -fachada, fachada, 0, 14, rampa.zFin + 1, rampa.zFin + 3));
  return bloques;
}
