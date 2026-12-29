import * as THREE from 'three';
import { TIPOS, type TipoVehiculo } from '../config/vehiculos';
import type { Movil, Simulacion } from '../sim/simulacion';
import { crearCiudad } from './ciudad';
import { crearModelo, crearModeloJugador, type Modelo } from './modelos';
import { Fuego } from './fuego';
import { Particulas } from './particulas';

interface Lote {
  moviles: Movil[];
  carroceria: THREE.InstancedMesh;
  luces: THREE.InstancedMesh;
  /** Escala de cada vehículo: por debajo de 1 está abollado. */
  forma: THREE.Vector3[];
}

const CIELO = 0x18203a;

/** Dibuja lo que dice la simulación. No decide nada del juego. */
export class Escena {
  readonly renderer: THREE.WebGLRenderer;
  readonly escena = new THREE.Scene();
  readonly particulas: Particulas;
  readonly fuego: Fuego;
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
  private readonly color = new THREE.Color();
  private readonly pads: THREE.MeshBasicMaterial;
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
    this.fuego = new Fuego(this.escena);
    this.pads = (this.escena.getObjectByName('pads') as THREE.Mesh).material as THREE.MeshBasicMaterial;
  }

  private agregarLote(modelo: Modelo, moviles: Movil[]): void {
    if (moviles.length === 0) return;
    const pintura = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, flatShading: true });
    const carroceria = new THREE.InstancedMesh(modelo.carroceria, pintura, moviles.length);
    const luces = new THREE.InstancedMesh(modelo.luces, new THREE.MeshBasicMaterial({ vertexColors: true }), moviles.length);
    carroceria.castShadow = true;
    carroceria.receiveShadow = true;
    const color = new THREE.Color();
    moviles.forEach((v, i) => {
      carroceria.setColorAt(i, color.set(v.color));
      luces.setColorAt(i, color.set(0xffffff));
    });
    for (const o of [carroceria, luces]) {
      o.frustumCulled = false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.escena.add(o);
    }
    this.lotes.push({ moviles, carroceria, luces, forma: moviles.map(() => new THREE.Vector3(1, 1, 1)) });
  }

  private buscar(id: number, hacer: (lote: Lote, i: number) => void): void {
    for (const lote of this.lotes) {
      const i = lote.moviles.findIndex((v) => v.id === id);
      if (i >= 0) hacer(lote, i);
    }
  }

  /** Hunde la carrocería en la dirección del golpe. */
  abollar(id: number, cambio: number): void {
    this.buscar(id, (lote, i) => {
      const f = lote.forma[i]!;
      const k = Math.min(0.16, cambio * 0.006);
      f.z = Math.max(0.78, f.z - k * (0.4 + Math.random() * 0.6));
      f.y = Math.max(0.72, f.y - k * Math.random());
      f.x = Math.min(1.12, Math.max(0.85, f.x + k * (Math.random() - 0.4)));
    });
  }

  /** Deja el vehículo negro y sin luces después de explotar. */
  quemar(id: number): void {
    this.buscar(id, (lote, i) => {
      lote.carroceria.setColorAt(i, this.color.set(0x17181c));
      lote.luces.setColorAt(i, this.color.set(0x120806));
      lote.carroceria.instanceColor!.needsUpdate = true;
      lote.luces.instanceColor!.needsUpdate = true;
    });
  }

  /** Deja todo como nuevo para el siguiente intento. */
  reparar(): void {
    this.particulas.limpiar();
    this.fuego.limpiar();
    for (const lote of this.lotes) {
      lote.moviles.forEach((v, i) => {
        lote.forma[i]!.set(1, 1, 1);
        lote.carroceria.setColorAt(i, this.color.set(v.color));
        lote.luces.setColorAt(i, this.color.set(0xffffff));
      });
      lote.carroceria.instanceColor!.needsUpdate = true;
      lote.luces.instanceColor!.needsUpdate = true;
    }
  }

  animar(reloj: number): void {
    this.pads.color.setHSL(0.11, 1, 0.45 + 0.2 * Math.sin(reloj * 9));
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
        this.m.compose(this.p, this.q, lote.forma[i]!);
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
