import * as THREE from 'three';
import type { V3 } from '../sim/vec';

const RAYOS = 18;
const TRAMOS = 9;

interface Rayo { desde: THREE.Vector3; hasta: THREE.Vector3; vida: number; total: number; grueso: number; quiebre: number }

/** Descargas eléctricas entre dos puntos, hechas con tramos que tiemblan. */
export class Rayos {
  private readonly malla: THREE.InstancedMesh;
  private readonly lista: Rayo[] = Array.from({ length: RAYOS }, () => ({ desde: new THREE.Vector3(), hasta: new THREE.Vector3(), vida: 0, total: 1, grueso: 0.2, quiebre: 1 }));
  private i = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly e = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private static readonly ARRIBA = new THREE.Vector3(0, 1, 0);
  private static readonly NADA = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(escena: THREE.Scene) {
    this.malla = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }), RAYOS * TRAMOS);
    this.malla.frustumCulled = false;
    this.malla.renderOrder = 5;
    for (let i = 0; i < RAYOS * TRAMOS; i++) {
      this.malla.setMatrixAt(i, Rayos.NADA);
      this.malla.setColorAt(i, this.c.set(0));
    }
    escena.add(this.malla);
  }

  limpiar(): void {
    for (const r of this.lista) r.vida = 0;
    this.actualizar(0);
  }

  lanzar(desde: V3, hasta: V3, color: number, vida = 0.35, grueso = 0.22, quiebre = 1.5): void {
    const k = this.i;
    this.i = (k + 1) % RAYOS;
    const r = this.lista[k]!;
    r.desde.copy(desde);
    r.hasta.copy(hasta);
    r.vida = r.total = vida;
    r.grueso = grueso;
    r.quiebre = quiebre;
    this.c.set(color);
    for (let t = 0; t < TRAMOS; t++) this.malla.setColorAt(k * TRAMOS + t, this.c);
    this.malla.instanceColor!.needsUpdate = true;
  }

  actualizar(dt: number): void {
    this.lista.forEach((r, k) => {
      r.vida -= dt;
      const ancho = r.grueso * Math.max(0, r.vida / r.total);
      this.a.copy(r.desde);
      for (let t = 0; t < TRAMOS; t++) {
        const i = k * TRAMOS + t;
        if (ancho <= 0) {
          this.malla.setMatrixAt(i, Rayos.NADA);
          continue;
        }
        const f = (t + 1) / TRAMOS;
        const suelto = t === TRAMOS - 1 ? 0 : r.quiebre;
        this.b.lerpVectors(r.desde, r.hasta, f);
        this.b.x += (Math.random() - 0.5) * 2 * suelto;
        this.b.y += (Math.random() - 0.3) * 1.6 * suelto + Math.sin(f * Math.PI) * suelto;
        this.b.z += (Math.random() - 0.5) * 2 * suelto;
        this.d.subVectors(this.b, this.a);
        const l = this.d.length() || 0.01;
        this.q.setFromUnitVectors(Rayos.ARRIBA, this.d.divideScalar(l));
        this.malla.setMatrixAt(i, this.m.compose(this.e.lerpVectors(this.a, this.b, 0.5), this.q, this.d.set(ancho, l * 1.04, ancho)));
        this.a.copy(this.b);
      }
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
}
