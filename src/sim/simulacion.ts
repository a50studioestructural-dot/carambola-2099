import RAPIER from '@dimforge/rapier3d-compat';
import { ajustes } from '../config/ajustes';
import { CRUCE, ESCENARIO, alturaRampa, type DatosCruce } from '../config/cruce';
import { PARTIDA } from '../config/partida';
import { JUGADOR, VEHICULOS, type TipoVehiculo } from '../config/vehiculos';
import { crearAzar, type Azar } from './azar';
import { crearBloques, type Bloque } from './escenario';
import { Marcador } from './puntos';
import { avance, generarTrafico, type PlanVehiculo } from './trafico';
import { copiar, copiarQ, giroY, largo, punto, rotar, v3, type Q4, type V3 } from './vec';

export const DT = 1 / 120;
export const ID_JUGADOR = -1;

export type Fase = 'vista' | 'aproximacion' | 'choque' | 'final' | 'prueba';

export interface Mandos {
  acelerar: number;
  frenar: number;
  /** -1 izquierda, 1 derecha. */
  girar: number;
  frenoMano: boolean;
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
}

export type Evento =
  | { clase: 'impacto'; pos: V3; velocidad: number }
  | { clase: 'puntos'; id: number; tipo: TipoVehiculo; puntos: number; pos: V3 }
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
  readonly mandos: Mandos = { acelerar: 0, frenar: 0, girar: 0, frenoMano: false };
  readonly eventos: Evento[] = [];

  fase: Fase = 'vista';
  /** Segundos simulados desde que empezó la fase. */
  tiempoFase = 0;
  enSuelo = false;

  private readonly cola = new RAPIER.EventQueue(true);
  private readonly porCollider = new Map<number, Movil>();
  private readonly ruedas: RAPIER.Collider;
  private readonly chasis: RAPIER.Collider;
  private readonly rayo = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private readonly cruce: DatosCruce;
  private azar: Azar;
  private relojTrafico = 0;
  private tiempoCalma = 0;
  private conductorActivo = true;

  constructor(cruce: DatosCruce = CRUCE) {
    this.cruce = cruce;
    this.azar = crearAzar(cruce.semilla);
    this.mundo = new RAPIER.World({ x: 0, y: -ajustes.gravedad, z: 0 });
    this.mundo.timestep = DT;
    this.crearEscenario();
    generarTrafico(cruce).forEach((plan, id) => this.trafico.push(this.crearVehiculo(id, plan)));

    const { largo: l, ancho: a, alto: h } = JUGADOR;
    this.jugador = this.crearMovil(ID_JUGADOR, null, JUGADOR.color, ajustes.masaJugador, l, a, h, null);
    this.jugador.cuerpo.enableCcd(true);
    const hueco = 0.28;
    this.chasis = this.agregarCaja(this.jugador, a / 2, (h - hueco) / 2, l / 2, hueco / 2, ajustes.masaJugador);
    // Bajo el auto: solo choca cuando ya está destrozado y no lo sostienen las ruedas.
    this.ruedas = this.agregarCaja(this.jugador, a / 2 - 0.1, hueco / 2, l / 2 - 0.3, -h / 2 + hueco / 2, 1);
    this.reiniciar('vista');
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
      esperaGolpe: 0, esperaVuelo: 0,
    };
  }

  private agregarCaja(m: Movil, hx: number, hy: number, hz: number, y: number, masa: number): RAPIER.Collider {
    const c = this.mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(0, y, 0)
        .setMass(masa)
        .setFriction(ajustes.friccionVehiculo)
        .setRestitution(ajustes.rebote)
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
    this.conductorActivo = true;
    for (const m of this.trafico) {
      m.cuerpo.setEnabled(true);
      m.estado = 'ruta';
      m.cuerpo.setGravityScale(0, true);
      m.cuerpo.setLinearDamping(0);
      this.ponerEnRuta(m);
    }
    const j = this.jugador;
    j.estado = 'ruta';
    j.cuerpo.setLinearDamping(0.02);
    j.masa = ajustes.masaJugador;
    this.chasis.setMass(ajustes.masaJugador);
    this.ruedas.setEnabled(false);
    const { x, z } = ESCENARIO.salida;
    this.colocar(j, v3(x, alturaRampa(z) + JUGADOR.alto / 2, z), giroY(0), v3());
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

  /** Lanza los 40 vehículos unos contra otros, para medir el rendimiento en el peor caso. */
  iniciarPrueba(): void {
    this.reiniciar();
    this.fase = 'prueba';
    this.ruedas.setEnabled(true);
    this.conductorActivo = false;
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

    if (this.fase === 'aproximacion') this.manejar();
    else if (this.fase === 'vista') this.detenido();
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
    if (cambio > 2.2 && m.esperaGolpe <= 0) {
      m.esperaGolpe = 0.12;
      this.eventos.push({ clase: 'golpe', id: m.id, pos: { ...m.pos }, vel: { ...v }, cambio, masa: m.masa, color: m.color });
    }
    if (m.id === ID_JUGADOR && this.fase === 'aproximacion' && (cambio > PARTIDA.golpeMuro || m.pos.y < -3)) {
      this.primerImpacto(cambio);
    }
    if (m.id !== ID_JUGADOR && m.estado === 'golpeado' && (m.pos.y < -3 || Math.abs(m.pos.x) > 220 || Math.abs(m.pos.z) > 260)) {
      this.retirar(m);
    }
  }

  private retirar(m: Movil): void {
    m.estado = 'fuera';
    m.cuerpo.setEnabled(false);
  }

  private soltar(m: Movil): void {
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
    for (const m of [a, b]) {
      if (m.id === ID_JUGADOR) continue;
      this.soltar(m);
      if (this.fase !== 'choque') continue;
      const puntos = this.marcador.golpear(m.id, m.tipo!);
      if (puntos > 0) this.eventos.push({ clase: 'puntos', id: m.id, tipo: m.tipo!, puntos, pos: { ...m.pos } });
    }
    this.volar(a, b, relativa);
    this.volar(b, a, relativa);
  }

  /** Exageración de cine: a mayor velocidad y peso del otro, más alto sale y más gira. */
  private volar(m: Movil, otro: Movil, relativa: number): void {
    const exceso = relativa - ajustes.umbralVuelo;
    if (exceso <= 0 || m.esperaVuelo > 0) return;
    m.esperaVuelo = 0.5;
    const reparto = (2 * otro.masa) / (m.masa + otro.masa);
    const v = m.cuerpo.linvel();
    const subida = Math.min(ajustes.vueloMax, ajustes.impulsoVuelo * exceso * reparto);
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
    this.jugador.estado = 'golpeado';
    this.jugador.cuerpo.setLinearDamping(ajustes.arrastreJugador);
    this.ruedas.setEnabled(true);
    this.eventos.push({ clase: 'impacto', pos: { ...this.jugador.pos }, velocidad });
  }

  private reglas(): void {
    if (this.fase === 'aproximacion' && this.tiempoFase > PARTIDA.limiteAproximacion) this.terminar('sinImpacto');
    if (this.fase !== 'choque') return;
    this.tiempoCalma = this.todoQuieto() ? this.tiempoCalma + DT : 0;
    if (this.tiempoCalma >= PARTIDA.calma) this.terminar('calma');
    else if (this.tiempoFase >= PARTIDA.limiteChoque) this.terminar('tiempo');
  }

  private terminar(motivo: 'calma' | 'tiempo' | 'sinImpacto'): void {
    this.fase = 'final';
    this.tiempoFase = 0;
    this.eventos.push({ clase: 'fin', motivo });
  }

  private todoQuieto(): boolean {
    if (this.seMueve(this.jugador)) return false;
    // Fallé a todos: no hay carambola que esperar.
    if (this.marcador.vehiculos === 0) return true;
    for (const m of this.trafico) {
      if (m.estado === 'golpeado' && this.seMueve(m)) return false;
      // Si aún viene alguien hacia el cruce, puede haber otro golpe.
      if (m.estado === 'ruta' && m.avance > -75 && m.avance < 10) return false;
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
    const masa = ajustes.masaJugador / 4;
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

  private manejar(): void {
    const j = this.jugador;
    const tocan = this.suspension();
    this.enSuelo = tocan >= 2;
    if (!this.enSuelo || !this.conductorActivo) return;

    const { acelerar, frenar, girar, frenoMano } = this.mandos;
    const frente = rotar(j.rot, v3(0, 0, -1));
    const derecha = rotar(j.rot, v3(1, 0, 0));
    const arriba = rotar(j.rot, v3(0, 1, 0));
    const v = j.cuerpo.linvel();
    const vf = punto(v, frente);
    const vl = punto(v, derecha);

    let a = 0;
    if (acelerar > 0) a += acelerar * (vf < 0 ? ajustes.frenado : ajustes.aceleracion * Math.max(0, 1 - (vf / ajustes.velocidadMax) ** 3));
    if (frenar > 0) a -= vf > 1 ? frenar * ajustes.frenado : frenar * 8 * Math.max(0, 1 + vf / 12);
    if (frenoMano) a -= Math.sign(vf) * Math.min(Math.abs(vf) / DT, 9);
    if (acelerar === 0 && frenar === 0) a -= vf * 0.25;

    const agarre = frenoMano ? ajustes.agarreFrenoMano : ajustes.agarre;
    const dl = -vl * Math.min(1, agarre * DT);
    const df = a * DT;
    j.cuerpo.setLinvel({
      x: v.x + frente.x * df + derecha.x * dl,
      y: v.y + frente.y * df + derecha.y * dl,
      z: v.z + frente.z * df + derecha.z * dl,
    }, true);

    // Gira menos cuanto más rápido va, para que sea controlable.
    const rapido = Math.min(1, Math.abs(vf) / ajustes.velocidadMax);
    const objetivo = -girar * ajustes.giro * Math.min(1, Math.abs(vf) / 7) * (1 - 0.62 * rapido) * (vf < -0.5 ? -1 : 1) * (frenoMano ? 1.6 : 1);
    const w = j.cuerpo.angvel();
    const dw = (objetivo - punto(w, arriba)) * Math.min(1, 10 * DT);
    j.cuerpo.setAngvel({ x: w.x + arriba.x * dw, y: w.y + arriba.y * dw, z: w.z + arriba.z * dw }, true);
  }
}
