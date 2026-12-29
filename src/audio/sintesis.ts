import { crearAzar } from '../sim/azar';

/** Sonidos calculados muestra por muestra, sin archivos externos. */

const TAU = Math.PI * 2;

/** Golpe de lámina: chasquido seco, ruido que se cierra y resonancias metálicas desafinadas. */
export function sintetizarMetal(hz: number, semilla: number): Float32Array {
  const azar = crearAzar(semilla);
  const n = Math.floor(hz * 1.5);
  const s = new Float32Array(n);
  const parciales = Array.from({ length: 14 }, () => ({
    f: 110 + azar() ** 1.8 * 3000,
    fase: azar() * TAU,
    caida: 4 + azar() * 13,
    nivel: 0.35 + azar() * 0.65,
  }));
  // Crujidos: la lámina se sigue doblando después del golpe.
  const crujidos = Array.from({ length: 7 }, (_, i) => ({ t: 0.05 + i * 0.05 + azar() * 0.05, nivel: 0.75 - i * 0.09 }));
  let grave = 0;
  let previo = 0;
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    const ruido = azar() * 2 - 1;
    let cuerpo = Math.exp(-t * 13);
    for (const c of crujidos) if (t > c.t) cuerpo += c.nivel * Math.exp(-(t - c.t) * 48);
    grave += (ruido - grave) * (0.07 + 0.5 * Math.exp(-t * 20));
    const agudo = ruido - previo;
    previo = ruido;
    fase += (TAU * (62 + 120 * Math.exp(-t * 30))) / hz;
    let tono = 0;
    for (const p of parciales) tono += Math.sin(TAU * p.f * t + p.fase) * p.nivel * Math.exp(-t * p.caida);
    s[i] = Math.tanh(grave * 4.2 * cuerpo + Math.sin(fase) * 1.5 * Math.exp(-t * 15) + agudo * 0.4 * Math.exp(-t * 34) + tono * 0.2);
  }
  return normalizar(s);
}

/** Explosión: chasquido, golpe subgrave que cae, rugido largo y escombros. */
export function sintetizarExplosion(hz: number, semilla: number): Float32Array {
  const azar = crearAzar(semilla);
  const n = Math.floor(hz * 3.2);
  const s = new Float32Array(n);
  let fase = 0;
  let b1 = 0;
  let b2 = 0;
  let retumbo = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    const ruido = azar() * 2 - 1;
    // El rugido empieza brillante y se va oscureciendo.
    const corte = 0.012 + 0.42 * Math.exp(-t * 7);
    b1 += (ruido - b1) * corte;
    b2 += (b1 - b2) * corte;
    retumbo += (ruido - retumbo) * 0.008;
    fase += (TAU * (31 + 110 * Math.exp(-t * 15))) / hz;
    const ataque = Math.min(1, t * 900);
    s[i] = ataque * Math.tanh(
      ruido * 0.9 * Math.exp(-t * 75) +
        Math.sin(fase) * 2.6 * Math.exp(-t * 3.6) +
        b2 * 6.5 * Math.exp(-t * 3.1) +
        retumbo * 9 * Math.exp(-t * 1.5) * (0.65 + 0.35 * Math.sin(t * 23)),
    );
  }
  for (let k = 0; k < 40; k++) {
    const inicio = Math.floor((0.12 + azar() * 1.7) * hz);
    const nivel = (0.05 + azar() * 0.2) * Math.exp((-inicio / hz) * 0.9);
    let p = 0;
    for (let i = inicio; i < Math.min(n, inicio + 1400); i++) {
      p += (azar() * 2 - 1 - p) * 0.5;
      s[i]! += p * nivel * Math.exp((-(i - inicio) / hz) * 130);
    }
  }
  return normalizar(s);
}

/** Vidrio: muchos tintineos cortos que se van espaciando. */
export function sintetizarVidrio(hz: number): Float32Array {
  const azar = crearAzar(8);
  const n = Math.floor(hz * 1.1);
  const s = new Float32Array(n);
  for (let k = 0; k < 60; k++) {
    const inicio = Math.floor(azar() ** 2 * 0.75 * hz);
    const f = 2600 + azar() * 6200;
    const nivel = 0.2 + azar() * 0.8;
    const caida = 45 + azar() * 90;
    for (let i = inicio; i < n; i++) {
      const t = (i - inicio) / hz;
      const e = Math.exp(-t * caida);
      if (e < 0.002) break;
      s[i]! += Math.sin(TAU * f * t) * nivel * e;
    }
  }
  return normalizar(s);
}

/** Soplido del turbo: ruido que sube de tono con un impulso grave al arrancar. */
export function sintetizarTurbo(hz: number): Float32Array {
  const azar = crearAzar(21);
  const n = Math.floor(hz * 1.6);
  const s = new Float32Array(n);
  let a = 0;
  let b = 0;
  let fase = 0;
  let tono = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    const ruido = azar() * 2 - 1;
    const k = 0.05 + 0.4 * Math.min(1, t * 3.2) * Math.exp(-t * 1.4);
    a += (ruido - a) * k;
    b += (a - b) * k * 0.4;
    fase += (TAU * (48 + 70 * Math.exp(-t * 12))) / hz;
    tono += (TAU * (180 + 620 * Math.min(1, t * 1.8))) / hz;
    s[i] = Math.tanh((a - b) * 3.4 * Math.min(1, t * 12) * Math.exp(-t * 2) + Math.sin(fase) * 1.6 * Math.exp(-t * 6) + Math.sin(tono) * 0.14 * Math.exp(-t * 2.6));
  }
  return normalizar(s);
}

/** Aviso de barra de explosión llena: dos notas metálicas que suben. */
export function sintetizarAviso(hz: number): Float32Array {
  const n = Math.floor(hz * 0.7);
  const s = new Float32Array(n);
  for (const [inicio, f] of [[0, 587], [0.1, 880]] as const) {
    for (let i = Math.floor(inicio * hz); i < n; i++) {
      const t = i / hz - inicio;
      s[i]! += (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.01 * t)) * Math.min(1, t * 200) * Math.exp(-t * 8);
    }
  }
  return normalizar(s);
}

/** Descarga eléctrica: chasquido y zumbido que tiembla. */
export function sintetizarRayo(hz: number): Float32Array {
  const azar = crearAzar(77);
  const n = Math.floor(hz * 0.8);
  const s = new Float32Array(n);
  let nivel = 1;
  let previo = 0;
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    if (i % Math.floor(hz / 90) === 0) nivel = 0.15 + azar() * 0.85;
    const ruido = azar() * 2 - 1;
    fase += (TAU * (70 + 900 * Math.exp(-t * 22))) / hz;
    s[i] = ((ruido - previo) * 0.9 * nivel + Math.sign(Math.sin(fase)) * 0.4 * nivel) * Math.exp(-t * 6.5) + (ruido * Math.exp(-t * 90));
    previo = ruido;
  }
  return normalizar(s);
}

/** Terremoto o reactor: retumbo largo y muy grave. */
export function sintetizarRetumbo(hz: number): Float32Array {
  const azar = crearAzar(41);
  const n = Math.floor(hz * 2.6);
  const s = new Float32Array(n);
  let a = 0;
  let b = 0;
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    a += (azar() * 2 - 1 - a) * 0.03;
    b += (a - b) * 0.05;
    fase += (TAU * (34 + 26 * Math.exp(-t * 3))) / hz;
    s[i] = Math.tanh((b * 9 + Math.sin(fase) * 0.9) * (0.75 + 0.25 * Math.sin(TAU * 9 * t)) * 1.6) * Math.min(1, t * 25) * Math.exp(-t * 2.1);
  }
  return normalizar(s);
}

/** Eco de una calle entre rascacielos. */
export function sintetizarEco(hz: number, canal: number): Float32Array {
  const azar = crearAzar(90 + canal);
  const n = Math.floor(hz * 2.4);
  const s = new Float32Array(n);
  let b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / hz;
    b += (azar() * 2 - 1 - b) * (0.05 + 0.5 * Math.exp(-t * 3));
    s[i] = b * Math.exp(-t * 2.6) * Math.min(1, t * 60);
  }
  for (const [t, g] of [[0.045, 0.7], [0.083, 0.5], [0.131, 0.42], [0.21, 0.3]] as const) {
    s[Math.floor((t + canal * 0.007) * hz)]! += g;
  }
  return normalizar(s);
}

function normalizar(s: Float32Array): Float32Array {
  let max = 0;
  for (const x of s) max = Math.max(max, Math.abs(x));
  const fin = Math.min(2400, s.length);
  for (let i = 0; i < s.length; i++) s[i]! *= (0.95 / (max || 1)) * Math.min(1, (s.length - 1 - i) / fin);
  return s;
}
