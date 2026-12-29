import * as THREE from 'three';
import { AUTOS, type IdAuto } from '../config/autos';
import { crearAuto } from './autos';
import { crearPintura } from './materiales';
import type { Modelo } from './piezas';

const guardados = new Map<IdAuto, Modelo>();
/** Los modelos se construyen una vez y se reutilizan en el juego y en el garaje. */
export function modeloDe(id: IdAuto): Modelo {
  let m = guardados.get(id);
  if (!m) guardados.set(id, (m = crearAuto(id)));
  return m;
}

/** Plataforma giratoria donde se ve el auto elegido. */
export class Garaje {
  readonly escena = new THREE.Scene();
  readonly camara = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  private readonly auto = new THREE.Group();
  private readonly cuerpo: THREE.InstancedMesh;
  private readonly luces: THREE.Mesh;
  private giro = -0.6;
  private distancia = 11;
  private meta = 11;

  constructor(reflejo: THREE.Texture) {
    const s = this.escena;
    s.background = new THREE.Color(0x10141f);
    s.fog = new THREE.Fog(0x10141f, 14, 34);
    s.add(new THREE.HemisphereLight(0xa9bcff, 0x2a2230, 1.4));
    const foco = new THREE.SpotLight(0xffffff, 420, 30, 0.6, 0.7);
    foco.position.set(3, 10, 5);
    foco.castShadow = true;
    foco.shadow.mapSize.set(1024, 1024);
    foco.shadow.bias = -0.0005;
    const contra = new THREE.PointLight(0xff3d8f, 60, 25);
    contra.position.set(-6, 2.5, -4);
    const fria = new THREE.PointLight(0x35e0ff, 60, 25);
    fria.position.set(6, 2, -5);
    s.add(foco, foco.target, contra, fria);

    const piso = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2131, roughness: 0.55, metalness: 0.2 }));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.25, 0.22, 64).translate(0, 0.11, 0), new THREE.MeshStandardMaterial({ color: 0x2a3247, roughness: 0.35, metalness: 0.4, envMap: reflejo, envMapIntensity: 0.4 }));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(4.18, 0.035, 8, 80).rotateX(Math.PI / 2).translate(0, 0.21, 0), new THREE.MeshBasicMaterial({ color: 0x35e0ff }));
    piso.receiveShadow = base.receiveShadow = true;
    s.add(piso, base, aro);

    const m = modeloDe('relampago');
    this.cuerpo = new THREE.InstancedMesh(m.carroceria, crearPintura(reflejo), 1);
    this.cuerpo.setMatrixAt(0, new THREE.Matrix4());
    this.cuerpo.frustumCulled = false;
    this.cuerpo.castShadow = true;
    this.luces = new THREE.Mesh(m.luces, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.auto.add(this.cuerpo, this.luces);
    s.add(this.auto);
    this.mostrar('relampago');
  }

  mostrar(id: IdAuto): void {
    const m = modeloDe(id);
    const { color, alto, largo } = AUTOS[id];
    this.cuerpo.geometry = m.carroceria;
    this.luces.geometry = m.luces;
    this.cuerpo.setColorAt(0, new THREE.Color(color));
    this.cuerpo.instanceColor!.needsUpdate = true;
    this.auto.position.y = 0.22 + alto / 2;
    this.meta = 6.4 + largo * 0.75 + alto * 0.7;
  }

  actualizar(dt: number, aspecto: number): void {
    this.giro += dt * 0.42;
    this.auto.rotation.y = this.giro;
    this.distancia += (this.meta - this.distancia) * (1 - Math.exp(-6 * dt));
    const d = this.distancia;
    this.camara.aspect = aspecto;
    // El menú ocupa la izquierda: la vista se corre para que el auto quede a la derecha.
    const corre = Math.min(2.4, Math.max(0, (aspecto - 1) * 2.8)) * (d / 11);
    this.camara.position.set(-corre, 2.5 + d * 0.06, d);
    this.camara.lookAt(-corre, 0.85, 0);
    this.camara.updateProjectionMatrix();
  }
}
