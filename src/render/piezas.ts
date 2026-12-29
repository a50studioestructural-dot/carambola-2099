import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Un modelo son dos mallas: la carrocería (recibe luz) y las luces (brillan solas). */
export interface Modelo {
  carroceria: THREE.BufferGeometry;
  luces: THREE.BufferGeometry;
}

export const PINTURA = 0xffffff; // se multiplica por el color de cada vehículo
export const VIDRIO = 0x10161e;
export const LLANTA = 0x15171a;
export const METAL = 0x5a636c;
export const FARO = 0xd8f4ff;
export const CALAVERA = 0xff2436;
export const NEON = 0x35e0ff;

export function pintar(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = s.getAttribute('position').count;
  const datos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(datos, i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(datos, 3));
  return s;
}

export function caja(ancho: number, alto: number, largo: number, x: number, y: number, z: number, color: number): THREE.BufferGeometry {
  return pintar(new THREE.BoxGeometry(ancho, alto, largo).translate(x, y, z), color);
}

export function unir(cuerpo: THREE.BufferGeometry[], luces: THREE.BufferGeometry[], alto: number): Modelo {
  // Los modelos se dibujan desde el piso; la física usa el centro de la caja.
  return {
    carroceria: mergeGeometries(cuerpo).translate(0, -alto / 2, 0),
    luces: mergeGeometries(luces).translate(0, -alto / 2, 0),
  };
}

/** Caja con orillas redondeadas. */
export function bloque(ancho: number, alto: number, largo: number, x: number, y: number, z: number, color: number, radio = 0.08): THREE.BufferGeometry {
  return pintar(new RoundedBoxGeometry(ancho, alto, largo, 2, Math.min(radio, ancho / 2.1, alto / 2.1, largo / 2.1)).translate(x, y, z), color);
}

/** Corte de la carrocería: [z, media anchura, altura inferior, altura superior]. */
export type Corte = [number, number, number, number];

const mezclar = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/**
 * Superficie curva que une varios cortes a lo largo del auto.
 * perfil: puntos del contorno derecho, de abajo hacia arriba, como [fracción de ancho, fracción de alto].
 */
export function casco(cortes: Corte[], perfil: [number, number][], color: number, pasos = 5): THREE.BufferGeometry {
  const filas: Corte[] = [];
  for (let i = 0; i < cortes.length - 1; i++) {
    const [a, b, c, d] = [cortes[Math.max(0, i - 1)]!, cortes[i]!, cortes[i + 1]!, cortes[Math.min(cortes.length - 1, i + 2)]!];
    for (let k = 0; k < pasos; k++) filas.push([0, 1, 2, 3].map((e) => (e === 0 ? b[0] + ((c[0] - b[0]) * k) / pasos : mezclar(a[e]!, b[e]!, c[e]!, d[e]!, k / pasos))) as Corte);
  }
  filas.push(cortes.at(-1)!);
  const anillo = [...perfil, ...perfil.slice().reverse().map(([x, y]): [number, number] => [-x, y])];
  const n = anillo.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, w, y0, y1] of filas) for (const [fx, fy] of anillo) pos.push(fx * w, y0 + fy * (y1 - y0), z);
  for (let f = 0; f < filas.length - 1; f++) {
    for (let k = 0; k < n; k++) {
      const a = f * n + k;
      const b = f * n + ((k + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  }
  // Tapas de los extremos, con vértices propios para que la orilla quede marcada.
  for (const [f, giro] of [[0, 1], [filas.length - 1, -1]] as const) {
    const base = pos.length / 3;
    const [z, w, y0, y1] = filas[f]!;
    pos.push(0, (y0 + y1) / 2, z);
    for (const [fx, fy] of anillo) pos.push(fx * w, y0 + fy * (y1 - y0), z);
    for (let k = 0; k < n; k++) {
      const a = base + 1 + k;
      const b = base + 1 + ((k + 1) % n);
      idx.push(base, ...(giro === 1 ? [b, a] : [a, b]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return pintar(g, color);
}

/** Contorno de carrocería: panza angosta, hombro marcado y cofre casi plano. */
export const CUERPO: [number, number][] = [[0.8, 0], [0.97, 0.08], [1, 0.3], [0.97, 0.62], [1, 0.72], [0.9, 0.93], [0.7, 0.99], [0.3, 1.02]];
/** Contorno de cabina: costados inclinados y techo suave. */
export const CABINA: [number, number][] = [[1, 0], [0.93, 0.35], [0.82, 0.75], [0.7, 0.94], [0.45, 1.01]];

/** Rueda con rin de rayos y arco oscuro sobre la carrocería. */
export function rueda(x: number, z: number, radio: number, ancho: number, rin = 0xb9c2cc, rayos = 5, arco = true): THREE.BufferGeometry[] {
  const s = Math.sign(x);
  const cil = (r: number, l: number, dx: number, color: number, lados = 22) =>
    pintar(new THREE.CylinderGeometry(r, r, l, lados).rotateZ(Math.PI / 2).translate(x + dx, radio, z), color);
  const partes = [cil(radio, ancho, 0, LLANTA), cil(radio * 0.72, 0.02, s * (ancho / 2), 0x07080a), cil(radio * 0.16, 0.07, s * (ancho / 2), rin, 10)];
  partes.push(pintar(new THREE.TorusGeometry(radio * 0.7, radio * 0.05, 6, 22).rotateY(Math.PI / 2).translate(x + s * (ancho / 2 + 0.01), radio, z), rin));
  for (let i = 0; i < rayos; i++) {
    const g = new THREE.BoxGeometry(0.05, radio * 0.66, radio * 0.17).translate(0, radio * 0.36, 0).rotateX((i / rayos) * Math.PI * 2);
    partes.push(pintar(g.translate(x + s * (ancho / 2 + 0.01), radio, z), rin));
  }
  if (arco) partes.push(cil(radio * 1.09, ancho * 0.5, s * (ancho * 0.25 - 0.05), 0x050608, 26));
  return partes;
}

/** Las cuatro ruedas. ancho es la distancia entre las caras exteriores. */
export function tren(ancho: number, radio: number, zs: number[], gordo = 0.3, rin?: number, rayos?: number, arco = true): THREE.BufferGeometry[] {
  return zs.flatMap((z) => [-1, 1].flatMap((s) => rueda(s * (ancho / 2 - gordo / 2), z, radio, gordo, rin, rayos, arco)));
}
