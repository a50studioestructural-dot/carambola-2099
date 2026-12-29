import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { JUGADOR, VEHICULOS, type TipoVehiculo } from '../config/vehiculos';

/** Un modelo son dos mallas: la carrocería (recibe luz) y las luces (brillan solas). */
export interface Modelo {
  carroceria: THREE.BufferGeometry;
  luces: THREE.BufferGeometry;
}

const PINTURA = 0xffffff; // se multiplica por el color de cada vehículo
const VIDRIO = 0x10161e;
const LLANTA = 0x15171a;
const METAL = 0x5a636c;
const FARO = 0xd8f4ff;
const CALAVERA = 0xff2436;
const NEON = 0x35e0ff;

function pintar(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = s.getAttribute('position').count;
  const datos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(datos, i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(datos, 3));
  return s;
}

function caja(ancho: number, alto: number, largo: number, x: number, y: number, z: number, color: number): THREE.BufferGeometry {
  return pintar(new THREE.BoxGeometry(ancho, alto, largo).translate(x, y, z), color);
}

/** Silueta lateral [z, altura] estirada a lo ancho. El frente es -z. */
function silueta(puntos: [number, number][], ancho: number, color: number, bisel = 0.06): THREE.BufferGeometry {
  const forma = new THREE.Shape(puntos.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(forma, {
    depth: ancho - bisel * 2, bevelEnabled: true, bevelSize: bisel * 0.6, bevelThickness: bisel, bevelSegments: 1,
  });
  g.translate(0, 0, -(ancho - bisel * 2) / 2).rotateY(-Math.PI / 2);
  return pintar(g, color);
}

function ruedas(ancho: number, radio: number, zs: number[]): THREE.BufferGeometry[] {
  const partes: THREE.BufferGeometry[] = [];
  for (const z of zs) {
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(radio, radio, 0.28, 14).rotateZ(Math.PI / 2);
      partes.push(pintar(g.translate(s * (ancho / 2 - 0.15), radio, z), LLANTA));
      const r = new THREE.CylinderGeometry(radio * 0.55, radio * 0.55, 0.3, 8).rotateZ(Math.PI / 2);
      partes.push(pintar(r.translate(s * (ancho / 2 - 0.15), radio, z), METAL));
    }
  }
  return partes;
}

function unir(cuerpo: THREE.BufferGeometry[], luces: THREE.BufferGeometry[], alto: number): Modelo {
  // Los modelos se dibujan desde el piso; la física usa el centro de la caja.
  return {
    carroceria: mergeGeometries(cuerpo).translate(0, -alto / 2, 0),
    luces: mergeGeometries(luces).translate(0, -alto / 2, 0),
  };
}

const constructores: Record<TipoVehiculo, () => Modelo> = {
  auto() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.auto;
    const m = l / 2;
    return unir(
      [
        silueta([[-m, 0.3], [-m + 0.05, 0.62], [-1.0, 0.86], [1.75, 0.95], [m - 0.05, 0.82], [m, 0.3]], a, PINTURA),
        silueta([[-1.15, 0.84], [-0.3, h - 0.08], [0.95, h - 0.04], [1.8, 0.93]], a - 0.34, VIDRIO),
        caja(a - 0.5, 0.05, 1.1, 0, h - 0.01, 0.35, PINTURA),
        ...ruedas(a, 0.36, [-1.4, 1.4]),
      ],
      [
        caja(a - 0.25, 0.07, 0.08, 0, 0.62, -m - 0.02, FARO),
        caja(a - 0.2, 0.08, 0.08, 0, 0.78, m + 0.01, CALAVERA),
      ],
      h,
    );
  },
  camioneta() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.camioneta;
    const m = l / 2;
    return unir(
      [
        silueta([[-m, 0.35], [-m + 0.05, 1.05], [-m + 1.0, 1.35], [-m + 1.6, h - 0.05], [m - 0.05, h], [m, 0.35]], a, PINTURA),
        silueta([[-m + 0.93, 1.38], [-m + 1.5, h - 0.2], [-m + 1.75, h - 0.2], [-m + 1.75, 1.38]], a + 0.03, VIDRIO, 0.02),
        caja(a + 0.02, 0.5, 1.0, 0, h - 0.55, -m + 2.5, VIDRIO),
        caja(a + 0.03, 0.12, l - 0.6, 0, 0.55, 0, METAL),
        ...ruedas(a, 0.42, [-1.75, 1.75]),
      ],
      [
        caja(a - 0.2, 0.1, 0.08, 0, 0.95, -m - 0.01, FARO),
        caja(0.12, 0.9, 0.06, -a / 2 + 0.12, 1.5, m + 0.02, CALAVERA),
        caja(0.12, 0.9, 0.06, a / 2 - 0.12, 1.5, m + 0.02, CALAVERA),
      ],
      h,
    );
  },
  autobus() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.autobus;
    const m = l / 2;
    return unir(
      [
        silueta([[-m, 0.4], [-m + 0.1, 2.0], [-m + 0.6, h - 0.05], [m - 0.1, h], [m, 0.4]], a, PINTURA, 0.12),
        caja(a + 0.03, 0.95, l - 1.6, 0, 2.05, 0.35, VIDRIO),
        silueta([[-m - 0.03, 1.3], [-m + 0.08, 2.15], [-m + 0.45, h - 0.35], [-m + 0.55, 1.3]], a - 0.2, VIDRIO, 0.02),
        ...ruedas(a, 0.5, [-m + 2.1, m - 2.4]),
      ],
      [
        caja(a - 0.2, 0.12, 0.08, 0, 0.85, -m - 0.02, FARO),
        caja(a - 0.3, 0.12, 0.08, 0, 1.1, m + 0.02, CALAVERA),
        caja(0.05, 0.07, l - 1, a / 2 + 0.02, 1.25, 0, NEON),
        caja(0.05, 0.07, l - 1, -a / 2 - 0.02, 1.25, 0, NEON),
      ],
      h,
    );
  },
  trailer() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.trailer;
    const m = l / 2;
    return unir(
      [
        silueta([[-m, 0.5], [-m, 1.6], [-m + 0.5, 2.9], [-m + 2.4, 3.1], [-m + 2.4, 0.5]], a - 0.1, METAL),
        silueta([[-m - 0.02, 1.7], [-m + 0.38, 2.7], [-m + 0.7, 2.7], [-m + 0.7, 1.7]], a - 0.3, VIDRIO, 0.02),
        caja(a, h - 1.05, l - 2.9, 0, 1.05 + (h - 1.05) / 2, 1.45, PINTURA),
        caja(a - 0.6, 0.35, l - 1.5, 0, 0.8, 0.6, LLANTA),
        ...ruedas(a, 0.52, [-m + 1.3, -m + 3.6, m - 2.9, m - 1.6]),
      ],
      [
        caja(a - 0.4, 0.14, 0.08, 0, 1.0, -m - 0.05, FARO),
        caja(a - 0.3, 0.14, 0.08, 0, 1.15, m + 0.02, CALAVERA),
        caja(0.05, 0.08, l - 3.2, a / 2 + 0.02, 1.2, 1.45, 0xffa63d),
        caja(0.05, 0.08, l - 3.2, -a / 2 - 0.02, 1.2, 1.45, 0xffa63d),
      ],
      h,
    );
  },
  pipa() {
    const { largo: l, ancho: a, alto: h } = VEHICULOS.pipa;
    const m = l / 2;
    const radio = (h - 1.1) / 2;
    const tanque = (r: number, largo: number, z: number, color: number) =>
      pintar(new THREE.CylinderGeometry(r, r, largo, 18).rotateX(Math.PI / 2).scale(a / 2 / radio, 1, 1).translate(0, 1.1 + radio, z), color);
    return unir(
      [
        silueta([[-m, 0.5], [-m, 1.6], [-m + 0.5, 2.7], [-m + 2.3, 2.9], [-m + 2.3, 0.5]], a - 0.1, METAL),
        silueta([[-m - 0.02, 1.6], [-m + 0.36, 2.5], [-m + 0.7, 2.5], [-m + 0.7, 1.6]], a - 0.3, VIDRIO, 0.02),
        tanque(radio, l - 2.9, 1.35, PINTURA),
        // Franjas negras de peligro.
        ...[-1.9, 1.3, 4.5].map((z) => tanque(radio + 0.02, 0.45, z, LLANTA)),
        caja(a - 0.6, 0.35, l - 1.5, 0, 0.85, 0.6, LLANTA),
        caja(0.8, 0.12, l - 5, 0, h - 0.02, 1.35, METAL),
        ...ruedas(a, 0.52, [-m + 1.3, -m + 3.6, m - 2.7, m - 1.4]),
      ],
      [
        caja(a - 0.4, 0.14, 0.08, 0, 1.0, -m - 0.05, FARO),
        caja(a - 0.3, 0.14, 0.08, 0, 1.0, m + 0.02, CALAVERA),
        caja(0.05, 0.14, l - 3.2, a / 2 + 0.03, 1.1 + radio, 1.35, 0xff3b1f),
        caja(0.05, 0.14, l - 3.2, -a / 2 - 0.03, 1.1 + radio, 1.35, 0xff3b1f),
      ],
      h,
    );
  },
};

export const crearModelo = (tipo: TipoVehiculo): Modelo => constructores[tipo]();

export function crearModeloJugador(): Modelo {
  const { largo: l, ancho: a, alto: h } = JUGADOR;
  const m = l / 2;
  return unir(
    [
      silueta([[-m, 0.24], [-m, 0.4], [-0.9, 0.74], [1.6, 0.86], [m - 0.05, 0.92], [m, 0.3]], a, PINTURA),
      silueta([[-1.2, 0.68], [-0.2, h - 0.12], [0.6, h - 0.1], [1.9, 0.88]], a - 0.55, VIDRIO),
      caja(0.35, 0.03, 3.2, 0.32, 0.93, 0.7, VIDRIO).rotateX(0.01),
      caja(a - 0.1, 0.05, 0.42, 0, h - 0.1, m - 0.25, PINTURA),
      caja(0.07, 0.28, 0.3, -0.7, h - 0.26, m - 0.25, LLANTA),
      caja(0.07, 0.28, 0.3, 0.7, h - 0.26, m - 0.25, LLANTA),
      ...ruedas(a, 0.37, [-1.5, 1.45]),
    ],
    [
      caja(0.6, 0.06, 0.1, -0.62, 0.5, -m + 0.12, FARO),
      caja(0.6, 0.06, 0.1, 0.62, 0.5, -m + 0.12, FARO),
      caja(a - 0.15, 0.09, 0.08, 0, 0.74, m + 0.01, CALAVERA),
      caja(0.05, 0.05, 2.2, a / 2 + 0.01, 0.32, 0, NEON),
      caja(0.05, 0.05, 2.2, -a / 2 - 0.01, 0.32, 0, NEON),
    ],
    h,
  );
}
