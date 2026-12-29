import * as THREE from 'three';
import type { V3 } from '../sim/vec';

const BOLAS = 460;
const HUMOS = 200;
const ONDAS = 8;
const LUCES = 3;

interface Bola { vida: number; total: number; p: THREE.Vector3; v: THREE.Vector3; radio: number; giro: number }

const azar = (a: number) => (Math.random() - 0.5) * 2 * a;
const nuevas = (n: number): Bola[] =>
  Array.from({ length: n }, () => ({ vida: 0, total: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), radio: 1, giro: 0 }));

/** Explosiones: bola de fuego, humo, onda en el piso y destello. Todo se reutiliza. */
export class Fuego {
  private readonly fuego: THREE.InstancedMesh;
  private readonly humo: THREE.InstancedMesh;
  private readonly bolas = nuevas(BOLAS);
  private readonly humos = nuevas(HUMOS);
  private readonly ondas: { malla: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; vida: number; total: number; radio: number }[] = [];
  private readonly luces: { luz: THREE.PointLight; vida: number }[] = [];
  private ib = 0;
  /** Desde dónde se mira: lo que está muy cerca se encoge para no tapar la pantalla. */
  private readonly ojo = new THREE.Vector3(0, 1000, 0);
  private ih = 0;
  private io = 0;
  private il = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Vector3();
  private readonly eje = new THREE.Vector3(0.4, 0.8, 0.2).normalize();
  private readonly c = new THREE.Color();
  private readonly blanco = new THREE.Color(1, 0.72, 0.32);
  private readonly naranja = new THREE.Color(1, 0.36, 0.05);
  private readonly rojo = new THREE.Color(0.28, 0.02, 0);
  private static readonly NADA = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(escena: THREE.Scene) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    this.fuego = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), BOLAS);
    this.humo = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x34353f, transparent: true, opacity: 0.42, depthWrite: false }), HUMOS);
    this.fuego.renderOrder = 3;
    this.humo.renderOrder = 2;
    for (const o of [this.fuego, this.humo]) {
      o.frustumCulled = false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      escena.add(o);
    }
    for (let i = 0; i < BOLAS; i++) this.fuego.setColorAt(i, this.c.set(0));
    const aro = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
    for (let i = 0; i < ONDAS; i++) {
      const malla = new THREE.Mesh(aro, new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      malla.visible = false;
      escena.add(malla);
      this.ondas.push({ malla, vida: 0, total: 1, radio: 1 });
    }
    for (let i = 0; i < LUCES; i++) {
      const luz = new THREE.PointLight(0xff8a3c, 0, 60, 1.4);
      escena.add(luz);
      this.luces.push({ luz, vida: 0 });
    }
    this.limpiar();
  }

  limpiar(): void {
    this.bolas.forEach((b, i) => { b.vida = 0; this.fuego.setMatrixAt(i, Fuego.NADA); });
    this.humos.forEach((b, i) => { b.vida = 0; this.humo.setMatrixAt(i, Fuego.NADA); });
    this.fuego.instanceMatrix.needsUpdate = this.humo.instanceMatrix.needsUpdate = true;
    for (const o of this.ondas) { o.vida = 0; o.malla.visible = false; }
    for (const l of this.luces) { l.vida = 0; l.luz.intensity = 0; }
  }

  private bola(p: V3, disperso: number, rapidez: number, sube: number, radio: number, vida: number): Bola {
    const b = this.bolas[this.ib]!;
    this.ib = (this.ib + 1) % BOLAS;
    b.vida = b.total = vida * (0.7 + Math.random() * 0.6);
    b.p.set(p.x + azar(disperso), p.y + azar(disperso * 0.5), p.z + azar(disperso));
    b.v.set(azar(rapidez), Math.random() * sube, azar(rapidez));
    b.radio = radio * (0.6 + Math.random() * 0.7);
    b.giro = azar(4);
    return b;
  }

  private nube(p: V3, disperso: number, rapidez: number, radio: number, vida: number): void {
    const b = this.humos[this.ih]!;
    this.ih = (this.ih + 1) % HUMOS;
    b.vida = b.total = vida * (0.7 + Math.random() * 0.6);
    b.p.set(p.x + azar(disperso), p.y + Math.random() * disperso, p.z + azar(disperso));
    b.v.set(azar(rapidez), 1.5 + Math.random() * 3.5, azar(rapidez));
    b.radio = radio * (0.6 + Math.random() * 0.7);
    b.giro = azar(1);
  }

  /** Onda de color sobre el piso, sin fuego. */
  anillo(p: V3, color: number, radio: number, vida = 0.45): void {
    const o = this.ondas[this.io]!;
    this.io = (this.io + 1) % ONDAS;
    o.vida = o.total = vida;
    o.radio = radio;
    o.malla.material.color.set(color);
    o.malla.position.set(p.x, 0.3, p.z);
    o.malla.visible = true;
  }

  /** alcance separa el tamaño de la onda del tamaño del fuego. */
  explotar(p: V3, tamano: number, onda = 0xffb070, alcance = tamano): void {
    for (let i = 0; i < 24; i++) this.bola(p, 1.6 * tamano, 13 * tamano, 14 * tamano, 1.6 * tamano, 0.62);
    for (let i = 0; i < 4; i++) this.bola(p, 0.9, 3, 4, 2.3 * tamano, 0.2);
    for (let i = 0; i < 9; i++) this.nube(p, 1.8 * tamano, 3.5, 2.2 * tamano, 2.3);
    this.anillo(p, onda, 15 * alcance);
    const l = this.luces[this.il]!;
    this.il = (this.il + 1) % LUCES;
    l.vida = 0.5;
    l.luz.position.set(p.x, p.y + 3, p.z);
  }

  /** Llama pequeña que sigue saliendo de los vehículos quemados y del escape con turbo. */
  llama(p: V3, turbo: boolean, vel?: V3): void {
    if (turbo) {
      const b = this.bola(p, 0.12, 0.6, 0.6, 0.42, 0.16);
      // Sale casi pegada al escape, para que se vea como un chorro y no como bolas sueltas.
      if (vel) b.v.addScaledVector(vel as THREE.Vector3, 0.72);
    }
    else {
      this.bola(p, 0.7, 0.6, 3.2, 0.75, 0.4);
      if (Math.random() < 0.3) this.nube(p, 0.5, 0.6, 0.95, 1.7);
    }
  }

  /** Estela corta de una pieza que vuela ardiendo. */
  estela(p: V3, radio = 0.34): void {
    this.bola(p, 0.1, 0.4, 0.8, radio, 0.35);
  }

  actualizar(dt: number, ojo: THREE.Vector3): void {
    if (dt <= 0) return;
    this.ojo.copy(ojo);
    this.mover(this.bolas, this.fuego, dt, 2.4, (b, i) => {
      const t = 1 - b.vida / b.total;
      if (t < 0.35) this.c.lerpColors(this.blanco, this.naranja, t / 0.35);
      else this.c.lerpColors(this.naranja, this.rojo, (t - 0.35) / 0.65);
      this.fuego.setColorAt(i, this.c);
      return Math.min(1, 0.35 + t * 2.6) * (1 - t * t * t);
    });
    if (this.fuego.instanceColor) this.fuego.instanceColor.needsUpdate = true;
    this.mover(this.humos, this.humo, dt, 0.9, (b) => {
      const t = 1 - b.vida / b.total;
      return Math.min(1, t * 3.5) * (1 + t * 0.6) * Math.min(1, (1 - t) * 2.2);
    });
    for (const o of this.ondas) {
      if (o.vida <= 0) continue;
      o.vida -= dt;
      const t = 1 - Math.max(0, o.vida) / o.total;
      o.malla.visible = o.vida > 0;
      o.malla.scale.setScalar(1 + o.radio * (1 - (1 - t) ** 2));
      o.malla.material.opacity = 0.75 * (1 - t);
    }
    for (const l of this.luces) {
      l.vida = Math.max(0, l.vida - dt);
      l.luz.intensity = 900 * (l.vida / 0.5) ** 2;
    }
  }

  private mover(lista: Bola[], malla: THREE.InstancedMesh, dt: number, freno: number, escala: (b: Bola, i: number) => number): void {
    const f = Math.exp(-freno * dt);
    lista.forEach((b, i) => {
      if (b.vida <= 0) return;
      b.vida -= dt;
      if (b.vida <= 0) { malla.setMatrixAt(i, Fuego.NADA); return; }
      b.v.multiplyScalar(f);
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.3) b.p.y = 0.3;
      this.q.setFromAxisAngle(this.eje, b.giro * b.vida);
      malla.setMatrixAt(i, this.m.compose(b.p, this.q, this.e.setScalar(b.radio * escala(b, i) * Math.min(1, Math.max(0, (b.p.distanceTo(this.ojo) - 2.5) / 11)))));
    });
    malla.instanceMatrix.needsUpdate = true;
  }
}
