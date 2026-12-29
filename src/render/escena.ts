import * as THREE from 'three';
import type { IdAuto } from '../config/autos';
import { COLOR_BONUS, TIPOS, VEHICULOS } from '../config/vehiculos';
import type { Movil, Simulacion } from '../sim/simulacion';
import { crearCiudad } from './ciudad';
import { Fuego } from './fuego';
import { modeloDe } from './garaje';
import { crearPintura, crearReflejo } from './materiales';
import { crearModelo } from './modelos';
import { Mobiliario } from './objetos';
import { Particulas } from './particulas';
import type { Modelo } from './piezas';
import { Rayos } from './rayos';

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
  readonly rayos: Rayos;
  readonly mobiliario: Mobiliario;
  readonly reflejo: THREE.Texture;
  private readonly pintura: THREE.MeshStandardMaterial;
  private readonly brillo = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly especiales: Movil[];
  private readonly marcas: THREE.InstancedMesh;
  private readonly usados = new Set<number>();
  private reloj = 0;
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

    this.reflejo = crearReflejo(this.renderer);
    this.pintura = crearPintura(this.reflejo);
    this.escena.add(crearCiudad(sim.bloques));
    for (const tipo of TIPOS) this.agregarLote(crearModelo(tipo), sim.trafico.filter((v) => v.tipo === tipo));
    this.agregarLote(modeloDe(sim.idAuto), [sim.jugador]);
    this.mobiliario = new Mobiliario(this.escena, sim.objetos.lista);
    // Rombo que flota sobre cada vehículo bonus.
    this.especiales = sim.trafico.filter((v) => VEHICULOS[v.tipo!].bonus);
    this.marcas = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.95), new THREE.MeshBasicMaterial({ fog: false }), Math.max(1, this.especiales.length));
    this.marcas.frustumCulled = false;
    this.especiales.forEach((v, i) => this.marcas.setColorAt(i, this.color.set(COLOR_BONUS[VEHICULOS[v.tipo!].bonus!])));
    this.escena.add(this.marcas);
    this.particulas = new Particulas(this.escena);
    this.fuego = new Fuego(this.escena);
    this.rayos = new Rayos(this.escena);
    this.pads = (this.escena.getObjectByName('pads') as THREE.Mesh).material as THREE.MeshBasicMaterial;
  }

  private agregarLote(modelo: Modelo, moviles: Movil[]): void {
    if (moviles.length === 0) return;
    const carroceria = new THREE.InstancedMesh(modelo.carroceria, this.pintura, moviles.length);
    const luces = new THREE.InstancedMesh(modelo.luces, this.brillo, moviles.length);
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

  cambiarAuto(id: IdAuto): void {
    const lote = this.lotes.at(-1)!;
    const m = modeloDe(id);
    lote.carroceria.geometry = m.carroceria;
    lote.luces.geometry = m.luces;
    this.reparar();
  }

  /** Apaga el rombo de un bonus ya usado. */
  gastar(id: number): void {
    this.usados.add(id);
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
    this.usados.clear();
    this.rayos.limpiar();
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
    this.reloj = reloj;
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
    this.mobiliario.actualizar(this.reloj);
    this.actualizarMarcas();
  }

  private actualizarMarcas(): void {
    this.especiales.forEach((v, i) => {
      if (v.estado === 'fuera' || this.usados.has(v.id)) {
        this.marcas.setMatrixAt(i, Escena.NADA);
        return;
      }
      this.p.copy(v.pos);
      this.p.y += v.medio.y + 2 + Math.sin(this.reloj * 3 + i) * 0.2;
      this.q.setFromAxisAngle(this.p2.set(0, 1, 0), this.reloj * 2.4);
      this.marcas.setMatrixAt(i, this.m.compose(this.p, this.q, this.p2.set(1, 1.5, 1)));
    });
    this.marcas.instanceMatrix.needsUpdate = true;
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
