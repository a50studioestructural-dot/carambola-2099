import * as THREE from 'three';
import { AUTOS, type IdAuto } from '../config/autos';
import {
  CABINA, CALAVERA, CUERPO, FARO, LLANTA, METAL, NEON, PINTURA, VIDRIO, bloque, casco, pintar, tren, unir, type Corte, type Modelo,
} from './piezas';

const CARBON = 0x14161b;
const CROMO = 0xc9d1da;
type Geos = THREE.BufferGeometry[];

/** Repite una pieza en los dos costados. */
const par = (hacer: (s: 1 | -1) => THREE.BufferGeometry): Geos => [hacer(-1), hacer(1)];

/** Pieza plana inclinada: gira sobre x (cabeceo), y (rumbo) y z (alabeo). */
function placa(a: number, h: number, l: number, x: number, y: number, z: number, color: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  return pintar(new THREE.BoxGeometry(a, h, l).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), color);
}

/** Techo pintado sobre una cabina de vidrio, con postes a los lados. */
function techo(cabina: Corte[], desde: number, hasta: number): THREE.BufferGeometry {
  const c = cabina.slice(desde, hasta + 1).map(([z, w, y0, y1]): Corte => [z, w * 0.74, y0 + (y1 - y0) * 0.86, y1 + 0.05]);
  return casco(c, [[0.98, 0], [1, 0.3], [0.9, 0.72], [0.62, 0.96], [0.3, 1]], PINTURA);
}

const escape = (x: number, y: number, z: number, r: number) =>
  pintar(new THREE.CylinderGeometry(r, r, 0.22, 14).rotateX(Math.PI / 2).translate(x, y, z), CROMO);

const modelos: Record<IdAuto, () => [Geos, Geos]> = {
  // Cuña de motor central, con tomas laterales y alerón.
  relampago() {
    const cabina: Corte[] = [[-1.25, 0.6, 0.62, 0.66], [-0.55, 0.74, 0.66, 1.02], [0.1, 0.76, 0.7, 1.2], [0.75, 0.7, 0.72, 1.17], [1.65, 0.55, 0.76, 0.9]];
    return [[
      casco([[-2.35, 0.78, 0.2, 0.42], [-2.1, 0.93, 0.17, 0.55], [-1.45, 1.02, 0.17, 0.81], [-0.6, 0.96, 0.18, 0.76], [0.4, 0.97, 0.18, 0.8], [1.35, 1.03, 0.19, 0.92], [2.05, 0.98, 0.24, 0.9], [2.35, 0.9, 0.36, 0.84]], CUERPO, PINTURA),
      casco(cabina, CABINA, VIDRIO), techo(cabina, 1, 3),
      ...par((s) => placa(0.06, 0.3, 0.75, s * 0.965, 0.52, 0.62, CARBON, 0.1, s * -0.12)),
      ...par((s) => placa(0.3, 0.03, 0.42, s * 0.42, 0.815, -1.35, CARBON, -0.08)),
      ...[0, 1, 2, 3].map((i) => placa(0.95 - i * 0.07, 0.035, 0.13, 0, 1.06 - i * 0.055, 1.05 + i * 0.24, CARBON, -0.25)),
      bloque(1.9, 0.05, 0.34, 0, 0.17, -2.2, CARBON, 0.02), bloque(1.6, 0.2, 0.2, 0, 0.32, 2.28, CARBON, 0.05),
      ...par((s) => placa(0.05, 0.26, 0.3, s * 0.72, 1.0, 2.05, CARBON, 0.25)),
      placa(1.95, 0.045, 0.4, 0, 1.14, 2.12, PINTURA, 0.1), ...par((s) => placa(0.04, 0.2, 0.44, s * 0.97, 1.13, 2.12, CARBON)),
      ...par((s) => bloque(0.2, 0.1, 0.13, s * 0.98, 0.93, -0.55, PINTURA, 0.04)), escape(-0.18, 0.46, 2.33, 0.08), escape(0.18, 0.46, 2.33, 0.08),
      ...tren(2.05, 0.35, [-1.45, 1.4], 0.3, 0xd7dde4, 5),
    ], [
      ...par((s) => placa(0.42, 0.045, 0.1, s * 0.62, 0.53, -2.17, FARO, 0, s * -0.3)),
      ...par((s) => placa(0.05, 0.13, 0.09, s * 0.82, 0.48, -2.13, FARO)),
      placa(1.55, 0.05, 0.05, 0, 0.7, 2.35, CALAVERA), ...par((s) => placa(0.05, 0.04, 2.1, s * 0.96, 0.2, 0, NEON)),
    ]];
  },
  // Gota de agua: cabina adelantada, faros curvos y cola corta.
  centella() {
    const cabina: Corte[] = [[-1.45, 0.62, 0.56, 0.6], [-0.75, 0.76, 0.6, 0.95], [-0.1, 0.8, 0.64, 1.12], [0.6, 0.72, 0.66, 1.08], [1.4, 0.45, 0.7, 0.88], [1.8, 0.2, 0.74, 0.8]];
    return [[
      casco([[-2.3, 0.6, 0.2, 0.36], [-2.05, 0.88, 0.15, 0.5], [-1.45, 1.02, 0.14, 0.81], [-0.7, 0.93, 0.15, 0.64], [0.2, 0.9, 0.15, 0.68], [1.3, 1.03, 0.16, 0.88], [1.95, 0.97, 0.24, 0.84], [2.3, 0.78, 0.42, 0.76]], [[0.75, 0], [0.96, 0.1], [1, 0.35], [1, 0.62], [0.9, 0.86], [0.66, 0.98], [0.3, 0.98]], PINTURA),
      casco(cabina, CABINA, VIDRIO), techo(cabina, 1, 3),
      ...par((s) => placa(0.05, 0.36, 0.85, s * 0.93, 0.5, 0.45, CARBON, 0.35, s * -0.16)),
      ...par((s) => placa(0.34, 0.12, 0.3, s * 0.62, 0.3, -2.12, CARBON, 0.3, s * -0.3)),
      bloque(1.75, 0.04, 0.42, 0, 0.14, -2.1, CARBON, 0.02), bloque(1.45, 0.24, 0.16, 0, 0.36, 2.2, CARBON, 0.05),
      ...[-0.5, -0.17, 0.17, 0.5].map((x) => placa(0.03, 0.16, 0.2, x, 0.27, 2.2, CARBON)),
      placa(1.5, 0.04, 0.3, 0, 0.93, 2.08, PINTURA, 0.22), ...par((s) => bloque(0.2, 0.09, 0.12, s * 0.93, 0.86, -0.72, CARBON, 0.04)),
      escape(0, 0.62, 2.28, 0.09), escape(-0.22, 0.62, 2.27, 0.07), escape(0.22, 0.62, 2.27, 0.07),
      ...tren(2.05, 0.35, [-1.45, 1.35], 0.31, 0x2b2f36, 10),
    ], [
      ...par((s) => placa(0.3, 0.05, 0.09, s * 0.66, 0.5, -2.0, FARO, 0, s * -0.5)), ...par((s) => placa(0.045, 0.045, 0.42, s * 0.82, 0.56, -1.85, FARO, -0.3, s * -0.25)),
      ...par((s) => placa(0.55, 0.035, 0.05, s * 0.48, 0.74, 2.27, CALAVERA, 0, s * 0.25)), placa(0.3, 0.03, 0.05, 0, 0.42, 2.3, CALAVERA),
    ]];
  },
  // Motor adelante: cofre muy largo, cabina atrás y cadera ancha.
  bravio() {
    const cabina: Corte[] = [[-0.55, 0.66, 0.82, 0.86], [0.1, 0.77, 0.84, 1.17], [0.75, 0.77, 0.86, 1.24], [1.35, 0.68, 0.88, 1.14], [2.0, 0.55, 0.9, 0.97]];
    return [[
      casco([[-2.37, 0.76, 0.22, 0.55], [-2.1, 0.95, 0.18, 0.7], [-1.45, 1.02, 0.18, 0.87], [-0.6, 0.95, 0.19, 0.86], [0.4, 0.93, 0.19, 0.88], [1.4, 1.03, 0.2, 0.98], [2.05, 0.99, 0.26, 0.98], [2.37, 0.93, 0.36, 0.9]], CUERPO, PINTURA),
      casco(cabina, CABINA, VIDRIO), techo(cabina, 1, 3),
      casco([[-2.0, 0.24, 0.6, 0.74], [-1.3, 0.34, 0.7, 0.93], [-0.5, 0.36, 0.75, 0.93]], [[1, 0], [0.92, 0.8], [0.6, 1]], PINTURA),
      placa(0.42, 0.02, 0.3, 0, 0.945, -1.05, CARBON),
      ...par((s) => placa(0.05, 0.24, 0.42, s * 0.955, 0.55, -0.72, CARBON, 0.25)),
      bloque(1.3, 0.2, 0.14, 0, 0.4, -2.33, CARBON, 0.05), bloque(1.9, 0.05, 0.3, 0, 0.18, -2.2, CARBON, 0.02), bloque(1.7, 0.2, 0.14, 0, 0.36, 2.34, CARBON, 0.05),
      placa(1.7, 0.05, 0.26, 0, 1.03, 2.22, PINTURA, 0.3), ...par((s) => bloque(0.22, 0.12, 0.13, s * 0.98, 0.98, 0.0, PINTURA, 0.04)),
      ...[-0.3, -0.1, 0.1, 0.3].map((x) => escape(x, 0.36, 2.38, 0.075)), ...tren(2.05, 0.36, [-1.45, 1.42], 0.32, 0xaeb6bf, 5),
    ], [
      ...par((s) => placa(0.36, 0.06, 0.12, s * 0.7, 0.68, -2.17, FARO, 0, s * -0.35)), ...par((s) => placa(0.05, 0.16, 0.06, s * 0.86, 0.45, -2.17, FARO)),
      ...[-0.72, -0.46, 0.46, 0.72].map((x) => placa(0.2, 0.12, 0.05, x, 0.74, 2.37, CALAVERA)),
    ]];
  },
  ejecutivo() {
    const cabina: Corte[] = [[-1.15, 0.72, 0.88, 0.92], [-0.45, 0.81, 0.9, 1.3], [0.3, 0.82, 0.92, 1.41], [1.0, 0.79, 0.93, 1.35], [1.85, 0.7, 0.95, 1.02]];
    return [[
      casco([[-2.47, 0.8, 0.28, 0.72], [-2.2, 0.94, 0.22, 0.82], [-1.4, 0.98, 0.2, 0.92], [0, 0.98, 0.2, 0.96], [1.4, 0.98, 0.2, 1.0], [2.2, 0.95, 0.25, 0.99], [2.47, 0.87, 0.34, 0.93]], CUERPO, PINTURA),
      casco(cabina, CABINA, VIDRIO), techo(cabina, 1, 3),
      ...par((s) => placa(0.02, 0.42, 0.06, s * 0.74, 1.13, 0.32, PINTURA, 0, 0, s * 0.22)),
      bloque(1.0, 0.32, 0.1, 0, 0.55, -2.45, CARBON, 0.05), ...[-0.3, -0.1, 0.1, 0.3].map((x) => placa(0.03, 0.28, 0.04, x, 0.55, -2.51, CROMO)),
      ...par((s) => placa(0.02, 0.035, 3.6, s * 0.985, 0.42, 0, CROMO)), ...par((s) => bloque(0.2, 0.13, 0.14, s * 0.98, 1.0, -0.5, PINTURA, 0.05)),
      ...par((s) => placa(0.02, 0.03, 0.2, s * 0.985, 0.8, -0.05, CROMO)), ...par((s) => escape(s * 0.62, 0.36, 2.46, 0.06)),
      bloque(1.5, 0.16, 0.1, 0, 0.36, 2.45, CARBON, 0.04), ...tren(1.98, 0.35, [-1.5, 1.5], 0.26, 0xd7dde4, 8),
    ], [
      ...par((s) => placa(0.4, 0.08, 0.1, s * 0.7, 0.74, -2.34, FARO, 0, s * -0.28)), placa(1.65, 0.05, 0.05, 0, 0.83, 2.47, CALAVERA), ...par((s) => placa(0.3, 0.12, 0.05, s * 0.72, 0.8, 2.45, CALAVERA, 0, s * 0.2)),
    ]];
  },
  rino() {
    const cabina: Corte[] = [[-1.05, 0.84, 1.18, 1.24], [-0.6, 0.93, 1.2, 1.78], [0.1, 0.95, 1.22, 1.93], [0.85, 0.93, 1.22, 1.9], [1.05, 0.9, 1.22, 1.3]];
    return [[
      casco([[-2.75, 0.95, 0.55, 1.1], [-2.5, 1.05, 0.5, 1.2], [-1.6, 1.08, 0.48, 1.26], [0, 1.07, 0.48, 1.27], [1.1, 1.08, 0.48, 1.27]], CUERPO, PINTURA),
      ...par((s) => bloque(0.14, 0.72, 1.75, s * 1.01, 0.91, 1.92, PINTURA, 0.05)), bloque(2.1, 0.7, 0.12, 0, 0.9, 2.73, PINTURA, 0.05), bloque(1.9, 0.1, 1.7, 0, 0.62, 1.92, CARBON, 0.03),
      casco(cabina, CABINA, VIDRIO), techo(cabina, 1, 3), ...par((s) => placa(0.03, 0.6, 0.1, s * 0.86, 1.5, 0.15, PINTURA, 0, 0, s * 0.2)),
      casco([[-2.4, 0.4, 1.1, 1.22], [-1.8, 0.5, 1.2, 1.36], [-1.15, 0.5, 1.2, 1.36]], [[1, 0], [0.9, 0.8], [0.6, 1]], PINTURA),
      bloque(1.5, 0.42, 0.12, 0, 0.86, -2.75, CARBON, 0.05), bloque(2.2, 0.28, 0.3, 0, 0.55, -2.72, METAL, 0.08),
      // Tumbaburros y barra antivuelco.
      ...par((s) => bloque(0.1, 0.85, 0.1, s * 0.55, 0.9, -2.93, CROMO, 0.04)), ...[0.7, 1.28].map((y) => bloque(1.7, 0.09, 0.09, 0, y, -2.93, CROMO, 0.04)),
      ...par((s) => placa(0.1, 0.95, 0.1, s * 0.8, 1.6, 1.3, CARBON, 0.25)), bloque(1.7, 0.1, 0.1, 0, 2.02, 1.42, CARBON, 0.04),
      ...[-1.75, 1.8].flatMap((z) => par((s) => bloque(0.16, 0.14, 1.25, s * 1.09, 1.02, z, CARBON, 0.06))),
      ...par((s) => bloque(0.28, 0.22, 0.15, s * 1.12, 1.4, -0.75, CARBON, 0.05)), ...tren(2.25, 0.48, [-1.75, 1.8], 0.36, 0x8a929b, 6),
    ], [
      ...par((s) => placa(0.34, 0.2, 0.06, s * 0.83, 1.02, -2.75, FARO)), ...[-0.45, -0.15, 0.15, 0.45].map((x) => bloque(0.22, 0.14, 0.08, x, 2.05, -0.35, FARO, 0.03)),
      ...par((s) => placa(0.14, 0.4, 0.05, s * 1.0, 0.98, 2.8, CALAVERA)),
    ]];
  },
  tractor() {
    const g = 0.42;
    const grande = (s: number) => [
      pintar(new THREE.CylinderGeometry(0.88, 0.88, g, 26).rotateZ(Math.PI / 2).translate(s * 1.02, 0.88, 1.05), LLANTA),
      pintar(new THREE.CylinderGeometry(0.5, 0.42, g + 0.04, 16).rotateZ(s * Math.PI / 2).translate(s * 1.02, 0.88, 1.05), 0xf2c230),
      ...Array.from({ length: 16 }, (_, i) => pintar(new THREE.BoxGeometry(g, 0.1, 0.16).translate(0, 0.9, 0).rotateX((i / 16) * Math.PI * 2).translate(s * 1.02, 0.88, 1.05), LLANTA)),
      casco([[0.0, 0.26, 1.35, 1.45], [0.45, 0.26, 1.76, 1.86], [1.05, 0.26, 1.9, 2.0], [1.7, 0.26, 1.72, 1.82], [2.1, 0.26, 1.3, 1.4]], [[0.95, 0], [1, 0.5], [0.95, 1]], PINTURA).translate(s * 0.98, 0, 0),
    ];
    return [[
      casco([[-2.1, 0.36, 0.85, 1.5], [-1.9, 0.44, 0.8, 1.6], [-0.9, 0.46, 0.8, 1.66], [0.2, 0.48, 0.8, 1.66]], [[0.95, 0], [1, 0.15], [1, 0.75], [0.85, 0.96], [0.4, 1]], PINTURA),
      bloque(0.7, 0.5, 3.2, 0, 0.72, -0.4, CARBON, 0.08), bloque(0.62, 0.55, 0.06, 0, 1.18, -2.1, CARBON, 0.03), ...[0, 1, 2].map((i) => placa(0.55, 0.03, 0.05, 0, 1.03 + i * 0.14, -2.14, CROMO)),
      ...par((s) => placa(0.03, 0.4, 0.9, s * 0.46, 1.2, -1.1, CARBON)),
      // Cabina de vidrio con marco.
      casco([[0.2, 0.62, 1.5, 2.3], [0.5, 0.72, 1.45, 2.45], [1.5, 0.72, 1.45, 2.45], [1.7, 0.66, 1.5, 2.35]], [[0.95, 0], [1, 0.2], [0.95, 0.95], [0.6, 1]], VIDRIO),
      bloque(1.7, 0.16, 1.85, 0, 2.56, 0.95, PINTURA, 0.07), ...[0.28, 1.66].flatMap((z) => par((s) => bloque(0.08, 1.1, 0.08, s * 0.72, 2.0, z, PINTURA, 0.03))),
      bloque(1.3, 0.75, 1.6, 0, 1.1, 1.0, PINTURA, 0.08), pintar(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 12).translate(0.3, 2.1, -0.9), CROMO), pintar(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12).translate(0.3, 1.95, -0.9), CARBON),
      bloque(1.7, 0.16, 0.16, 0, 0.5, -1.55, METAL, 0.04), ...grande(-1), ...grande(1), ...tren(2.0, 0.5, [-1.55], 0.3, 0xf2c230, 4, false),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => bloque(0.26, 0.55, 0.2, x, 0.75, -2.22, METAL, 0.05)),
    ], [
      ...par((s) => bloque(0.2, 0.16, 0.06, s * 0.24, 1.52, -2.02, FARO, 0.03)), ...par((s) => bloque(0.18, 0.12, 0.08, s * 0.6, 2.56, 0.0, FARO, 0.03)), ...par((s) => bloque(0.14, 0.14, 0.05, s * 0.98, 1.5, 2.12, CALAVERA, 0.02)),
      pintar(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12).translate(-0.5, 2.68, 1.2), 0xff9a1f),
    ]];
  },
  volcan() {
    const cabina: Corte[] = [[-1.0, 0.5, 0.64, 0.68], [-0.4, 0.62, 0.68, 1.04], [0.15, 0.62, 0.72, 1.14], [0.7, 0.52, 0.74, 1.08], [1.0, 0.42, 0.76, 0.9]];
    return [[
      casco([[-2.4, 0.5, 0.2, 0.34], [-2.15, 0.82, 0.17, 0.5], [-1.5, 1.05, 0.16, 0.84], [-0.8, 0.86, 0.18, 0.7], [0.1, 0.84, 0.18, 0.76], [1.0, 1.0, 0.19, 0.88], [1.6, 1.05, 0.22, 0.94], [2.15, 0.95, 0.32, 0.86]], CUERPO, PINTURA),
      casco(cabina, CABINA, VIDRIO),
      // Reactor a la vista.
      pintar(new THREE.CylinderGeometry(0.4, 0.46, 1.5, 22).rotateX(Math.PI / 2).translate(0, 0.9, 1.65), METAL), pintar(new THREE.CylinderGeometry(0.5, 0.42, 0.3, 22, 1, true).rotateX(Math.PI / 2).translate(0, 0.9, 2.4), CROMO),
      ...[1.05, 1.45, 1.85].map((z) => pintar(new THREE.TorusGeometry(0.47, 0.04, 8, 22).translate(0, 0.9, z), CARBON)),
      ...par((s) => placa(0.05, 0.62, 0.85, s * 0.86, 1.12, 1.95, PINTURA, -0.3, 0, s * -0.3)), ...par((s) => placa(0.5, 0.03, 0.5, s * 0.55, 0.2, -2.15, CARBON, 0, s * 0.3)),
      ...par((s) => placa(0.06, 0.28, 0.9, s * 0.88, 0.5, 0.1, CARBON, 0.1, s * -0.1)), ...tren(2.1, 0.37, [-1.5, 1.5], 0.34, 0xff6a1f, 3),
    ], [
      ...par((s) => placa(0.5, 0.035, 0.08, s * 0.55, 0.47, -2.16, 0xffb066, 0, s * -0.35)), pintar(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 22).rotateX(Math.PI / 2).translate(0, 0.9, 2.42), 0xff7a1a),
      ...[1.25, 1.65].map((z) => pintar(new THREE.TorusGeometry(0.465, 0.03, 6, 22).translate(0, 0.9, z), 0xff5a10)), ...par((s) => placa(0.04, 0.04, 2.0, s * 0.84, 0.24, 0.05, 0xff5a10)), ...par((s) => placa(0.35, 0.05, 0.05, s * 0.72, 0.68, 2.13, CALAVERA)),
    ]];
  },
  titan() {
    return [[
      casco([[-3.25, 1.05, 0.55, 2.3], [-3.1, 1.17, 0.5, 2.55], [-2.6, 1.2, 0.5, 2.9], [-1.5, 1.2, 0.5, 2.98], [-0.95, 1.18, 0.55, 2.95]], [[0.95, 0], [1, 0.06], [1, 0.6], [0.98, 0.9], [0.85, 0.99], [0.4, 1.01]], PINTURA),
      placa(2.08, 0.85, 0.06, 0, 2.02, -3.16, VIDRIO, 0.1), ...par((s) => placa(0.03, 0.72, 0.95, s * 1.195, 2.0, -2.5, VIDRIO)), bloque(2.3, 0.22, 0.4, 0, 2.62, -3.15, PINTURA, 0.08),
      bloque(1.7, 0.75, 0.1, 0, 1.15, -3.27, CARBON, 0.05), ...[0, 1, 2, 3].map((i) => placa(1.6, 0.05, 0.05, 0, 0.9 + i * 0.17, -3.34, CROMO)),
      bloque(2.5, 0.42, 0.4, 0, 0.52, -3.2, CROMO, 0.1), ...par((s) => bloque(0.16, 0.6, 0.1, s * 1.32, 2.05, -3.0, CARBON, 0.04)),
      bloque(0.95, 0.32, 6.0, 0, 0.72, 0.2, CARBON, 0.05), ...par((s) => pintar(new THREE.CylinderGeometry(0.33, 0.33, 1.2, 18).rotateX(Math.PI / 2).translate(s * 0.88, 0.72, -0.3), CROMO)),
      ...par((s) => pintar(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 14).translate(s * 1.0, 1.95, -0.78), CROMO)), bloque(1.9, 1.5, 0.12, 0, 1.6, -0.72, CARBON, 0.05),
      pintar(new THREE.CylinderGeometry(0.5, 0.6, 0.16, 20).translate(0, 1.0, 1.9), METAL), ...[1.45, 2.65].flatMap((z) => par((s) => bloque(0.5, 0.08, 1.15, s * 0.98, 1.13, z, PINTURA, 0.03))),
      ...tren(2.5, 0.52, [-2.35, 1.45, 2.65], 0.42, CROMO, 6, false), ...par((s) => casco([[-3.0, 0.22, 0.95, 1.05], [-2.35, 0.22, 1.13, 1.23], [-1.7, 0.22, 0.95, 1.05]], [[0.9, 0], [1, 0.5], [0.9, 1]], CARBON).translate(s * 1.05, 0, 0)),
    ], [
      ...par((s) => bloque(0.36, 0.26, 0.08, s * 0.98, 1.0, -3.24, FARO, 0.04)), ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => bloque(0.16, 0.08, 0.08, x, 2.8, -3.2, 0xffa63d, 0.02)),
      ...par((s) => bloque(0.4, 0.14, 0.06, s * 0.8, 0.85, 3.22, CALAVERA, 0.02)), ...par((s) => placa(0.04, 0.05, 2.1, s * 1.22, 0.62, -2.0, 0xffa63d)),
    ]];
  },
};

export function crearAuto(id: IdAuto): Modelo {
  const [cuerpo, luces] = modelos[id]();
  return unir(cuerpo, luces, AUTOS[id].alto);
}
