import * as THREE from 'three';
import type { V3 } from '../sim/vec';

const PIEZAS = 260;
const CHISPAS = 420;

interface Particula {
  viva: boolean;
  vida: number; total: number;
  p: THREE.Vector3; v: THREE.Vector3;
  eje: THREE.Vector3; giro: number; angulo: number;
  e: THREE.Vector3;
}

const nueva = (): Particula => ({
  viva: false, vida: 0, total: 1,
  p: new THREE.Vector3(), v: new THREE.Vector3(), eje: new THREE.Vector3(1, 0, 0), giro: 0, angulo: 0, e: new THREE.Vector3(),
});

const r = (a: number) => (Math.random() - 0.5) * 2 * a;

/** Piezas sueltas y chispas. Solo son visuales: no empujan a nadie. Se reutilizan siempre las mismas. */
export class Particulas {
  readonly piezas: THREE.InstancedMesh;
  readonly chispas: THREE.InstancedMesh;
  private readonly lp = Array.from({ length: PIEZAS }, nueva);
  private readonly lc = Array.from({ length: CHISPAS }, nueva);
  private ip = 0;
  private ic = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly dir = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private static readonly FRENTE = new THREE.Vector3(0, 0, 1);
  private static readonly NADA = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(escena: THREE.Scene) {
    this.piezas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 }), PIEZAS);
    this.chispas = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffc46b, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
      CHISPAS,
    );
    this.piezas.castShadow = true;
    for (const o of [this.piezas, this.chispas]) {
      o.frustumCulled = false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      escena.add(o);
    }
    for (let i = 0; i < PIEZAS; i++) this.piezas.setColorAt(i, this.color.set(0xffffff));
    this.limpiar();
  }

  limpiar(): void {
    this.lp.forEach((x, i) => { x.viva = false; this.piezas.setMatrixAt(i, Particulas.NADA); });
    this.lc.forEach((x, i) => { x.viva = false; this.chispas.setMatrixAt(i, Particulas.NADA); });
    this.piezas.instanceMatrix.needsUpdate = true;
    this.chispas.instanceMatrix.needsUpdate = true;
  }

  golpe(pos: V3, vel: V3, fuerza: number, color: number): void {
    const n = Math.round(2 + fuerza * 9);
    for (let i = 0; i < n; i++) {
      const k = this.ip;
      this.ip = (this.ip + 1) % PIEZAS;
      const x = this.lp[k]!;
      x.viva = true;
      x.total = x.vida = 5 + Math.random() * 4;
      x.p.set(pos.x + r(1), pos.y + r(0.5), pos.z + r(1));
      x.v.set(vel.x * 0.7 + r(7), Math.max(0, vel.y) * 0.6 + 2 + Math.random() * 7 * (0.4 + fuerza), vel.z * 0.7 + r(7));
      x.eje.set(r(1), r(1), r(1)).normalize();
      x.giro = r(16);
      x.e.set(0.12 + Math.random() * 0.75, 0.05 + Math.random() * 0.08, 0.12 + Math.random() * 0.6);
      this.piezas.setColorAt(k, this.color.set(Math.random() < 0.55 ? color : Math.random() < 0.5 ? 0x1b2028 : 0x7b8690));
    }
    if (this.piezas.instanceColor) this.piezas.instanceColor.needsUpdate = true;
    this.chispear(pos, vel, Math.round(6 + fuerza * 34));
  }

  chispear(pos: V3, vel: V3, cantidad: number): void {
    for (let i = 0; i < cantidad; i++) {
      const x = this.lc[this.ic]!;
      this.ic = (this.ic + 1) % CHISPAS;
      x.viva = true;
      x.total = x.vida = 0.25 + Math.random() * 0.6;
      x.p.set(pos.x + r(0.8), pos.y + r(0.4), pos.z + r(0.8));
      x.v.set(vel.x * 0.5 + r(16), 2 + Math.random() * 12, vel.z * 0.5 + r(16));
    }
  }

  actualizar(dt: number, gravedad: number): void {
    if (dt <= 0) return;
    let cambio = false;
    this.lp.forEach((x, i) => {
      if (!x.viva) return;
      cambio = true;
      x.vida -= dt;
      if (x.vida <= 0) { x.viva = false; this.piezas.setMatrixAt(i, Particulas.NADA); return; }
      x.v.y -= gravedad * dt;
      x.p.addScaledVector(x.v, dt);
      if (x.p.y < 0.08) {
        x.p.y = 0.08;
        x.v.y = Math.abs(x.v.y) > 1.5 ? -x.v.y * 0.35 : 0;
        x.v.x *= 0.72; x.v.z *= 0.72; x.giro *= 0.6;
      }
      x.angulo += x.giro * dt;
      this.q.setFromAxisAngle(x.eje, x.angulo);
      const f = Math.min(1, x.vida);
      this.piezas.setMatrixAt(i, this.m.compose(x.p, this.q, this.dir.copy(x.e).multiplyScalar(f)));
    });
    if (cambio) this.piezas.instanceMatrix.needsUpdate = true;

    cambio = false;
    this.lc.forEach((x, i) => {
      if (!x.viva) return;
      cambio = true;
      x.vida -= dt;
      if (x.vida <= 0) { x.viva = false; this.chispas.setMatrixAt(i, Particulas.NADA); return; }
      x.v.y -= gravedad * dt;
      x.p.addScaledVector(x.v, dt);
      if (x.p.y < 0.05) { x.p.y = 0.05; x.v.y *= -0.4; }
      const rapidez = x.v.length();
      this.q.setFromUnitVectors(Particulas.FRENTE, this.dir.copy(x.v).divideScalar(rapidez || 1));
      const f = x.vida / x.total;
      this.chispas.setMatrixAt(i, this.m.compose(x.p, this.q, this.dir.set(0.05 * f, 0.05 * f, 0.15 + rapidez * 0.045)));
    });
    if (cambio) this.chispas.instanceMatrix.needsUpdate = true;
  }
}
