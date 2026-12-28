import * as THREE from 'three';
import { TIPOS, type TipoVehiculo } from '../config/vehiculos';
import type { Movil, Simulacion } from '../sim/simulacion';
import { crearCiudad } from './ciudad';
import { crearModelo, crearModeloJugador, type Modelo } from './modelos';
import { Particulas } from './particulas';

interface Lote {
  moviles: Movil[];
  carroceria: THREE.InstancedMesh;
  luces: THREE.InstancedMesh;
}

const CIELO = 0x18203a;

/** Dibuja lo que dice la simulación. No decide nada del juego. */
export class Escena {
  readonly renderer: THREE.WebGLRenderer;
  readonly escena = new THREE.Scene();
  readonly particulas: Particulas;
  /** Posición suavizada del jugador, para la cámara. */
  readonly posJugador = new THREE.Vector3();
  readonly rotJugador = new THREE.Quaternion();
  private readonly lotes: Lote[] = [];
  private readonly sol = new THREE.DirectionalLight(0xbfd2ff, 2.1);
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly p2 = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly uno = new THREE.Vector3(1, 1, 1);
  private static readonly NADA = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(lienzo: HTMLCanvasElement, sim: Simulacion) {
    this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.escena.background = new THREE.Color(CIELO);
    this.escena.fog = new THREE.Fog(CIELO, 90, 420);
    this.escena.add(new THREE.HemisphereLight(0x8fa8ff, 0x3a2c3c, 1.5));
    this.sol.position.set(-45, 80, 38);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    const c = this.sol.shadow.camera;
    c.left = c.bottom = -65;
    c.right = c.top = 65;
    c.near = 10;
    c.far = 220;
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 0.05;
    this.escena.add(this.sol, this.sol.target);

    this.escena.add(crearCiudad(sim.bloques));
    for (const tipo of TIPOS) this.agregarLote(crearModelo(tipo), sim.trafico.filter((v) => v.tipo === (tipo as TipoVehiculo)));
    this.agregarLote(crearModeloJugador(), [sim.jugador]);
    this.particulas = new Particulas(this.escena);
  }

  private agregarLote(modelo: Modelo, moviles: Movil[]): void {
    if (moviles.length === 0) return;
    const pintura = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, flatShading: true });
    const carroceria = new THREE.InstancedMesh(modelo.carroceria, pintura, moviles.length);
    const luces = new THREE.InstancedMesh(modelo.luces, new THREE.MeshBasicMaterial({ vertexColors: true }), moviles.length);
    carroceria.castShadow = true;
    carroceria.receiveShadow = true;
    const color = new THREE.Color();
    moviles.forEach((v, i) => carroceria.setColorAt(i, color.set(v.color)));
    for (const o of [carroceria, luces]) {
      o.frustumCulled = false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.escena.add(o);
    }
    this.lotes.push({ moviles, carroceria, luces });
  }

  /** mezcla: qué tan avanzado va el cuadro entre dos pasos de física (0 a 1). */
  actualizar(mezcla: number): void {
    for (const lote of this.lotes) {
      lote.moviles.forEach((v, i) => {
        if (v.estado === 'fuera') {
          lote.carroceria.setMatrixAt(i, Escena.NADA);
          lote.luces.setMatrixAt(i, Escena.NADA);
          return;
        }
        this.p.copy(v.posPrevia).lerp(this.p2.copy(v.pos), mezcla);
        this.q.copy(v.rotPrevia).slerp(this.q2.copy(v.rot), mezcla);
        this.m.compose(this.p, this.q, this.uno);
        lote.carroceria.setMatrixAt(i, this.m);
        lote.luces.setMatrixAt(i, this.m);
        if (v.tipo === null) {
          this.posJugador.copy(this.p);
          this.rotJugador.copy(this.q);
        }
      });
      lote.carroceria.instanceMatrix.needsUpdate = true;
      lote.luces.instanceMatrix.needsUpdate = true;
    }
  }

  /** La zona con sombras acompaña la acción, a saltos para que no parpadee. */
  enfocarSombras(x: number, z: number): void {
    const sx = Math.round(x / 8) * 8;
    const sz = Math.round(z / 8) * 8;
    this.sol.target.position.set(sx, 0, sz);
    this.sol.position.set(sx - 45, 80, sz + 38);
  }

  medir(ancho: number, alto: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(ancho, alto, false);
  }
}
