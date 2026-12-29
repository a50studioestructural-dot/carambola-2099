import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLASES_OBJETO, OBJETOS, type ClaseObjeto } from '../config/objetos';
import type { Objeto } from '../sim/objetos';
import { LLANTA, METAL, VIDRIO, bloque, pintar } from './piezas';

const cil = (r0: number, r1: number, h: number, x: number, y: number, z: number, color: number, lados = 14) =>
  pintar(new THREE.CylinderGeometry(r0, r1, h, lados).translate(x, y, z), color);

type Par = [THREE.BufferGeometry[], THREE.BufferGeometry[]];

/** Cada modelo: lo que recibe luz y lo que brilla. Se arman desde el piso. */
const modelos: Record<ClaseObjeto, () => Par> = {
  // El brazo apunta a -x, hacia la calle.
  poste: () => [[cil(0.07, 0.13, 7, 0, 3.5, 0, 0x5d6877, 10), cil(0.22, 0.26, 0.5, 0, 0.25, 0, METAL), bloque(2.1, 0.1, 0.14, 1, 6.9, 0, 0x5d6877, 0.04)], [bloque(1.1, 0.07, 0.24, 1.45, 6.82, 0, 0xfff0c9, 0.03), bloque(0.05, 1.2, 0.05, 0.13, 2.6, 0, 0x35e0ff, 0.02)]],
  barril: () => [[cil(0.3, 0.3, 1, 0, 0.5, 0, OBJETOS.barril.color, 16), ...[0.3, 0.68].map((y) => cil(0.31, 0.31, 0.15, 0, y, 0, 0xf4f4f4, 16))], []],
  explosivo: () => [[cil(0.32, 0.32, 1.05, 0, 0.52, 0, OBJETOS.explosivo.color, 16), ...[0.05, 0.36, 0.7, 1.0].map((y) => cil(0.34, 0.34, 0.05, 0, y, 0, 0x3a0a0a, 16))], [cil(0.328, 0.328, 0.16, 0, 0.53, 0, 0xffc531, 16)]],
  // Androide de reparto: pantalla por cara, para que se note que no es una persona.
  robot: () => [[
    bloque(0.5, 0.62, 0.32, 0, 1.05, 0, OBJETOS.robot.color, 0.1), bloque(0.4, 0.34, 0.34, 0, 1.56, 0, OBJETOS.robot.color, 0.1), cil(0.06, 0.06, 0.12, 0, 1.38, 0, METAL, 8),
    ...[-1, 1].flatMap((s) => [bloque(0.13, 0.7, 0.16, s * 0.13, 0.4, 0, 0x5b6675, 0.05), bloque(0.17, 0.08, 0.3, s * 0.13, 0.05, -0.04, LLANTA, 0.03), bloque(0.1, 0.56, 0.12, s * 0.31, 1.02, 0, 0x5b6675, 0.04)]),
    bloque(0.36, 0.4, 0.16, 0, 1.08, 0.23, 0xff7a1a, 0.05),
  ], [bloque(0.3, 0.13, 0.03, 0, 1.58, -0.17, 0x35e0ff, 0.01), bloque(0.12, 0.05, 0.02, 0, 1.15, -0.165, 0xff3d8f, 0.01), cil(0.03, 0.03, 0.08, 0, 1.77, 0, 0xff3d8f, 6)]],
  bote: () => [[cil(0.3, 0.25, 0.92, 0, 0.46, 0, OBJETOS.bote.color, 14), cil(0.32, 0.32, 0.12, 0, 0.98, 0, METAL, 14)], [cil(0.305, 0.3, 0.05, 0, 0.8, 0, 0x5dff8f, 14)]],
  banca: () => [[...[-0.2, 0, 0.2].map((x) => bloque(0.16, 0.06, 1.9, x, 0.46, 0, OBJETOS.banca.color, 0.02)), bloque(0.06, 0.4, 1.9, 0.28, 0.7, 0, OBJETOS.banca.color, 0.02), ...[-0.75, 0.75].map((z) => bloque(0.5, 0.44, 0.08, 0, 0.22, z, METAL, 0.02))], []],
  caseta: () => [[
    bloque(1.9, 0.95, 1.9, 0, 0.48, 0, OBJETOS.caseta.color, 0.06), bloque(1.76, 1.35, 1.76, 0, 1.6, 0, VIDRIO, 0.03), bloque(2.1, 0.2, 2.1, 0, 2.5, 0, 0xf2f4f8, 0.06),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bloque(0.14, 1.6, 0.14, x * 0.88, 1.6, z * 0.88, 0xf2f4f8, 0.03))),
  ], [bloque(1.7, 0.3, 0.06, 0, 2.62, -1.02, 0xff3d8f, 0.02), bloque(1.7, 0.3, 0.06, 0, 2.62, 1.02, 0xff3d8f, 0.02)]],
  parada: () => [[
    bloque(1.8, 0.14, 5, 0, 2.6, 0, 0xe8edf4, 0.05), bloque(0.06, 2, 4.6, 0.75, 1.4, 0, VIDRIO, 0.02), ...[-2.3, 2.3].map((z) => bloque(0.12, 2.6, 0.12, 0.75, 1.3, z, METAL, 0.03)),
    bloque(1.4, 2, 0.1, 0.05, 1.3, 2.35, 0x20283a, 0.03), bloque(0.45, 0.08, 2.8, 0.4, 0.55, -0.5, 0xff7a1a, 0.03),
  ], [bloque(1.2, 1.7, 0.03, 0.05, 1.35, 2.28, 0xc77dff, 0.01), bloque(0.06, 0.1, 5, -0.9, 2.6, 0, 0x35e0ff, 0.02)]],
};

interface Lote { objetos: Objeto[]; mallas: THREE.InstancedMesh[] }

/** Dibuja el mobiliario. Lo que se deshace desaparece: sus pedazos los ponen las partículas. */
export class Mobiliario {
  private readonly lotes: Lote[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Vector3(1, 1, 1);
  private static readonly NADA = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(escena: THREE.Scene, objetos: Objeto[]) {
    const mate = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    const brilla = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const clase of CLASES_OBJETO) {
      const suyos = objetos.filter((o) => o.clase === clase);
      if (suyos.length === 0) continue;
      const mallas = modelos[clase]().map((g, i) => {
        if (g.length === 0) return null;
        const malla = new THREE.InstancedMesh(mergeGeometries(g).translate(0, -OBJETOS[clase].alto / 2, 0), i === 0 ? mate : brilla, suyos.length);
        malla.castShadow = i === 0;
        malla.receiveShadow = i === 0;
        malla.frustumCulled = false;
        malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        escena.add(malla);
        return malla;
      }).filter((x) => x !== null);
      this.lotes.push({ objetos: suyos, mallas });
    }
  }

  actualizar(reloj: number): void {
    for (const { objetos, mallas } of this.lotes) {
      objetos.forEach((o, i) => {
        const deshecho = o.estado === 1 && !OBJETOS[o.clase].entero;
        if (!deshecho) {
          this.p.copy(o.pos);
          this.q.copy(o.rot);
          // Pasito al caminar.
          if (o.clase === 'robot' && o.estado === 0) this.p.y += Math.abs(Math.sin(reloj * 7 + i)) * 0.07;
          this.m.compose(this.p, this.q, this.e);
        }
        for (const malla of mallas) malla.setMatrixAt(i, deshecho ? Mobiliario.NADA : this.m);
      });
      for (const malla of mallas) malla.instanceMatrix.needsUpdate = true;
    }
  }
}
