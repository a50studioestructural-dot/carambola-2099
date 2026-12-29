import * as THREE from 'three';
import type { V3 } from '../sim/vec';

const CHISPAS = 500;

interface Particula {
  vida: number; total: number;
  p: THREE.Vector3; v: THREE.Vector3;
  eje: THREE.Vector3; giro: number; angulo: number;
  e: THREE.Vector3;
}

const nueva = (): Particula => ({
  vida: 0, total: 1,
  p: new THREE.Vector3(), v: new THREE.Vector3(), eje: new THREE.Vector3(1, 0, 0), giro: 0, angulo: 0, e: new THREE.Vector3(),
});

const r = (a: number) => (Math.random() - 0.5) * 2 * a;
const NADA = new THREE.Matrix4().makeScale(0, 0, 0);

/** Un tipo de pieza (lámina, llanta o vidrio). Siempre reutiliza las mismas; las más viejas ceden su lugar. */
class Monton {
  readonly malla: THREE.InstancedMesh;
  readonly lista: Particula[];
  private i = 0;
  private readonly rebote: number;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(escena: THREE.Scene, cuantas: number, forma: THREE.BufferGeometry, material: THREE.Material, rebote: number, sombra: boolean) {
    this.lista = Array.from({ length: cuantas }, nueva);
    this.rebote = rebote;
    this.malla = new THREE.InstancedMesh(forma, material, cuantas);
    this.malla.castShadow = sombra;
    this.malla.frustumCulled = false;
    this.malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cuantas; i++) this.malla.setColorAt(i, this.color.set(0xffffff));
    escena.add(this.malla);
    this.limpiar();
  }

  limpiar(): void {
    this.lista.forEach((x, i) => { x.vida = 0; this.malla.setMatrixAt(i, NADA); });
    this.malla.instanceMatrix.needsUpdate = true;
  }

  lanzar(pos: V3, vel: V3, abre: number, sube: number, vida: number, color: number): Particula {
    const k = this.i;
    this.i = (this.i + 1) % this.lista.length;
    const x = this.lista[k]!;
    x.total = x.vida = vida * (0.7 + Math.random() * 0.6);
    x.p.set(pos.x + r(1), Math.max(0.3, pos.y + r(0.5)), pos.z + r(1));
    x.v.set(vel.x * 0.7 + r(abre), Math.max(0, vel.y) * 0.6 + 2 + Math.random() * sube, vel.z * 0.7 + r(abre));
    x.eje.set(r(1), r(1), r(1)).normalize();
    x.giro = r(16);
    this.malla.setColorAt(k, this.color.set(color));
    this.malla.instanceColor!.needsUpdate = true;
    return x;
  }

  actualizar(dt: number, gravedad: number): void {
    let cambio = false;
    this.lista.forEach((x, i) => {
      if (x.vida <= 0) return;
      cambio = true;
      x.vida -= dt;
      if (x.vida <= 0) { this.malla.setMatrixAt(i, NADA); return; }
      x.v.y -= gravedad * dt;
      x.p.addScaledVector(x.v, dt);
      const piso = Math.min(x.e.x, x.e.y, x.e.z) * 0.5 + 0.03;
      if (x.p.y < piso) {
        x.p.y = piso;
        x.v.y = Math.abs(x.v.y) > 1.5 ? -x.v.y * this.rebote : 0;
        x.v.x *= 0.72; x.v.z *= 0.72; x.giro *= 0.6;
      }
      x.angulo += x.giro * dt;
      this.q.setFromAxisAngle(x.eje, x.angulo);
      this.malla.setMatrixAt(i, this.m.compose(x.p, this.q, this.e.copy(x.e).multiplyScalar(Math.min(1, x.vida))));
    });
    if (cambio) this.malla.instanceMatrix.needsUpdate = true;
  }
}

/** Piezas sueltas y chispas. Solo son visuales: no empujan a nadie. */
export class Particulas {
  private readonly laminas: Monton;
  private readonly llantas: Monton;
  private readonly vidrios: Monton;
  private readonly chispas: THREE.InstancedMesh;
  private readonly lc = Array.from({ length: CHISPAS }, nueva);
  private ic = 0;
  /** Láminas que salieron ardiendo y dejan estela. */
  private ardiendo: Particula[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly dir = new THREE.Vector3();
  private static readonly FRENTE = new THREE.Vector3(0, 0, 1);

  constructor(escena: THREE.Scene) {
    const cubo = new THREE.BoxGeometry(1, 1, 1);
    this.laminas = new Monton(escena, 1100, cubo, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 }), 0.35, true);
    this.llantas = new Monton(escena, 120, new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 0.62, true);
    this.vidrios = new Monton(escena, 700, cubo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 }), 0.25, false);
    this.chispas = new THREE.InstancedMesh(
      cubo,
      new THREE.MeshBasicMaterial({ color: 0xffc46b, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
      CHISPAS,
    );
    this.chispas.frustumCulled = false;
    this.chispas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    escena.add(this.chispas);
    this.limpiar();
  }

  limpiar(): void {
    for (const x of [this.laminas, this.llantas, this.vidrios]) x.limpiar();
    this.ardiendo = [];
    this.lc.forEach((x, i) => { x.vida = 0; this.chispas.setMatrixAt(i, NADA); });
    this.chispas.instanceMatrix.needsUpdate = true;
  }

  private lamina(pos: V3, vel: V3, abre: number, sube: number, color: number, grande: boolean): Particula {
    const c = Math.random() < 0.6 ? color : Math.random() < 0.5 ? 0x1b2028 : 0x7b8690;
    const x = this.laminas.lanzar(pos, vel, abre, sube, 7, c);
    // Las grandes son puertas y cofres; las chicas, molduras y pedazos.
    if (grande) x.e.set(0.9 + Math.random() * 0.5, 0.07, 0.8 + Math.random() * 0.6);
    else x.e.set(0.1 + Math.random() * 0.6, 0.05 + Math.random() * 0.08, 0.1 + Math.random() * 0.5);
    return x;
  }

  private llanta(pos: V3, vel: V3, abre: number, sube: number, peso: number): void {
    const d = 0.7 + 0.35 * peso;
    this.llantas.lanzar(pos, vel, abre, sube, 9, 0x24272c).e.set(0.28, d, d);
  }

  private vidrio(pos: V3, vel: V3, cantidad: number, abre: number): void {
    for (let i = 0; i < cantidad; i++) {
      const s = 0.05 + Math.random() * 0.12;
      this.vidrios.lanzar(pos, vel, abre, 9, 3.5, Math.random() < 0.5 ? 0x9fd8e8 : 0x5f93ad).e.set(s, 0.02, s * (0.6 + Math.random()));
    }
  }

  golpe(pos: V3, vel: V3, fuerza: number, peso: number, color: number): void {
    const n = Math.round(3 + fuerza * 15);
    for (let i = 0; i < n; i++) this.lamina(pos, vel, 9, 9 * (0.4 + fuerza), color, fuerza > 0.45 && i < 2);
    if (fuerza > 0.55) this.llanta(pos, vel, 8, 9, peso);
    this.vidrio(pos, vel, Math.round(fuerza * 16), 8);
    this.chispear(pos, vel, Math.round(6 + fuerza * 34));
  }

  /** El vehículo se desarma: lluvia de láminas, puertas, llantas y vidrio, con algunas piezas en llamas. */
  desarmar(pos: V3, tamano: number, color: number): void {
    const vel = { x: 0, y: 5, z: 0 };
    const abre = 15 + 5 * tamano;
    const n = Math.round(26 + 18 * tamano);
    for (let i = 0; i < n; i++) {
      const x = this.lamina(pos, vel, abre, 13 + 6 * tamano, color, i < 5 * tamano);
      if (i < 3) this.ardiendo.push(x);
    }
    if (this.ardiendo.length > 14) this.ardiendo.splice(0, this.ardiendo.length - 14);
    for (let i = 0; i < 3 + tamano; i++) this.llanta(pos, vel, abre * 0.8, 15, Math.min(1, tamano - 0.8));
    this.vidrio(pos, vel, 20, abre);
    this.chispear(pos, vel, 30);
  }

  /** Un objeto de la calle hecho pedazos. volumen: 0 chico, 1 grande como una parada. */
  astillar(pos: V3, vel: V3, volumen: number, color: number, conVidrio: boolean): void {
    const n = Math.round(4 + 26 * volumen);
    for (let i = 0; i < n; i++) this.lamina(pos, vel, 5 + 5 * volumen, 7, color, i < 7 * volumen);
    if (conVidrio) this.vidrio(pos, vel, Math.round(12 + 50 * volumen), 8);
    this.chispear(pos, vel, Math.round(4 + 10 * volumen));
  }

  /** Lluvia de billetes del blindado. */
  billetes(pos: V3): void {
    for (let i = 0; i < 150; i++) {
      const x = this.laminas.lanzar(pos, { x: 0, y: 10, z: 0 }, 11, 15, 6, Math.random() < 0.7 ? 0x4fd675 : 0xffd166);
      x.e.set(0.55, 0.02, 0.28);
    }
  }

  /** Recorre las piezas en llamas que siguen en el aire. */
  cadaArdiente(hacer: (p: V3) => void): void {
    this.ardiendo = this.ardiendo.filter((x) => x.vida > 0 && x.p.y > 0.3);
    for (const x of this.ardiendo) hacer(x.p);
  }

  chispear(pos: V3, vel: V3, cantidad: number): void {
    for (let i = 0; i < cantidad; i++) {
      const x = this.lc[this.ic]!;
      this.ic = (this.ic + 1) % CHISPAS;
      x.total = x.vida = 0.25 + Math.random() * 0.6;
      x.p.set(pos.x + r(0.8), pos.y + r(0.4), pos.z + r(0.8));
      x.v.set(vel.x * 0.5 + r(16), 2 + Math.random() * 12, vel.z * 0.5 + r(16));
    }
  }

  actualizar(dt: number, gravedad: number): void {
    if (dt <= 0) return;
    for (const x of [this.laminas, this.llantas, this.vidrios]) x.actualizar(dt, gravedad);
    let cambio = false;
    this.lc.forEach((x, i) => {
      if (x.vida <= 0) return;
      cambio = true;
      x.vida -= dt;
      if (x.vida <= 0) { this.chispas.setMatrixAt(i, NADA); return; }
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
