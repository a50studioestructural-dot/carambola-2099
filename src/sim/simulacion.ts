import RAPIER from '@dimforge/rapier3d-compat';
import { ajustes } from '../config/ajustes';
import { AUTOS, type DatosAuto, type IdAuto } from '../config/autos';
import { BONUS } from '../config/bonus';
import { CRUCE, ESCENARIO, alturaRampa, type DatosCruce } from '../config/cruce';
import { DETONACION, NITRO, PUNTUACION } from '../config/puntuacion';
import { BARRIL, OBJETOS, type ClaseObjeto } from '../config/objetos';
import { PARTIDA } from '../config/partida';
import { VEHICULOS, esGrande, type Bonus, type TipoVehiculo } from '../config/vehiculos';
import { Acciones } from './acciones';
import { crearAzar, type Azar } from './azar';
import { crearBloques, type Bloque } from './escenario';
import { Objetos, type Objeto } from './objetos';
import { Marcador } from './puntos';
import { avance, generarTrafico, type PlanVehiculo } from './trafico';
import { copiar, copiarQ, giroY, largo, punto, rotar, v3, type Q4, type V3 } from './vec';

export const DT = 1 / 120;
export const ID_JUGADOR = -1;
/** Explosiones que no vienen de un vehículo. */
export const ID_NADIE = -2;

// Grupos de colisión: los muros de la rampa no tocan a mi auto; a él lo guía una regla aparte.
const GRUPO_MURO_RAMPA = (0x0002 << 16) | 0x0001;
const GRUPO_TRAFICO = (0x0001 << 16) | 0xffff;
const GRUPO_JUGADOR = (0x0001 << 16) | 0xfffd;
/** Atraviesa vehículos: solo toca piso y edificios. */
const GRUPO_ATRAVIESA = (0x0002 << 16) | 0xfffc;

export type Fase = 'vista' | 'aproximacion' | 'choque' | 'final' | 'prueba';

export interface Mandos {
  acelerar: number;
  frenar: number;
  /** -1 izquierda, 1 derecha. */
  girar: number;
  frenoMano: boolean;
  nitro: boolean;
}

/** Un vehículo del mundo; el jugador usa id = -1. */
export interface Movil {
  id: number;
  tipo: TipoVehiculo | null;
  color: number;
  masa: number;
  medio: V3;
  cuerpo: RAPIER.RigidBody;
  /** ruta: sigue su carril. golpeado: física libre. fuera: ya no está en escena. */
  estado: 'ruta' | 'golpeado' | 'fuera';
  plan: PlanVehiculo | null;
  avance: number;
  pos: V3; rot: Q4;
  posPrevia: V3; rotPrevia: Q4;
  velPrevia: V3;
  esperaGolpe: number;
  esperaVuelo: number;
  dano: number;
  /** Segundos para explotar; -1 si no está encendido. */
  mecha: number;
  explotado: boolean;
  /** Lugar en la carambola: 1 si lo golpeé yo, 2 si lo golpeó uno de esos... 0 si nadie. */
  eslabon: number;
}

export type Evento =
  | { clase: 'impacto'; pos: V3; velocidad: number }
  | { clase: 'puntos'; id: number; tipo: TipoVehiculo; puntos: number; eslabon: number; pos: V3 }
  | { clase: 'accion'; cual: 'vuelo' | 'pipa'; puntos: number; segundos: number; pos: V3 }
  | { clase: 'barraLlena' }
  | { clase: 'detonacion'; pos: V3 }
  | { clase: 'accionAuto'; cual: IdAuto; pos: V3 }
  | { clase: 'rayo'; desde: V3; hasta: V3 }
  | { clase: 'roca'; desde: V3; hasta: V3; espera: number; dura: number }
  | { clase: 'turbo' }
  | { clase: 'roce'; pos: V3; vel: V3; fuerza: number }
  | { clase: 'bonus'; cual: Bonus; id: number; pos: V3 }
  | { clase: 'cohete'; desde: V3; objetivo: Movil; espera: number; dura: number }
  | { clase: 'objeto'; cual: ClaseObjeto; pos: V3; vel: V3 }
  | { clase: 'explosion'; id: number; pos: V3; tamano: number; color: number }
  | { clase: 'golpe'; id: number; pos: V3; vel: V3; cambio: number; masa: number; color: number }
  | { clase: 'fin'; motivo: 'calma' | 'tiempo' | 'sinImpacto' };

const RUMBO = { x: { '1': -Math.PI / 2, '-1': Math.PI / 2 }, z: { '1': Math.PI, '-1': 0 } } as const;

export async function iniciarFisica(): Promise<void> {
  await RAPIER.init();
}

/** Todo el juego sin gráficos: física, tráfico, reglas y puntos. */
export class Simulacion {
  readonly mundo: RAPIER.World;
  readonly bloques: Bloque[] = crearBloques();
  readonly trafico: Movil[] = [];
  readonly jugador: Movil;
  readonly marcador = new Marcador();
  readonly objetos: Objetos;
  readonly acciones = new Acciones(this);
  idAuto: IdAuto = 'relampago';
  auto: DatosAuto = AUTOS.relampago;
  /** Créditos que soltaron los blindados en este intento. */
  creditosExtra = 0;
  readonly bonusUsados = new Set<number>();
  readonly mandos: Mandos = { acelerar: 0, frenar: 0, girar: 0, frenoMano: false, nitro: false };
  readonly eventos: Evento[] = [];

  fase: Fase = 'vista';
  /** Segundos simulados desde que empezó la fase. */
  tiempoFase = 0;
  enSuelo = false;
  /** Hacia dónde mira la cámara: el control del auto destrozado es relativo a ella. */
  rumboCamara = 0;
  /** Segundos de turbo restantes. */
  turbo = 0;
  /** Segundos de control que le quedan al auto destrozado. */
  control = 0;
  explosiones = 0;
  /** Barra de nitro, de 0 a 1. */
  nitro = 0;
  nitroActivo = false;
  /** Barra de EXPLOSIÓN, de 0 a 1. */
  carga = 0;
  detonaciones = 0;
  /** Segundos que mi auto lleva en el aire después del impacto. */
  enAire = 0;
  private apoyado = 0;
  private cohetes: { resta: number; objetivo: Movil; eslabon: number }[] = [];
  private imanes: { m: Movil; resta: number }[] = [];

  private readonly cola = new RAPIER.EventQueue(true);
  private readonly porCollider = new Map<number, Movil>();
  private ruedas: RAPIER.Collider | undefined;
  private chasis: RAPIER.Collider | undefined;
  private readonly rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private readonly cruce: DatosCruce;
  azar: Azar;
  private relojTrafico = 0;
  private tiempoCalma = 0;
  private readonly padsUsados = new Set<number>();
  private potencia = 1;
  private esperaRoce = 0;

  constructor(cruce: DatosCruce = CRUCE) {
    this.cruce = cruce;
    this.azar = crearAzar(cruce.semilla);
    this.mundo = new RAPIER.World({ x: 0, y: -ajustes.gravedad, z: 0 });
    this.mundo.timestep = DT;
    this.crearEscenario();
    generarTrafico(cruce).forEach((plan, id) => this.trafico.push(this.crearVehiculo(id, plan)));

    this.objetos = new Objetos(this.mundo);
    this.jugador = this.crearMovil(ID_JUGADOR, null, AUTOS.relampago.color, ajustes.masaJugador, 1, 1, 1, null);
    this.jugador.cuerpo.enableCcd(true);
    this.elegirAuto('relampago');
  }

  /** Cambia el auto del jugador y vuelve al inicio. */
  elegirAuto(id: IdAuto): void {
    this.idAuto = id;
    this.auto = AUTOS[id];
    const j = this.jugador;
    for (const c of [this.chasis, this.ruedas]) {
      if (!c) continue;
      this.porCollider.delete(c.handle);
      this.mundo.removeCollider(c, false);
    }
    const { largo: l, ancho: a, alto: h, color } = this.auto;
    j.color = color;
    j.masa = this.masaAuto;
    copiar(j.medio, { x: a / 2, y: h / 2, z: l / 2 });
    const hueco = 0.28;
    this.chasis = this.agregarCaja(j, a / 2, (h - hueco) / 2, l / 2, hueco / 2, j.masa);
    // Bajo el auto: solo choca cuando ya está destrozado y no lo sostienen las ruedas.
    this.ruedas = this.agregarCaja(j, a / 2 - 0.1, hueco / 2, l / 2 - 0.3, -h / 2 + hueco / 2, 1);
    this.reiniciar('vista');
  }

  /** Mi auto deja de chocar con los vehículos, para pasar por encima de todo. */
  atravesar(si: boolean): void {
    for (const c of [this.chasis, this.ruedas]) c?.setCollisionGroups(si ? GRUPO_ATRAVIESA : GRUPO_JUGADOR);
  }

  get masaAuto(): number {
    return ajustes.masaJugador * this.auto.masa;
  }

  /** Velocidad máxima de mi auto (m/s). */
  get velocidadAuto(): number {
    return ajustes.velocidadMax * this.auto.velocidad;
  }

  // ---------------------------------------------------------------- creación

  private crearEscenario(): void {
    const suelo = RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0).setFriction(ajustes.friccionSuelo);
    this.mundo.createCollider(suelo);
    for (const b of this.bloques) {
      this.mundo.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setFriction(0.4));
    }
    const { x, ancho, zBaja, zFin, muro } = ESCENARIO.rampa;
    const vertices: number[] = [];
    const indices: number[] = [];
    const tramos = 74;
    for (let i = 0; i <= tramos; i++) {
      const z = zBaja + ((zFin - zBaja) * i) / tramos;
      const y = alturaRampa(z) + 0.01;
      vertices.push(x - ancho / 2, y, z, x + ancho / 2, y, z);
      if (i < tramos) {
        const k = i * 2;
        indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    const malla = RAPIER.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
    if (malla) this.mundo.createCollider(malla.setFriction(ajustes.friccionSuelo));
    // Muros laterales de la rampa, por tramos rectos.
    const n = 24;
    for (let i = 0; i < n; i++) {
      const z0 = zBaja + 8 + ((zFin - zBaja - 8) * i) / n;
      const z1 = zBaja + 8 + ((zFin - zBaja - 8) * (i + 1)) / n;
      const y0 = alturaRampa(z0);
      const y1 = alturaRampa(z1);
      const inclinacion = -Math.atan2(y1 - y0, z1 - z0);
      const q = { x: Math.sin(inclinacion / 2), y: 0, z: 0, w: Math.cos(inclinacion / 2) };
      for (const s of [-1, 1]) {
        this.mundo.createCollider(
          RAPIER.ColliderDesc.cuboid(0.15, muro / 2 + 0.2, Math.hypot(z1 - z0, y1 - y0) / 2)
            .setTranslation(x + s * (ancho / 2 + 0.05), (y0 + y1) / 2 + muro / 2 - 0.2, (z0 + z1) / 2)
            .setRotation(q)
            .setCollisionGroups(GRUPO_MURO_RAMPA)
            .setFriction(0.05),
        );
      }
    }
  }

  private crearMovil(id: number, tipo: TipoVehiculo | null, color: number, masa: number, l: number, a: number, h: number, plan: PlanVehiculo | null): Movil {
    const cuerpo = this.mundo.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(0.35).setLinearDamping(0.02));
    return {
      id, tipo, color, masa, cuerpo, plan,
      medio: v3(a / 2, h / 2, l / 2),
      estado: 'ruta', avance: 0,
      pos: v3(), rot: giroY(0), posPrevia: v3(), rotPrevia: giroY(0), velPrevia: v3(),
      esperaGolpe: 0, esperaVuelo: 0, dano: 0, mecha: -1, explotado: false, eslabon: 0,
    };
  }

  private agregarCaja(m: Movil, hx: number, hy: number, hz: number, y: number, masa: number): RAPIER.Collider {
    const c = this.mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(0, y, 0)
        .setMass(masa)
        .setFriction(ajustes.friccionVehiculo)
        .setRestitution(ajustes.rebote)
        .setCollisionGroups(m.id === ID_JUGADOR ? GRUPO_JUGADOR : GRUPO_TRAFICO)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      m.cuerpo,
    );
    this.porCollider.set(c.handle, m);
    return c;
  }

  private crearVehiculo(id: number, plan: PlanVehiculo): Movil {
    const d = VEHICULOS[plan.tipo];
    const m = this.crearMovil(id, plan.tipo, plan.color, d.masa, d.largo, d.ancho, d.alto, plan);
    if (plan.tipo === 'auto') {
      const bajo = 0.85;
      this.agregarCaja(m, d.ancho / 2, bajo / 2, d.largo / 2, (bajo - d.alto) / 2, d.masa * 0.85);
      this.agregarCaja(m, d.ancho / 2 - 0.2, (d.alto - bajo) / 2, d.largo * 0.27, bajo / 2, d.masa * 0.15);
    } else {
      // Más peso abajo, para que los grandes no vuelquen con nada.
      const bajo = d.alto * 0.4;
      this.agregarCaja(m, d.ancho / 2, bajo / 2, d.largo / 2, (bajo - d.alto) / 2, d.masa * 0.7);
      this.agregarCaja(m, d.ancho / 2, (d.alto - bajo) / 2, d.largo / 2, bajo / 2, d.masa * 0.3);
    }
    return m;
  }

  // ---------------------------------------------------------------- partida

  reiniciar(fase: 'vista' | 'aproximacion' = 'aproximacion'): void {
    this.fase = fase;
    this.tiempoFase = 0;
    this.tiempoCalma = 0;
    this.relojTrafico = 0;
    this.azar = crearAzar(this.cruce.semilla);
    this.marcador.reiniciar();
    this.eventos.length = 0;
    this.padsUsados.clear();
    this.turbo = 0;
    this.potencia = 1;
    this.control = ajustes.controlDuracion;
    this.explosiones = 0;
    this.nitro = NITRO.inicial;
    this.nitroActivo = false;
    this.carga = 0;
    this.detonaciones = 0;
    this.enAire = 0;
    this.apoyado = 0;
    this.creditosExtra = 0;
    this.bonusUsados.clear();
    this.cohetes = [];
    this.imanes = [];
    this.acciones.cancelar();
    this.objetos.reiniciar();
    for (const m of this.trafico) {
      m.cuerpo.setEnabled(true);
      m.estado = 'ruta';
      m.dano = 0;
      m.mecha = -1;
      m.explotado = false;
      m.eslabon = 0;
      m.cuerpo.setGravityScale(0, true);
      m.cuerpo.setLinearDamping(0);
      this.ponerEnRuta(m);
    }
    const j = this.jugador;
    j.estado = 'ruta';
    j.cuerpo.setLinearDamping(0.02);
    j.masa = this.masaAuto;
    this.chasis!.setMass(j.masa);
    this.ruedas!.setEnabled(false);
    const { x, z } = ESCENARIO.salida;
    this.colocar(j, v3(x, alturaRampa(z) + this.auto.alto / 2, z), giroY(0), v3());
  }

  private colocar(m: Movil, pos: V3, rot: Q4, vel: V3): void {
    m.cuerpo.setTranslation(pos, true);
    m.cuerpo.setRotation(rot, true);
    m.cuerpo.setLinvel(vel, true);
    m.cuerpo.setAngvel({ x: 0, y: 0, z: 0 }, true);
    copiar(m.pos, pos); copiar(m.posPrevia, pos); copiar(m.velPrevia, vel);
    copiarQ(m.rot, rot); copiarQ(m.rotPrevia, rot);
    m.esperaGolpe = 0;
    m.esperaVuelo = 0;
  }

  private ponerEnRuta(m: Movil): void {
    const plan = m.plan!;
    const c = this.cruce.carriles[plan.carril]!;
    const s = avance(plan, this.cruce, this.relojTrafico);
    m.avance = s;
    const y = m.medio.y + 0.02;
    const v = this.cruce.velocidad[c.eje] * c.sentido;
    const enX = c.eje === 'x';
    this.colocar(
      m,
      enX ? v3(s * c.sentido, y, c.lado) : v3(c.lado, y, s * c.sentido),
      giroY(RUMBO[c.eje][c.sentido === 1 ? '1' : '-1']),
      enX ? v3(v, 0, 0) : v3(0, 0, v),
    );
  }

  /** Lanza todos los vehículos unos contra otros, para medir el rendimiento en el peor caso. */
  iniciarPrueba(): void {
    this.reiniciar();
    this.fase = 'prueba';
    this.ruedas!.setEnabled(true);
    this.jugador.estado = 'golpeado';
    this.trafico.forEach((m, i) => {
      const a = (i / this.trafico.length) * Math.PI * 2;
      const r = 13 + (i % 4) * 15;
      const p = v3(Math.cos(a) * r, 3 + (i % 5) * 4, Math.sin(a) * r);
      this.colocar(m, p, giroY(a), v3(-Math.cos(a) * 22, 4, -Math.sin(a) * 22));
      this.soltar(m);
    });
  }

  get activos(): number {
    let n = this.jugador.cuerpo.isSleeping() ? 0 : 1;
    for (const m of this.trafico) if (m.estado !== 'fuera' && !m.cuerpo.isSleeping()) n++;
    return n;
  }

  get conFisicaLibre(): number {
    return this.trafico.reduce((n, m) => n + (m.estado === 'golpeado' ? 1 : 0), 0);
  }

  get velocidadJugador(): number {
    return largo(this.jugador.velPrevia);
  }

  /** Distancia libre desde un punto hasta el escenario fijo (para la cámara). */
  distanciaLibre(origen: V3, dir: V3, max: number): number {
    copiar(this.rayo.origin, origen);
    copiar(this.rayo.dir, dir);
    const h = this.mundo.castRay(this.rayo, max, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    return h ? h.timeOfImpact : max;
  }

  // ---------------------------------------------------------------- paso

  paso(): void {
    this.tiempoFase += DT;
    this.relojTrafico += DT;
    this.mundo.gravity.y = -ajustes.gravedad;

    this.usarNitro();
    if (this.fase === 'aproximacion') this.manejar();
    else if (this.fase === 'vista') this.detenido();
    else if (this.fase === 'choque') this.controlar();
    for (const m of this.trafico) if (m.estado === 'ruta') this.seguirCarril(m);

    for (const m of this.trafico) this.guardarPrevio(m);
    this.guardarPrevio(this.jugador);

    this.mundo.step(this.cola);

    // Primero se mide el golpe que dio la física y después se agrega el vuelo.
    for (const m of this.trafico) if (m.estado !== 'fuera') this.leer(m);
    this.leer(this.jugador);
    this.cola.drainCollisionEvents((h1, h2, empieza) => {
      if (!empieza) return;
      const a = this.porCollider.get(h1);
      const b = this.porCollider.get(h2);
      if (a && b && a !== b) this.chocar(a, b);
    });
    if (this.fase === 'aproximacion') this.guiarEnRampa();
    this.objetos.mover(this.relojTrafico);
    if (this.fase !== 'vista') this.arrollar();
    if (this.fase === 'choque') {
      this.avanzarBonus();
      this.acciones.paso();
    }
    if (this.fase === 'choque' || this.fase === 'prueba') this.quemarMechas();
    if (this.fase === 'choque') {
      this.marcador.combo.avanzar(DT);
      this.medirVuelo();
    }
    this.reglas();
  }

  private guardarPrevio(m: Movil): void {
    copiar(m.posPrevia, m.pos);
    copiarQ(m.rotPrevia, m.rot);
    if (m.estado !== 'fuera') copiar(m.velPrevia, m.cuerpo.linvel());
  }

  private leer(m: Movil): void {
    copiar(m.pos, m.cuerpo.translation());
    copiarQ(m.rot, m.cuerpo.rotation());
    m.esperaGolpe -= DT;
    m.esperaVuelo -= DT;
    if (m.cuerpo.isSleeping()) return;
    const v = m.cuerpo.linvel();
    if (v.y > ajustes.topeSubida && m.estado === 'golpeado') {
      v.y = ajustes.topeSubida;
      m.cuerpo.setLinvel(v, true);
    }
    const cambio = Math.hypot(v.x - m.velPrevia.x, v.y - m.velPrevia.y, v.z - m.velPrevia.z);
    if (cambio > 2.2 && m.esperaGolpe <= 0 && !(m.id === ID_JUGADOR && this.fase === 'aproximacion')) {
      m.esperaGolpe = 0.12;
      this.eventos.push({ clase: 'golpe', id: m.id, pos: { ...m.pos }, vel: { ...v }, cambio, masa: m.masa, color: m.color });
    }
    if (m.id === ID_JUGADOR && this.fase === 'aproximacion') {
      // Rozar cambia la dirección pero casi no quita velocidad; solo un golpe de frente la quita.
      const perdida = largo(m.velPrevia) - largo(v);
      if (perdida > PARTIDA.golpeMuro || m.pos.y < -3) this.primerImpacto(perdida);
    }
    if (m.id !== ID_JUGADOR && m.estado === 'golpeado' && (m.pos.y < -3 || Math.abs(m.pos.x) > 220 || Math.abs(m.pos.z) > 260)) {
      this.retirar(m);
    }
  }

  private retirar(m: Movil): void {
    m.estado = 'fuera';
    m.mecha = -1;
    m.cuerpo.setEnabled(false);
  }

  soltar(m: Movil): void {
    if (m.estado !== 'ruta') return;
    m.estado = 'golpeado';
    m.cuerpo.setGravityScale(1, true);
    m.cuerpo.setLinearDamping(ajustes.arrastreVehiculo);
  }

  private seguirCarril(m: Movil): void {
    const plan = m.plan!;
    const s = avance(plan, this.cruce, this.relojTrafico);
    if (s < m.avance) {
      // Llegó al fondo del túnel: vuelve a entrar por el otro extremo o se retira.
      if (this.fase === 'final' || (this.fase === 'choque' && this.tiempoFase > PARTIDA.traficoExtra)) this.retirar(m);
      else this.ponerEnRuta(m);
      return;
    }
    m.avance = s;
    const c = this.cruce.carriles[plan.carril]!;
    const v = this.cruce.velocidad[c.eje] * c.sentido;
    m.cuerpo.setLinvel(c.eje === 'x' ? { x: v, y: 0, z: 0 } : { x: 0, y: 0, z: v }, true);
    m.cuerpo.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  private chocar(a: Movil, b: Movil): void {
    // Dos vehículos en ruta no cuentan: todo choque debe venir de mi impacto.
    const mio = a.id === ID_JUGADOR || b.id === ID_JUGADOR;
    if (!mio && a.estado === 'ruta' && b.estado === 'ruta') return;
    const relativa = Math.hypot(a.velPrevia.x - b.velPrevia.x, a.velPrevia.y - b.velPrevia.y, a.velPrevia.z - b.velPrevia.z);
    if (mio && this.fase === 'aproximacion') this.primerImpacto(relativa);
    const eslabones = [this.eslabonDe(a), this.eslabonDe(b)];
    [a, b].forEach((m, i) => {
      if (m.id === ID_JUGADOR) return;
      this.soltar(m);
      this.contar(m, eslabones[1 - i]! + 1, mio ? 'directo' : null);
    });
    const nuevo = mio && (a.id === ID_JUGADOR ? b : a).esperaVuelo <= 0;
    if (nuevo) this.embestir(a.id === ID_JUGADOR ? b : a, relativa);
    this.volar(a, b, relativa);
    this.volar(b, a, relativa);
    this.danar(a, b, relativa);
    this.danar(b, a, relativa);
  }

  private eslabonDe(m: Movil): number {
    return m.id === ID_JUGADOR ? 0 : m.eslabon;
  }

  /** Cuenta un vehículo recién golpeado: puntos, combo y las barras de explosión, nitro y control. */
  contar(m: Movil, eslabon: number, como: 'directo' | 'detonado' | null): void {
    if (m.eslabon === 0) m.eslabon = eslabon;
    if (this.fase !== 'choque') return;
    const tipo = m.tipo!;
    // Un bonus solo responde a mí (golpe o detonación), aunque la cadena ya lo haya destrozado.
    const { bonus } = VEHICULOS[tipo];
    if (bonus && como && !this.bonusUsados.has(m.id)) this.activar(bonus, m);
    const puntos = this.marcador.golpear(m.id, tipo, m.eslabon, como === 'directo' && this.conImpulso);
    if (puntos === 0) return;
    this.eventos.push({ clase: 'puntos', id: m.id, tipo, puntos, eslabon: m.eslabon, pos: { ...m.pos } });

    // Solo lo que provoco yo, o los grandes, sube el multiplicador; el tráfico que se amontona no.
    if (como) this.marcador.combo.accion(como);
    if (como === 'directo' && esGrande(tipo)) this.marcador.combo.accion('grande');
    if (como === 'directo') this.control = Math.min(ajustes.controlDuracion, this.control + ajustes.controlPorGolpe);
    this.cargarNitro(NITRO.carga.vehiculo + (como === 'directo' ? NITRO.carga.directo : 0));
    if (como !== 'detonado' && this.carga < 1) {
      this.cargarExplosion(1 / (DETONACION.primera + DETONACION.aumento * this.detonaciones));
    }
  }

  private cargarExplosion(cuanto: number): void {
    if (this.carga >= 1) return;
    this.carga = Math.min(1, this.carga + cuanto);
    if (this.carga <= 0.999) return;
    this.carga = 1;
    this.eventos.push({ clase: 'barraLlena' });
  }

  private cargarNitro(cuanto: number): void {
    this.nitro = Math.min(1, this.nitro + cuanto);
  }

  private get conImpulso(): boolean {
    return this.nitroActivo || this.potencia > 1;
  }

  private usarNitro(): void {
    const puede = this.fase === 'aproximacion' || this.fase === 'choque';
    this.nitroActivo = puede && this.mandos.nitro && this.nitro > 0;
    if (this.nitroActivo) this.nitro = Math.max(0, this.nitro - DT / NITRO.duracion);
  }

  /** Detona la barra llena: lanza lo cercano, me da otro impulso y empieza la acción de mi auto. */
  detonar(): boolean {
    if (this.fase !== 'choque' || this.carga < 1) return false;
    this.carga = 0;
    this.detonaciones++;
    this.control = ajustes.controlDuracion;
    this.tiempoCalma = 0;
    const j = this.jugador;
    const e = this.auto.explosion;
    const radio = DETONACION.radio * (0.5 + 0.5 * e);
    this.eventos.push({ clase: 'detonacion', pos: { ...j.pos } });
    this.romperCerca(j.pos, radio * 0.8, 1);
    for (const o of this.trafico) {
      if (o.estado === 'fuera') continue;
      const dx = o.pos.x - j.pos.x;
      const dz = o.pos.z - j.pos.z;
      const d = Math.hypot(dx, o.pos.y - j.pos.y, dz);
      if (d > radio) continue;
      const cerca = 1 - 0.75 * (d / radio);
      this.soltar(o);
      this.contar(o, 1, 'detonado');
      this.lanzar(o, dx, dz, ajustes.detonacionFuerza * e * cerca);
      this.sumarDano(o, DETONACION.dano * e * cerca, 0.45);
    }
    const dir = this.direccionMando();
    const v = j.cuerpo.linvel();
    j.cuerpo.setLinvel({
      x: v.x * 0.5 + (dir?.x ?? 0) * DETONACION.avance,
      y: Math.max(v.y, 0) * 0.4 + ajustes.detonacionSubida * (0.5 + 0.5 * this.auto.vuelo),
      z: v.z * 0.5 + (dir?.z ?? 0) * DETONACION.avance,
    }, true);
    const al = () => (this.azar() - 0.5) * 7;
    j.cuerpo.setAngvel({ x: al(), y: al() * 0.5, z: al() }, true);
    this.acciones.empezar();
    return true;
  }

  private lanzar(o: Movil, dx: number, dz: number, fuerza: number): void {
    const f = fuerza * Math.min(1.25, Math.max(0.22, 2500 / o.masa));
    const plano = Math.hypot(dx, dz) || 1;
    const v = o.cuerpo.linvel();
    o.cuerpo.setLinvel({
      x: v.x + (dx / plano) * f,
      // No se acumula: varias explosiones juntas no mandan a nadie a las nubes.
      y: Math.max(v.y, Math.min(ajustes.topeSubida, f * 0.8)),
      z: v.z + (dz / plano) * f,
    }, true);
    const w = o.cuerpo.angvel();
    const g = (f * 0.32 * 2.3) / o.medio.z;
    const al = () => (this.azar() - 0.5) * 2;
    o.cuerpo.setAngvel({ x: w.x + g * al(), y: w.y + g * al() * 0.5, z: w.z + g * al() }, true);
  }

  /** Un vuelo largo de mi auto da puntos al aterrizar. */
  private medirVuelo(): void {
    const j = this.jugador;
    // Volar es caer libre: descansar sobre el techo de un tráiler no cuenta.
    const esperado = (j.velPrevia.y - ajustes.gravedad * DT) / (1 + ajustes.arrastreJugador * DT);
    const cae = j.pos.y > 1.3 && Math.abs(j.cuerpo.linvel().y - esperado) < 0.05;
    this.apoyado = cae ? 0 : this.apoyado + DT;
    // Un golpe en pleno vuelo no lo corta.
    if (this.apoyado < 0.1) {
      this.enAire += DT;
      return;
    }
    const s = this.enAire;
    this.enAire = 0;
    if (s < PUNTUACION.vuelo.minimo) return;
    const puntos = Math.round((s * PUNTUACION.vuelo.porSegundo) / 50) * 50;
    this.marcador.sumarAccion(puntos);
    this.marcador.combo.accion('vuelo');
    this.cargarNitro(NITRO.carga.vuelo);
    this.eventos.push({ clase: 'accion', cual: 'vuelo', puntos, segundos: s, pos: { ...j.pos } });
  }

  /**
   * Un choque real contra algo pesado me dejaría clavado. Aquí mi auto conserva
   * buena parte de su velocidad y el otro sale empujado, como en una película.
   */
  private embestir(otro: Movil, relativa: number): void {
    if (relativa < 12) return;
    const j = this.jugador;
    const p = j.velPrevia;
    const rapidez = Math.hypot(p.x, p.z);
    if (rapidez < 8) return;
    const pesado = Math.min(1, otro.masa / (this.masaAuto * this.potencia) / 3);
    const conserva = ajustes.conservaLigero + (ajustes.conservaPesado - ajustes.conservaLigero) * pesado;
    const v = j.cuerpo.linvel();
    j.cuerpo.setLinvel({ x: p.x * conserva, y: v.y, z: p.z * conserva }, true);
    const lleva = ajustes.empuje * (1 - 0.6 * pesado);
    const o = otro.cuerpo.linvel();
    const u = otro.velPrevia;
    // Conserva parte de su propio avance y toma la dirección de mi golpe.
    otro.cuerpo.setLinvel({ x: u.x * 0.45 + p.x * lleva, y: o.y, z: u.z * 0.45 + p.z * lleva }, true);
  }

  private danar(m: Movil, otro: Movil, relativa: number): void {
    if (m.id === ID_JUGADOR || m.explotado || m.mecha >= 0 || relativa < 10) return;
    const mio = otro.id === ID_JUGADOR;
    const reparto = Math.min(1.3, (2 * otro.masa) / (m.masa + otro.masa));
    this.sumarDano(m, relativa * Math.max(0.45, reparto) * (mio ? 1.15 * this.potencia : 0.5), mio ? 0.12 : 0.35);
  }

  sumarDano(m: Movil, dano: number, demora: number): void {
    if (m.id === ID_JUGADOR || m.explotado || m.mecha >= 0) return;
    m.dano += dano * ajustes.dano;
    if (m.dano >= VEHICULOS[m.tipo!].resistencia) m.mecha = demora * (0.7 + this.azar() * 0.8);
  }

  private quemarMechas(): void {
    for (const m of this.trafico) {
      if (m.mecha < 0 || m.estado === 'fuera') continue;
      m.mecha -= DT;
      if (m.mecha < 0) this.explotar(m);
    }
  }

  explotar(m: Movil): void {
    m.mecha = -1;
    m.explotado = true;
    this.explosiones++;
    const pipa = m.tipo === 'pipa';
    const tamano = pipa ? 2.3 : 0.85 + Math.min(0.9, m.masa / 14000);
    this.eventos.push({ clase: 'explosion', id: m.id, pos: { ...m.pos }, tamano, color: m.color });
    if (pipa && this.fase === 'choque') {
      this.marcador.sumarAccion(PUNTUACION.pipaExplota);
      this.marcador.combo.accion('pipa');
      this.cargarNitro(NITRO.carga.pipa);
      this.eventos.push({ clase: 'accion', cual: 'pipa', puntos: PUNTUACION.pipaExplota, segundos: 0, pos: { ...m.pos } });
    }
    this.onda(m.pos, tamano, m.eslabon, m, pipa ? 1.6 : 1, pipa ? 1.35 : 1);
  }

  /** Efecto de una explosión sobre todo lo que la rodea. m: el vehículo que explotó, si fue uno. */
  onda(centro: V3, tamano: number, eslabon: number, m: Movil | null, dano = 1, fuerza = 1): void {
    const radio = ajustes.explosionRadio * tamano;
    this.romperCerca(centro, radio * 0.7, eslabon);
    for (const o of [...this.trafico, this.jugador]) {
      if (o.estado === 'fuera') continue;
      const dx = o.pos.x - centro.x;
      const dz = o.pos.z - centro.z;
      const d = Math.hypot(dx, o.pos.y - centro.y, dz);
      if (d > radio) continue;
      const cerca = 1 - d / radio;
      if (o.id !== ID_JUGADOR && o !== m) {
        this.soltar(o);
        this.contar(o, eslabon + 1, null);
        this.sumarDano(o, ajustes.explosionDano * cerca * dano, 0.5);
      }
      this.lanzar(o, dx, dz, ajustes.explosionFuerza * (o === m ? 0.6 : cerca) * fuerza);
    }
  }

  // ---------------------------------------------------------------- objetos y bonus

  /** Lo que se rompe al paso de mi auto y de los que ya salieron volando. */
  private arrollar(): void {
    for (const o of this.objetos.lista) {
      if (o.estado === 2) {
        o.mecha -= DT;
        if (o.mecha <= 0) this.reventar(o);
        continue;
      }
      if (o.estado === 1) continue;
      if (this.alcanza(this.jugador, o)) {
        this.romper(o, this.jugador.velPrevia, 1);
        continue;
      }
      for (const m of this.trafico) {
        if (m.estado !== 'golpeado' || !this.alcanza(m, o)) continue;
        this.romper(o, m.velPrevia, m.eslabon + 1);
        break;
      }
    }
  }

  private alcanza(m: Movil, o: Objeto): boolean {
    const v = m.velPrevia;
    return v.x * v.x + v.y * v.y + v.z * v.z > 4 && Objetos.toca(o, m.pos, m.rot, m.medio);
  }

  private romper(o: Objeto, vel: V3, eslabon: number): void {
    if (o.estado !== 0) return;
    o.estado = o.clase === 'explosivo' ? 2 : 1;
    o.eslabon = eslabon;
    o.mecha = BARRIL.demora * (0.5 + this.azar());
    this.objetos.lanzar(o, vel, this.azar);
    if (this.fase === 'choque' || this.fase === 'aproximacion') this.marcador.romper(OBJETOS[o.clase].puntos);
    this.eventos.push({ clase: 'objeto', cual: o.clase, pos: { ...o.pos }, vel: { ...vel } });
  }

  romperCerca(centro: V3, radio: number, eslabon: number): void {
    for (const o of this.objetos.lista) {
      if (o.estado !== 0) continue;
      const dx = o.pos.x - centro.x;
      const dz = o.pos.z - centro.z;
      const d = Math.hypot(dx, dz);
      if (d > radio || centro.y > 14) continue;
      const f = (22 * (1 - (0.7 * d) / radio)) / (d || 1);
      this.romper(o, v3(dx * f, 4, dz * f), eslabon);
    }
  }

  private reventar(o: Objeto): void {
    o.estado = 1;
    this.eventos.push({ clase: 'explosion', id: ID_NADIE, pos: { ...o.pos }, tamano: BARRIL.tamano, color: OBJETOS.explosivo.color });
    this.explosiones++;
    // Un barril que piso al llegar no cuenta como mi choque.
    if (this.fase === 'aproximacion') this.romperCerca(o.pos, 6, o.eslabon);
    else this.onda(o.pos, BARRIL.tamano, o.eslabon, null, BARRIL.dano, 0.8);
  }

  private activar(cual: Bonus, m: Movil): void {
    this.bonusUsados.add(m.id);
    this.marcador.combo.accion('bonus');
    this.eventos.push({ clase: 'bonus', cual, id: m.id, pos: { ...m.pos } });
    if (cual === 'valores') {
      this.creditosExtra += BONUS.valores.creditos;
      this.marcador.sumarAccion(BONUS.valores.puntos);
    } else if (cual === 'energia') {
      this.nitro = 1;
      this.control = ajustes.controlDuracion;
      this.cargarExplosion(1);
    } else if (cual === 'iman') {
      this.imanes.push({ m, resta: BONUS.iman.segundos });
    } else {
      const { cantidad, alcance, primero, entre, vuelo } = BONUS.cohetes;
      const blancos = this.trafico
        .filter((o) => o !== m && o.estado !== 'fuera' && !o.explotado && Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z) < alcance)
        .map((o) => ({ o, orden: this.azar() }))
        .sort((a, b) => a.orden - b.orden)
        .slice(0, cantidad);
      blancos.forEach(({ o }, i) => {
        const espera = primero + i * entre;
        this.cohetes.push({ resta: espera + vuelo, objetivo: o, eslabon: m.eslabon + 1 });
        this.eventos.push({ clase: 'cohete', desde: { ...m.pos }, objetivo: o, espera, dura: vuelo });
      });
    }
  }

  private avanzarBonus(): void {
    for (const c of this.cohetes) {
      c.resta -= DT;
      if (c.resta > 0) continue;
      const o = c.objetivo;
      if (o.estado === 'fuera') continue;
      this.soltar(o);
      this.contar(o, c.eslabon, null);
      if (!o.explotado) this.explotar(o);
    }
    this.cohetes = this.cohetes.filter((c) => c.resta > 0);

    const { radio, fuerza, explosion } = BONUS.iman;
    for (const i of this.imanes) {
      i.resta -= DT;
      const c = i.m.pos;
      if (i.resta <= 0) {
        this.eventos.push({ clase: 'explosion', id: i.m.id, pos: { ...c }, tamano: explosion, color: i.m.color });
        this.explosiones++;
        i.m.explotado = true;
        i.m.mecha = -1;
        this.onda(c, explosion, i.m.eslabon, i.m, 1.2, 1.2);
        continue;
      }
      for (const o of this.trafico) {
        if (o === i.m || o.estado === 'fuera') continue;
        const dx = c.x - o.pos.x;
        const dz = c.z - o.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > radio || d < 3) continue;
        this.soltar(o);
        this.contar(o, i.m.eslabon + 1, null);
        const v = o.cuerpo.linvel();
        const a = (fuerza * DT) / d;
        // Frena lo que llevaba para que caiga hacia el centro y no se ponga a orbitar.
        const f = 1 - 2.2 * DT;
        o.cuerpo.setLinvel({ x: v.x * f + dx * a, y: Math.min(7, v.y + (ajustes.gravedad + 5) * DT), z: v.z * f + dz * a }, true);
      }
    }
    this.imanes = this.imanes.filter((i) => i.resta > 0);
  }

  /** Exageración de cine: a mayor velocidad y peso del otro, más alto sale y más gira. */
  private volar(m: Movil, otro: Movil, relativa: number): void {
    const exceso = relativa - ajustes.umbralVuelo;
    if (exceso <= 0 || m.esperaVuelo > 0) return;
    m.esperaVuelo = 0.5;
    const fuerte = otro.id === ID_JUGADOR ? this.potencia : 1;
    const reparto = (2 * otro.masa * fuerte) / (m.masa + otro.masa * fuerte);
    const v = m.cuerpo.linvel();
    const subida = Math.min(ajustes.vueloMax, ajustes.impulsoVuelo * exceso * reparto * (m.id === ID_JUGADOR ? this.auto.vuelo : 1));
    m.cuerpo.setLinvel({ x: v.x, y: v.y + subida, z: v.z }, true);
    const rapidez = Math.hypot(v.x, v.z) || 1;
    // Los largos giran menos: tienen mucha más resistencia a voltear.
    const giro = (ajustes.volteo * exceso * reparto * 2.3) / m.medio.z;
    const w = m.cuerpo.angvel();
    const al = () => (this.azar() - 0.5) * 0.9;
    m.cuerpo.setAngvel({
      x: w.x + giro * (v.z / rapidez + al()),
      y: w.y + giro * al(),
      z: w.z + giro * (-v.x / rapidez + al()),
    }, true);
  }

  private primerImpacto(velocidad: number): void {
    this.fase = 'choque';
    this.tiempoFase = 0;
    this.tiempoCalma = 0;
    this.potencia = this.turbo > 0 || this.nitroActivo ? ajustes.turboFuerza : 1;
    this.jugador.estado = 'golpeado';
    this.jugador.cuerpo.setLinearDamping(ajustes.arrastreJugador);
    this.ruedas!.setEnabled(true);
    this.eventos.push({ clase: 'impacto', pos: { ...this.jugador.pos }, velocidad });
  }

  private reglas(): void {
    if (this.fase === 'aproximacion' && this.tiempoFase > PARTIDA.limiteAproximacion) this.terminar('sinImpacto');
    if (this.fase !== 'choque') return;
    // La fuerza extra del turbo solo vale para el arranque de la embestida; la del nitro, mientras lo uso.
    if (this.tiempoFase > 1.2) this.potencia = this.nitroActivo ? ajustes.turboFuerza : 1;
    this.tiempoCalma = this.todoQuieto() ? this.tiempoCalma + DT : 0;
    if (this.tiempoCalma >= (this.carga >= 1 ? DETONACION.espera : PARTIDA.calma)) this.terminar('calma');
    else if (this.tiempoFase >= PARTIDA.limiteChoque) this.terminar('tiempo');
  }

  private terminar(motivo: 'calma' | 'tiempo' | 'sinImpacto'): void {
    this.fase = 'final';
    this.acciones.cancelar();
    this.tiempoFase = 0;
    this.eventos.push({ clase: 'fin', motivo });
  }

  private todoQuieto(): boolean {
    if (this.seMueve(this.jugador) || this.cohetes.length > 0 || this.imanes.length > 0 || this.acciones.activa) return false;
    // Fallé a todos: no hay carambola que esperar.
    if (this.marcador.vehiculos === 0) return true;
    for (const m of this.trafico) {
      if (m.mecha >= 0 || (m.estado === 'golpeado' && this.seMueve(m))) return false;
      // Si aún viene alguien hacia el cruce, puede haber otro golpe.
      if (m.estado === 'ruta' && m.avance > -75 && m.avance < 18) return false;
    }
    return true;
  }

  private seMueve(m: Movil): boolean {
    return !m.cuerpo.isSleeping() && (largo(m.cuerpo.linvel()) > 0.6 || largo(m.cuerpo.angvel()) > 0.6);
  }

  // ---------------------------------------------------------------- manejo

  private detenido(): void {
    const c = this.jugador.cuerpo;
    this.suspension();
    const v = c.linvel();
    c.setLinvel({ x: 0, y: v.y, z: 0 }, true);
  }

  /** Cuatro resortes que sostienen el auto. Devuelve cuántas ruedas tocan piso. */
  private suspension(): number {
    const { cuerpo, pos, rot, medio } = this.jugador;
    const arriba = rotar(rot, v3(0, 1, 0));
    const vel = cuerpo.linvel();
    const ang = cuerpo.angvel();
    const hundido = 0.08;
    const reposo = medio.y - 0.1;
    const masa = this.masaAuto / 4;
    const k = (masa * ajustes.gravedad) / hundido;
    const amortiguado = 1.3 * Math.sqrt(k * masa);
    let tocan = 0;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const r = rotar(rot, v3(sx * (medio.x - 0.2), -0.1, sz * (medio.z - 0.8)));
        const p = v3(pos.x + r.x, pos.y + r.y, pos.z + r.z);
        copiar(this.rayo.origin, p);
        this.rayo.dir.x = -arriba.x; this.rayo.dir.y = -arriba.y; this.rayo.dir.z = -arriba.z;
        const h = this.mundo.castRay(this.rayo, reposo + 0.25, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
        if (!h) continue;
        tocan++;
        const vp = v3(
          vel.x + ang.y * r.z - ang.z * r.y,
          vel.y + ang.z * r.x - ang.x * r.z,
          vel.z + ang.x * r.y - ang.y * r.x,
        );
        const f = Math.max(0, k * (reposo + hundido - h.timeOfImpact) - amortiguado * punto(vp, arriba)) * DT;
        cuerpo.applyImpulseAtPoint({ x: arriba.x * f, y: arriba.y * f, z: arriba.z * f }, p, true);
      }
    }
    return tocan;
  }

  private revisarPads(): void {
    this.turbo = Math.max(0, this.turbo - DT);
    const { x, z } = this.jugador.pos;
    ESCENARIO.pads.forEach((p, i) => {
      if (this.padsUsados.has(i)) return;
      if (Math.abs(x - p.x) > ESCENARIO.pad.ancho / 2 + 0.5 || Math.abs(z - p.z) > ESCENARIO.pad.largo / 2) return;
      this.padsUsados.add(i);
      this.turbo = ajustes.turboDuracion;
      this.eventos.push({ clase: 'turbo' });
    });
  }

  /** En la rampa, los muros guían: rozarlos saca chispas y endereza, pero no frena ni destruye. */
  private guiarEnRampa(): void {
    const { x, ancho, zBaja } = ESCENARIO.rampa;
    const j = this.jugador;
    this.esperaRoce -= DT;
    if (j.pos.z < zBaja + 8) return;
    const limite = ancho / 2 - this.auto.ancho / 2 - 0.12;
    const d = j.pos.x - x;
    if (Math.abs(d) <= limite) return;
    const lado = Math.sign(d);
    const v = j.cuerpo.linvel();
    const choque = Math.max(0, v.x * lado);
    j.cuerpo.setTranslation({ x: x + lado * limite, y: j.pos.y, z: j.pos.z }, true);
    j.pos.x = x + lado * limite;
    if (choque > 0) j.cuerpo.setLinvel({ x: -lado * choque * 0.15, y: v.y, z: v.z }, true);
    // Endereza la trompa para no quedarse pegado.
    const frente = rotar(j.rot, v3(0, 0, -1));
    const w = j.cuerpo.angvel();
    if (frente.x * lado > 0) j.cuerpo.setAngvel({ x: w.x, y: lado * (0.6 + frente.x * lado * 4), z: w.z }, true);
    if (this.esperaRoce <= 0 && Math.abs(v.z) > 6) {
      this.esperaRoce = 0.06;
      this.eventos.push({
        clase: 'roce', vel: { ...v }, fuerza: Math.min(1, Math.abs(v.z) / 50),
        pos: v3(j.pos.x + lado * j.medio.x, j.pos.y - 0.1, j.pos.z),
      });
    }
  }

  /** Hacia dónde empujan WASD, en relación con la cámara. null si no hay tecla. */
  direccionMando(): { x: number; z: number } | null {
    const { acelerar, frenar, girar } = this.mandos;
    const adelante = acelerar - frenar;
    if (adelante === 0 && girar === 0) return null;
    const s = Math.sin(this.rumboCamara);
    const c = Math.cos(this.rumboCamara);
    const norma = Math.hypot(adelante, girar);
    return { x: (girar * c - adelante * s) / norma, z: (-girar * s - adelante * c) / norma };
  }

  /** Después del impacto todavía mando: WASD empuja el auto destrozado y el nitro lo vuelve cohete. */
  private controlar(): void {
    // Estas acciones llevan ellas mismas el auto.
    if (this.acciones.rasante || this.acciones.actual === 'centella') return;
    let dir = this.direccionMando();
    if (!dir && this.nitroActivo) dir = { x: -Math.sin(this.rumboCamara), z: -Math.cos(this.rumboCamara) };
    if (!dir || (this.control <= 0 && !this.nitroActivo)) return;
    if (!this.nitroActivo) this.control = Math.max(0, this.control - DT);
    const j = this.jugador;
    const v = j.cuerpo.linvel();
    // Solo se limita la velocidad que yo agrego, no la que ya traía del golpe.
    if (v.x * dir.x + v.z * dir.z > (this.nitroActivo ? NITRO.velocidadChoque : ajustes.controlVelocidad)) return;
    const a = (this.nitroActivo ? NITRO.empujeChoque * ajustes.nitroFuerza : j.pos.y > 1.6 ? ajustes.controlAire * this.auto.vuelo : ajustes.controlSuelo) * DT;
    j.cuerpo.setLinvel({ x: v.x + dir.x * a, y: v.y, z: v.z + dir.z * a }, true);
  }

  private manejar(): void {
    const j = this.jugador;
    const tocan = this.suspension();
    this.enSuelo = tocan >= 2;
    this.revisarPads();
    if (!this.enSuelo) return;

    const { acelerar, frenar, girar, frenoMano } = this.mandos;
    const frente = rotar(j.rot, v3(0, 0, -1));
    const derecha = rotar(j.rot, v3(1, 0, 0));
    const arriba = rotar(j.rot, v3(0, 1, 0));
    const v = j.cuerpo.linvel();
    const vf = punto(v, frente);
    const vl = punto(v, derecha);

    let a = 0;
    if (acelerar > 0) a += acelerar * (vf < 0 ? ajustes.frenado : ajustes.aceleracion * this.auto.aceleracion * Math.max(0, 1 - (vf / this.velocidadAuto) ** 3));
    if (this.turbo > 0) a = Math.max(a, vf < this.velocidadAuto * ajustes.turboVelocidad ? ajustes.turboAceleracion : 0);
    if (this.nitroActivo && vf < this.velocidadAuto * NITRO.velocidad) a = Math.max(a, NITRO.aceleracion * ajustes.nitroFuerza);
    if (frenar > 0) a -= vf > 1 ? frenar * ajustes.frenado : frenar * 8 * Math.max(0, 1 + vf / 12);
    if (frenoMano) a -= Math.sign(vf) * Math.min(Math.abs(vf) / DT, 9);
    if (acelerar === 0 && frenar === 0) a -= vf * 0.25;

    const agarre = frenoMano ? ajustes.agarreFrenoMano : ajustes.agarre * this.auto.manejo;
    const dl = -vl * Math.min(1, agarre * DT);
    const df = a * DT;
    j.cuerpo.setLinvel({
      x: v.x + frente.x * df + derecha.x * dl,
      y: v.y + frente.y * df + derecha.y * dl,
      z: v.z + frente.z * df + derecha.z * dl,
    }, true);

    // Gira menos cuanto más rápido va, para que sea controlable.
    const rapido = Math.min(1, Math.abs(vf) / this.velocidadAuto);
    const objetivo = -girar * ajustes.giro * this.auto.manejo * Math.min(1, Math.abs(vf) / 7) * (1 - 0.62 * rapido) * (vf < -0.5 ? -1 : 1) * (frenoMano ? 1.6 : 1);
    const w = j.cuerpo.angvel();
    const dw = (objetivo - punto(w, arriba)) * Math.min(1, 10 * DT);
    j.cuerpo.setAngvel({ x: w.x + arriba.x * dw, y: w.y + arriba.y * dw, z: w.z + arriba.z * dw }, true);
  }
}
