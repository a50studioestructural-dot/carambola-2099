import { crearAzar } from '../sim/azar';

/** Sonidos de choque calculados muestra por muestra, sin archivos externos. */

/** Golpe de lámina: estallido de ruido más resonancias metálicas desafinadas. */
export function sintetizarMetal(hz: number, semilla: number): Float32Array {
  const azar = crearAzar(semilla);
  const n = Math.floor(hz * 1.2);
  const s = new Float32Array(n);
  const parciales = Array.from({ length: 11 }, () => ({
    f: 170 + azar() ** 1.7 * 3400,
    fase: azar() * 6.28,
    caida: 5 + azar() * 16,
    nivel: 0.35 + azar() * 0.65,
  }));
  let grave = 0;
  let previo = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    const ruido = azar() * 2 - 1;
    grave += (ruido - grave) * (0.09 + 0.45 * Math.exp(-t * 26));
    const agudo = ruido - previo;
    previo = ruido;
    // Segundo y tercer crujido: la lámina que se dobla después del golpe.
    const crujido = Math.exp(-t * 17) + 0.5 * Math.exp(-Math.abs(t - 0.085) * 60) + 0.3 * Math.exp(-Math.abs(t - 0.19) * 45);
    let tono = 0;
    for (const p of parciales) tono += Math.sin(6.2832 * p.f * t + p.fase) * p.nivel * Math.exp(-t * p.caida);
    s[i] = Math.tanh(grave * 2.6 * crujido + agudo * 0.22 * Math.exp(-t * 30) + tono * 0.13);
  }
  return normalizar(s);
}

/** Golpe grave: el peso que se siente en el pecho. */
export function sintetizarGrave(hz: number): Float32Array {
  const azar = crearAzar(3);
  const n = Math.floor(hz * 0.9);
  const s = new Float32Array(n);
  let fase = 0;
  let ruido = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    fase += (6.2832 * (36 + 95 * Math.exp(-t * 22))) / hz;
    ruido += (azar() * 2 - 1 - ruido) * 0.035;
    s[i] = Math.tanh((Math.sin(fase) * 1.8 + ruido * 2.4) * Math.exp(-t * 6.5));
  }
  return normalizar(s);
}

/** Vidrio: muchos tintineos cortos que se van espaciando. */
export function sintetizarVidrio(hz: number): Float32Array {
  const azar = crearAzar(8);
  const n = Math.floor(hz * 1.1);
  const s = new Float32Array(n);
  for (let k = 0; k < 46; k++) {
    const inicio = Math.floor(azar() ** 2 * 0.75 * hz);
    const f = 2600 + azar() * 6200;
    const nivel = 0.2 + azar() * 0.8;
    const caida = 45 + azar() * 90;
    for (let i = inicio; i < n; i++) {
      const t = (i - inicio) / hz;
      const e = Math.exp(-t * caida);
      if (e < 0.002) break;
      s[i]! += Math.sin(6.2832 * f * t) * nivel * e;
    }
  }
  return normalizar(s);
}

function normalizar(s: Float32Array): Float32Array {
  let max = 0;
  for (const x of s) max = Math.max(max, Math.abs(x));
  const fin = Math.min(400, s.length);
  for (let i = 0; i < s.length; i++) s[i]! *= (0.95 / (max || 1)) * Math.min(1, (s.length - i) / fin);
  return s;
}
