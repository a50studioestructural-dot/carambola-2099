import RAPIER from '@dimforge/rapier3d-compat';
import { ESCENARIO } from '../config/cruce';
import { OBJETOS, type ClaseObjeto } from '../config/objetos';
import { crearAzar } from './azar';
import { copiar, copiarQ, giroY, v3, type Q4, type V3 } from './vec';

// Chocan con el piso y los edificios, pero no con los vehículos: solo estorbarían a la carambola.
const GRUPO_OBJETO = (0x0004 << 16) | 0xfff8;

export interface Objeto {
  clase: ClaseObjeto;
  /** Lugar sobre el piso y giro. */
  base: V3;
  rumbo: number;
  /** Solo los robots: recorrido de ida y vuelta (m), eje y desfase. */
  paseo: { eje: 'x' | 'z'; largo: number; desfase: number } | null;
  /** 0 entero, 1 roto, 2 encendido (barril a punto de explotar). */
  estado: 0 | 1 | 2;
  mecha: number;
  cuerpo: RAPIER.RigidBody | null;
  pos: V3; rot: Q4;
  eslabon: number;
}

/** Dónde va cada cosa: banquetas, esquinas y camellón. Siempre igual. */
export function colocarObjetos(): Pick<Objeto, 'clase' | 'base' | 'rumbo' | 'paseo'>[] {
  const lista: Pick<Objeto, 'clase' | 'base' | 'rumbo' | 'paseo'>[] = [];
  const azar = crearAzar(314);
  const poner = (clase: ClaseObjeto, x: number, z: number, rumbo = 0, paseo: Objeto['paseo'] = null) => lista.push({ clase, base: v3(x, 0, z), rumbo, paseo });
  const bx = ESCENARIO.mediaCalle.x + 1.1;
  const bz = ESCENARIO.mediaCalle.z + 1.1;
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      for (let d = 22; d < 100; d += 19) {
        poner('poste', s * bx, t * d, s > 0 ? Math.PI : 0);
        poner('poste', s * (d + 5), t * bz, t > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
      // Esquinas: barriles explosivos junto al paso peatonal.
      for (const [dx, dz] of [[1.2, 0.8], [2, 0.5], [1.7, 1.4]] as const) poner('explosivo', s * (ESCENARIO.mediaCalle.x + dx + 0.6), t * (ESCENARIO.mediaCalle.z + dz + 0.6));
      poner('bote', s * (bx + 2.6), t * (bz + 6.5));
      poner('bote', s * (bx + 11), t * (bz + 2.6));
      poner('banca', s * (bx + 3.4), t * 34);
      poner('banca', s * 46, t * (bz + 3.2), Math.PI / 2);
    }
    poner('caseta', s * 19, s * 25);
    poner('parada', s * 18.6, -s * 42, s > 0 ? Math.PI : 0);
    poner('parada', s * 38, s * 14.8, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    poner('caseta', -s * 27, s * 15);
    // Camellón de llegada: un pasillo de barriles que se puede arrollar.
    for (let z = 18; z < 52; z += 5) poner('barril', s * 3.1, z);
  }
  // Camellón del fondo: barriles explosivos y postes.
  for (const z of [-19, -31, -47, -66]) {
    poner('explosivo', -0.5, z);
    poner('explosivo', 0.5, z - 0.4);
    poner('barril', 0, z - 5);
    poner('poste', 0, z - 8);
  }
  for (let i = 0; i < 34; i++) {
    const s = azar() < 0.5 ? -1 : 1;
    const t = azar() < 0.5 ? -1 : 1;
    const largo = 6 + azar() * 12;
    const d = 20 + azar() * 38;
    const paseo = { largo, desfase: azar() * 40 };
    if (i % 2) poner('robot', s * (bx + 1.4 + azar() * 1.7), t * d, 0, { eje: 'z', ...paseo });
    else poner('robot', s * (d + 4), t * (bz + 1.3 + azar() * 1.7), 0, { eje: 'x', ...paseo });
  }
  return lista;
}

const PASO = 1.35;

/** Guarda los objetos y sus cuerpos. Las reglas (puntos, explosiones) las aplica la simulación. */
export class Objetos {
  readonly lista: Objeto[];
  private readonly mundo: RAPIER.World;

  constructor(mundo: RAPIER.World) {
    this.mundo = mundo;
    this.lista = colocarObjetos().map((o) => {
      const d = OBJETOS[o.clase];
      let cuerpo: RAPIER.RigidBody | null = null;
      if (d.entero) {
        cuerpo = this.mundo.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(0.5).setLinearDamping(0.15));
        this.mundo.createCollider(
          RAPIER.ColliderDesc.cuboid(d.ancho / 2, d.alto / 2, d.largo / 2).setMass(40).setFriction(0.7).setRestitution(0.35).setCollisionGroups(GRUPO_OBJETO), cuerpo,
        );
        cuerpo.setEnabled(false);
      }
      return { ...o, estado: 0 as const, mecha: 0, cuerpo, pos: v3(), rot: giroY(0), eslabon: 0 };
    });
    this.reiniciar();
  }

  reiniciar(): void {
    for (const o of this.lista) {
      o.estado = 0;
      o.mecha = 0;
      o.eslabon = 0;
      o.cuerpo?.setEnabled(false);
      copiar(o.pos, { x: o.base.x, y: OBJETOS[o.clase].alto / 2, z: o.base.z });
      copiarQ(o.rot, giroY(o.rumbo));
    }
  }

  /** Los robots pasean de ida y vuelta por la banqueta; los rotos siguen a su cuerpo físico. */
  mover(reloj: number): void {
    for (const o of this.lista) {
      if (o.estado === 1) {
        if (!o.cuerpo || o.cuerpo.isSleeping()) continue;
        copiar(o.pos, o.cuerpo.translation());
        copiarQ(o.rot, o.cuerpo.rotation());
      } else if (o.paseo) {
        const { eje, largo, desfase } = o.paseo;
        const s = (reloj * PASO + desfase) % (largo * 2);
        const ida = s < largo;
        o.pos[eje] = o.base[eje] + (ida ? s : largo * 2 - s) - largo / 2;
        copiarQ(o.rot, giroY(eje === 'z' ? (ida ? Math.PI : 0) : ida ? -Math.PI / 2 : Math.PI / 2));
      }
    }
  }

  /** ¿La caja de un vehículo alcanza a este objeto? */
  static toca(o: Objeto, pos: V3, rot: Q4, medio: V3): boolean {
    const d = OBJETOS[o.clase];
    const r = Math.max(d.ancho, d.largo) / 2;
    const dx = o.pos.x - pos.x;
    const dz = o.pos.z - pos.z;
    const alcance = medio.z + r + 0.6;
    if (dx * dx + dz * dz > alcance * alcance) return false;
    const dy = Math.min(d.alto, Math.max(0.2, pos.y)) - pos.y;
    // Lleva la diferencia al sistema del vehículo (giro inverso).
    const { x: qx, y: qy, z: qz, w } = rot;
    const tx = 2 * (-qy * dz + qz * dy);
    const ty = 2 * (-qz * dx + qx * dz);
    const tz = 2 * (-qx * dy + qy * dx);
    const lx = dx + w * tx + (-qy * tz + qz * ty);
    const ly = dy + w * ty + (-qz * tx + qx * tz);
    const lz = dz + w * tz + (-qx * ty + qy * tx);
    const margen = Math.min(d.ancho, d.largo) / 2;
    return Math.abs(lx) < medio.x + margen && Math.abs(ly) < medio.y + 0.25 && Math.abs(lz) < medio.z + margen;
  }

  /** Suelta el objeto con la velocidad de quien lo golpeó. */
  lanzar(o: Objeto, vel: V3, azar: () => number): void {
    const c = o.cuerpo;
    if (!c) return;
    const al = () => (azar() - 0.5) * 2;
    c.setEnabled(true);
    c.setTranslation({ x: o.pos.x, y: o.pos.y + 0.1, z: o.pos.z }, true);
    c.setRotation(o.rot, true);
    const rapidez = Math.hypot(vel.x, vel.z);
    c.setLinvel({ x: vel.x * 0.9 + al() * 3, y: Math.min(15, 3 + rapidez * 0.22 + Math.max(0, vel.y) * 0.4), z: vel.z * 0.9 + al() * 3 }, true);
    // Cae girando en el sentido del golpe; los postes, por largos, giran menos.
    const g = o.clase === 'poste' ? 0.13 : 0.5;
    c.setAngvel({ x: vel.z * g + al() * 2, y: al() * 3, z: -vel.x * g + al() * 2 }, true);
  }
}
