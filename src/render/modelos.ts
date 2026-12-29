import * as THREE from 'three';
import { AUTOS, type IdAuto } from '../config/autos';
import { VEHICULOS, type TipoVehiculo } from '../config/vehiculos';
import { crearAuto } from './autos';
import { bloque, casco, tren, CALAVERA, CUERPO, FARO, LLANTA, METAL, NEON, PINTURA, VIDRIO, caja, pintar, unir, type Modelo } from './piezas';

/** Usa el modelo de un auto del jugador, a la medida del vehículo de tráfico. */
function prestar(id: IdAuto, tipo: TipoVehiculo): Modelo {
  const m = crearAuto(id);
  const d = VEHICULOS[tipo];
  const a = AUTOS[id];
  for (const g of [m.carroceria, m.luces]) g.scale(d.ancho / a.ancho, d.alto / a.alto, d.largo / a.largo);
  return m;
}

const cilindro = (r0: number, r1: number, l: number, x: number, y: number, z: number, color: number, lados = 18): THREE.BufferGeometry =>
  pintar(new THREE.CylinderGeometry(r0, r1, l, lados).translate(x, y, z), color);

/** Cabina de camión con parrilla, sobre la que se montan las cajas de los especiales. */
function frente(l: number, a: number, h: number, chato: number): [THREE.BufferGeometry[], THREE.BufferGeometry[]] {
  const m = l / 2;
  const w = a / 2;
  return [
    [
      casco([[-m, w * 0.9, 0.45, h * 0.62], [-m + 0.2, w * 0.98, 0.4, h * 0.78], [-m + 0.7, w, 0.4, h * 0.95], [-m + chato, w, 0.45, h * 0.96]], [[0.95, 0], [1, 0.06], [1, 0.6], [0.97, 0.9], [0.82, 0.99], [0.4, 1.01]], PINTURA),
      caja(a * 0.84, h * 0.24, 0.05, 0, h * 0.62, -m + 0.07, VIDRIO),
      ...[-1, 1].map((s) => caja(0.04, h * 0.24, chato * 0.5, s * (w + 0.005), h * 0.66, -m + chato * 0.55, VIDRIO)),
      bloque(a * 0.62, 0.32, 0.08, 0, 0.82, -m - 0.02, LLANTA, 0.03), bloque(a, 0.26, 0.24, 0, 0.5, -m + 0.04, METAL, 0.06),
      bloque(a * 0.7, 0.26, l - 0.6, 0, 0.62, 0.1, LLANTA, 0.03),
    ],
    [...[-1, 1].map((s) => caja(0.3, 0.16, 0.06, s * w * 0.76, 0.84, -m - 0.03, FARO)), ...[-1, 1].map((s) => caja(0.26, 0.14, 0.05, s * w * 0.78, 0.85, m + 0.02, CALAVERA))],
  ];
}

const constructores: Record<TipoVehiculo, () => Modelo> = {
  auto: () => prestar('ejecutivo', 'auto'),
  deportivo: () => prestar('bravio', 'deportivo'),
  tractor: () => prestar('tractor', 'tractor'),
  camioneta() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.camioneta;
    const m = l / 2;
    const w = a / 2;
    const lados = [-1, 1];
    return unir([
      // Carrocería en una pieza: cofre corto y techo alto.
      casco([[-m, w * 0.84, 0.36, 0.86], [-m + 0.25, w * 0.96, 0.3, 1.02], [-m + 0.85, w, 0.28, 1.2], [m - 0.3, w, 0.28, 1.24], [m, w * 0.95, 0.34, 1.2]], CUERPO, PINTURA),
      casco([[-m + 0.75, w * 0.86, 1.1, 1.18], [-m + 1.5, w * 0.95, 1.15, h * 0.93], [-m + 2.1, w * 0.97, 1.15, h], [m - 0.3, w * 0.97, 1.15, h], [m - 0.03, w * 0.92, 1.15, h * 0.95]], [[1, 0], [0.98, 0.4], [0.93, 0.82], [0.8, 0.97], [0.4, 1.01]], PINTURA),
      casco([[-m + 0.79, w * 0.8, 1.2, 1.24], [-m + 1.42, w * 0.86, 1.24, h * 0.9]], [[1, 0], [0.9, 0.9], [0.5, 1]], VIDRIO).translate(0, 0.035, -0.05),
      ...lados.flatMap((s) => [[-0.85, 0.85], [0.25, 0.95]].map(([z, d]) => caja(0.03, 0.48, d!, s * w * 0.965, 1.56, z!, VIDRIO))),
      caja(a * 0.7, 0.45, 0.03, 0, 1.6, m - 0.02, VIDRIO), bloque(a * 0.6, 0.2, 0.08, 0, 0.68, -m - 0.01, LLANTA, 0.03),
      bloque(a * 0.96, 0.2, 0.18, 0, 0.42, -m + 0.02, METAL, 0.06), bloque(a * 0.96, 0.2, 0.16, 0, 0.42, m, METAL, 0.06),
      ...lados.map((s) => bloque(0.2, 0.2, 0.12, s * (w + 0.06), 1.3, -m + 1.2, LLANTA, 0.05)), ...lados.map((s) => bloque(0.05, 0.08, 3, s * w, 0.62, 0.3, LLANTA, 0.02)),
      ...tren(a, 0.38, [-m + 1.05, m - 1.05], 0.28, 0xb9c2cc, 6),
    ], [...lados.map((s) => bloque(0.32, 0.17, 0.08, s * w * 0.68, 0.84, -m + 0.02, FARO, 0.04)), ...lados.map((s) => bloque(0.12, 0.55, 0.05, s * w * 0.84, 1.1, m, CALAVERA, 0.02))], h);
  },
  autobus() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.autobus;
    const m = l / 2;
    const w = a / 2;
    const lados = [-1, 1];
    return unir([
      casco([[-m, w * 0.92, 0.42, h * 0.9], [-m + 0.25, w, 0.34, h * 0.98], [-m + 1.2, w, 0.32, h], [m - 0.4, w, 0.32, h], [m, w * 0.95, 0.4, h * 0.96]], [[0.96, 0], [1, 0.05], [1, 0.6], [0.98, 0.88], [0.86, 0.98], [0.4, 1.005]], PINTURA),
      // Parabrisas panorámico y ventanas corridas con postes.
      bloque(a * 0.88, h * 0.4, 0.1, 0, h * 0.62, -m + 0.03, VIDRIO, 0.04), bloque(a * 0.75, 0.8, 0.06, 0, h * 0.66, m - 0.01, VIDRIO, 0.03),
      ...lados.map((s) => caja(0.04, h * 0.31, l - 1.5, s * (w + 0.002), h * 0.63, 0.1, VIDRIO)),
      ...lados.flatMap((s) => [-3.4, -1.7, 0, 1.7, 3.4].map((z) => caja(0.02, h * 0.31, 0.09, s * (w + 0.022), h * 0.63, z, METAL))),
      bloque(a * 0.7, 0.22, 2.6, 0, h + 0.06, 1.5, METAL, 0.08), bloque(a * 0.6, 0.18, 1.2, 0, h + 0.05, -2.8, METAL, 0.07),
      bloque(a * 0.98, 0.24, 0.14, 0, 0.48, -m + 0.02, LLANTA, 0.05), ...lados.map((s) => bloque(0.12, 0.42, 0.14, s * (w + 0.12), h * 0.7, -m + 0.1, LLANTA, 0.04)),
      ...tren(a + 0.02, 0.5, [-m + 2.2, m - 2.6], 0.34, 0xb9c2cc, 8),
    ], [
      ...lados.map((s) => bloque(0.4, 0.18, 0.06, s * w * 0.68, 0.82, -m + 0.01, FARO, 0.04)), bloque(a * 0.62, 0.24, 0.05, 0, h * 0.87, -m + 0.06, 0xffb23d, 0.02),
      ...lados.map((s) => bloque(0.16, 0.6, 0.05, s * w * 0.82, 1.1, m, CALAVERA, 0.02)), ...lados.map((s) => caja(0.03, 0.05, l - 1.6, s * (w + 0.01), h * 0.4, 0.1, NEON)),
    ], h);
  },
  trailer() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.trailer;
    const m = l / 2;
    const w = a / 2;
    const [c, f] = frente(l, a, h * 0.92, 2.5);
    return unir([
      ...c,
      // Caja con costillas, puertas traseras y faldón.
      bloque(a, h - 1.05, l - 3.1, 0, (h + 1.05) / 2, 1.55, 0xdfe5ee, 0.08), bloque(a + 0.02, 0.6, l - 3.3, 0, 1.75, 1.55, PINTURA, 0.02),
      ...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => caja(0.03, h - 1.3, 0.07, s * (w + 0.005), (h + 1.05) / 2, -m + 3.8 + i * 1.2, 0xb4bdca))),
      caja(0.05, h - 1.3, 0.04, 0, (h + 1.05) / 2, m + 0.01, METAL), ...[-1, 1].map((s) => bloque(0.08, 0.5, 4, s * (w - 0.06), 0.75, 0.5, METAL, 0.02)),
      ...[-1, 1].map((s) => cilindro(0.09, 0.09, h * 0.85, s * (w - 0.15), h * 0.55, -m + 2.7, 0xc9d1da, 12)), bloque(a * 0.9, 0.5, 1.4, 0, h * 0.95, -m + 1.75, PINTURA, 0.2),
      ...tren(a, 0.5, [-m + 1.3, -m + 3.7, m - 2.9, m - 1.6], 0.4, 0xc9d1da, 6, false),
    ], [...f, ...[-1, 1].map((s) => caja(0.03, 0.06, l - 3.4, s * (w + 0.01), 1.16, 1.55, 0xffa63d))], h);
  },
  pipa() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.pipa;
    const m = l / 2;
    const [c, f] = frente(l, a, h * 0.86, 2.4);
    const r = (h - 1.0) / 2;
    const largo = l - 3.2;
    const y = 1.0 + r;
    const tanque = (g: THREE.BufferGeometry, z: number, color: number) => pintar(g.rotateX(Math.PI / 2).scale(1.08, 1, 1).translate(0, y, z), color);
    return unir([
      ...c, tanque(new THREE.CapsuleGeometry(r, largo - r, 8, 24), 1.5, PINTURA),
      ...[-0.32, 0, 0.32].map((k) => tanque(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.16, 26), 1.5 + k * largo, METAL)),
      bloque(0.6, 0.12, largo * 0.8, 0, h, 1.5, METAL, 0.03), ...[-1.8, 1.5, 4].map((z) => cilindro(0.22, 0.26, 0.2, 0, h + 0.08, z, METAL, 14)),
      ...tren(a, 0.5, [-m + 1.3, -m + 3.4, m - 2.7, m - 1.4], 0.4, 0xffd166, 6, false),
    ], [...f, ...[-1, 1].map((s) => caja(0.04, 0.12, largo * 0.72, s * (r * 1.08 + 0.02), y, 1.5, CALAVERA))], h);
  },
  volteo() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.volteo;
    const m = l / 2;
    const [c, f] = frente(l, a, h * 0.92, 2);
    return unir([
      ...c,
      // Tolva inclinada con costillas y carga de grava.
      casco([[-m + 2.2, a * 0.44, 1.2, h], [-m + 2.6, a * 0.5, 1.05, h], [m - 0.6, a * 0.5, 1.0, h - 0.1], [m, a * 0.48, 1.25, h - 0.15]], [[0.7, 0], [0.95, 0.4], [1, 1]], PINTURA, 1),
      ...[-1.1, 0.1, 1.3, 2.5].flatMap((z) => [-1, 1].map((s) => bloque(0.12, 1.5, 0.16, s * (a / 2 - 0.04), 2.1, z, METAL, 0.03))),
      casco([[-m + 2.5, 0.9, h - 0.2, h], [0.8, 1.05, h - 0.2, h + 0.35], [m - 0.3, 0.9, h - 0.3, h - 0.05]], [[1, 0], [0.6, 0.8], [0.2, 1]], 0x6b5f52, 3),
      bloque(a, 0.12, 1.2, 0, h - 0.02, -m + 1.9, PINTURA, 0.04), ...tren(a, 0.52, [-m + 1.2, m - 2.3, m - 1.1], 0.4, 0x9aa3ad, 6, false),
    ], [...f, ...[-0.7, 0.7].map((x) => cilindro(0.09, 0.09, 0.16, x, h + 0.1, -m + 1.5, 0xff9a1f, 10))], h);
  },
  cohetes() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.cohetes;
    const m = l / 2;
    const [c, f] = frente(l, a, 2.1, 1.7);
    const tubos: THREE.BufferGeometry[] = [];
    const puntas: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 3; k++) {
        const x = -0.72 + i * 0.48;
        const z = -0.5 + k * 1.05;
        tubos.push(cilindro(0.17, 0.17, 1.0, 0, 0, 0, [0xffd166, 0xf8f9fa, 0x35e0ff][(i + k) % 3]!, 12).rotateX(0.25).translate(x, 1.6, z));
        puntas.push(cilindro(0.01, 0.17, 0.32, 0, 0.66, 0, 0xff5a36, 12).rotateX(0.25).translate(x, 1.6, z));
      }
    }
    return unir([...c, bloque(a, 0.2, l - 1.8, 0, 1.0, 0.85, PINTURA, 0.04), bloque(a, 0.4, 0.1, 0, 1.25, m - 0.05, PINTURA, 0.03), ...[-1, 1].map((s) => bloque(0.08, 0.4, l - 1.9, s * (a / 2 - 0.04), 1.25, 0.85, PINTURA, 0.03)), ...tubos, ...tren(a, 0.42, [-m + 1.1, m - 1.2], 0.3, 0xffd166, 5, false)], [...f, ...puntas], h);
  },
  iman() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.iman;
    const m = l / 2;
    const [c, f] = frente(l, a, 2.4, 1.9);
    const aro = pintar(new THREE.TorusGeometry(0.75, 0.24, 12, 22, Math.PI).rotateZ(Math.PI).translate(0, 2.0, 0.9), 0xd00000);
    return unir([...c, bloque(a, 0.24, l - 2, 0, 1.0, 1, PINTURA, 0.05), aro, ...[-0.75, 0.75].map((x) => cilindro(0.24, 0.24, 0.5, x, 2.25, 0.9, 0xf1f3f5, 14)), bloque(0.9, 0.4, 0.9, 0, 1.25, 0.9, METAL, 0.08), ...tren(a, 0.48, [-m + 1.2, m - 1.3], 0.34, 0xc77dff, 5, false)],
      [...f, ...[-0.75, 0.75].map((x) => cilindro(0.26, 0.26, 0.08, x, 2.54, 0.9, 0xe0aaff, 14)), ...[1.9, 2.4].map((z) => pintar(new THREE.TorusGeometry(0.5, 0.05, 6, 18).translate(0, 1.7, z), 0xc77dff))], h);
  },
  valores() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.valores;
    const m = l / 2;
    const [c, f] = frente(l, a, 2.3, 1.7);
    return unir([
      ...c, bloque(a, 1.75, l - 1.75, 0, 1.75, 0.87, PINTURA, 0.14), bloque(a + 0.03, 0.28, l - 1.9, 0, 1.75, 0.87, 0xffd166, 0.03), bloque(1.3, 1.2, 0.08, 0, 1.7, m + 0.01, METAL, 0.05),
      pintar(new THREE.TorusGeometry(0.28, 0.05, 8, 18).translate(0, 1.7, m + 0.07), 0xffd166), ...[-1.6, 0, 1.6].flatMap((z) => [-1, 1].map((s) => cilindro(0.05, 0.05, 0.06, 0, 0, 0, METAL, 8).rotateZ(Math.PI / 2).translate(s * (a / 2 + 0.02), 2.35, z + 0.87))),
      ...tren(a, 0.46, [-m + 1.2, m - 1.2], 0.34, 0xffd166, 6, false),
    ], [...f, ...[-1, 1].map((s) => pintar(new THREE.CircleGeometry(0.42, 22).rotateY((s * Math.PI) / 2).translate(s * (a / 2 + 0.03), 1.76, 0.87), 0xffe08a))], h);
  },
  energia() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.energia;
    const m = l / 2;
    const [c, f] = frente(l, a, 2.1, 1.7);
    return unir([...c, bloque(a, 0.3, l - 1.8, 0, 1.0, 0.85, PINTURA, 0.05), ...[-0.35, 0.75, 1.85].map((z) => bloque(a - 0.3, 0.2, 0.8, 0, 2.25, z, LLANTA, 0.05)), ...tren(a, 0.42, [-m + 1.1, m - 1.2], 0.3, 0x35e0ff, 5, false)],
      [...f, ...[-0.35, 0.75, 1.85].flatMap((z) => [-0.55, 0, 0.55].map((x) => cilindro(0.22, 0.22, 1.0, x, 1.65, z, 0x35e0ff, 12)))], h);
  },
};

export const crearModelo = (tipo: TipoVehiculo): Modelo => constructores[tipo]();
