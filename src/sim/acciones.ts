import { ajustes } from '../config/ajustes';
import { ACCIONES } from '../config/acciones';
import type { IdAuto } from '../config/autos';
import { DT, ID_NADIE, type Movil, type Simulacion } from './simulacion';
import { giroY, v3, type V3 } from './vec';

type Pos = { x: number; z: number };
const lejos = (a: Pos, b: Pos): number => Math.hypot(a.x - b.x, a.z - b.z);

/** La acción propia de cada auto. Empieza al detonar y dura unos segundos. */
export class Acciones {
  /** Auto cuya acción está en curso. */
  actual: IdAuto | null = null;
  tiempo = 0;
  /** Vehículos que el Ejecutivo tiene bajo control. */
  hackeados: Movil[] = [];
  private readonly sim: Simulacion;
  private dir: Pos = { x: 0, z: -1 };
  private rayo: { desde: V3; saltos: number; espera: number } | null = null;
  private bala: { m: Movil; resta: number } | null = null;
  private rocas: { resta: number; pos: V3 }[] = [];
  private cayendo = false;
  private readonly tocados = new Set<number>();

  constructor(sim: Simulacion) {
    this.sim = sim;
  }

  get activa(): boolean {
    return this.actual !== null;
  }

  /** Mi auto va por el piso, sin saltar ni dar vueltas. */
  get rasante(): boolean {
    return this.actual === 'tractor' || this.actual === 'bravio';
  }

  cancelar(): void {
    this.actual = null;
    this.hackeados = [];
    this.rayo = null;
    this.bala = null;
    this.rocas = [];
    this.cayendo = false;
    this.tocados.clear();
    this.sim.atravesar(false);
  }

  empezar(): void {
    this.cancelar();
    const { sim } = this;
    const j = sim.jugador;
    this.actual = sim.idAuto;
    this.tiempo = 0;
    this.dir = sim.direccionMando() ?? { x: -Math.sin(sim.rumboCamara), z: -Math.cos(sim.rumboCamara) };
    sim.eventos.push({ clase: 'accionAuto', cual: sim.idAuto, pos: { ...j.pos } });
    if (this.rasante) sim.atravesar(true);
    else if (this.actual === 'relampago') this.rayo = { desde: { ...j.pos }, saltos: 0, espera: 0.05 };
    else if (this.actual === 'ejecutivo') {
      const { autos, minimo, alcance } = ACCIONES.ejecutivo;
      this.hackeados = this.sanos(j.pos, alcance).filter((m) => lejos(m.pos, j.pos) > minimo).slice(0, autos);
      for (const m of this.hackeados) this.tomar(m);
    } else if (this.actual === 'rino') this.cornear();
    else if (this.actual === 'volcan') this.erupcion();
  }

  paso(): void {
    if (!this.actual) return;
    this.tiempo += DT;
    if (!this[this.actual]()) this.cancelar();
  }

  // Cada función avanza su acción y devuelve false al terminar.

  private relampago(): boolean {
    const r = this.rayo!;
    r.espera -= DT;
    if (r.espera > 0) return true;
    const { saltos, alcance, entre } = ACCIONES.relampago;
    const m = this.sanos(r.desde, alcance)[0];
    if (!m || r.saltos >= saltos) return false;
    this.sim.eventos.push({ clase: 'rayo', desde: r.desde, hasta: { ...m.pos } });
    this.volarlo(m);
    this.rayo = { desde: { ...m.pos }, saltos: r.saltos + 1, espera: entre };
    return true;
  }

  private tractor(): boolean {
    const a = ACCIONES.tractor;
    const { sim } = this;
    const mando = sim.direccionMando();
    if (mando) {
      // Gira como máquina pesada, no de golpe.
      const k = 3.4 * DT;
      const x = this.dir.x + (mando.x - this.dir.x) * k;
      const z = this.dir.z + (mando.z - this.dir.z) * k;
      const l = Math.hypot(x, z);
      if (l > 0.05) this.dir = { x: x / l, z: z / l };
    }
    this.rodar(a.velocidad);
    this.barrer(a.frente, a.ancho, a.velocidad * 0.55, a.avienta, a.sube, a.dano);
    return this.tiempo < a.dura;
  }

  private bravio(): boolean {
    const a = ACCIONES.bravio;
    const v = this.sim.jugador.cuerpo.linvel();
    // Si un edificio me detuvo, la bala termina ahí.
    if (this.tiempo > 0.05 && v.x * this.dir.x + v.z * this.dir.z < a.velocidad * 0.5) return false;
    this.rodar(a.velocidad);
    this.barrer(a.radio, a.radio, a.velocidad * 0.4, a.avienta, a.sube, a.dano);
    return this.tiempo < a.dura;
  }

  private ejecutivo(): boolean {
    const { velocidad, dura } = ACCIONES.ejecutivo;
    const j = this.sim.jugador;
    this.hackeados = this.hackeados.filter((m) => {
      if (m.estado === 'fuera' || m.explotado) return false;
      const dx = j.pos.x - m.pos.x;
      const dz = j.pos.z - m.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < m.medio.z + 2 || this.tiempo > dura) {
        this.volarlo(m);
        return false;
      }
      const v = m.cuerpo.linvel();
      m.cuerpo.setLinvel({ x: (dx / d) * velocidad, y: Math.min(v.y, 3), z: (dz / d) * velocidad }, true);
      if (m.pos.y < m.medio.y + 1.5) {
        m.cuerpo.setRotation(giroY(Math.atan2(-dx, -dz)), true);
        m.cuerpo.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      return true;
    });
    return this.hackeados.length > 0;
  }

  private rino(): boolean {
    const b = this.bala;
    if (!b) return false;
    b.resta -= DT;
    if (b.resta > 0 && b.m.estado !== 'fuera') return true;
    if (b.m.estado !== 'fuera') {
      this.volarlo(b.m);
      this.estallar(b.m.pos, ACCIONES.rino.tamano);
    }
    return false;
  }

  private centella(): boolean {
    const a = ACCIONES.centella;
    const { sim } = this;
    const j = sim.jugador;
    const v = j.cuerpo.linvel();
    if (!this.cayendo) {
      const mando = sim.direccionMando();
      const k = Math.min(1, 6 * DT);
      const x = v.x + ((mando?.x ?? 0) * a.velocidad - v.x) * k;
      const z = v.z + ((mando?.z ?? 0) * a.velocidad - v.z) * k;
      const y = this.tiempo < DT * 1.5 ? a.sube : v.y + ajustes.gravedad * 0.35 * DT;
      j.cuerpo.setLinvel({ x, y, z }, true);
      if (this.tiempo < a.planeo) return true;
      this.cayendo = true;
      j.cuerpo.setLinvel({ x: x * 0.35, y: -a.caida, z: z * 0.35 }, true);
      return true;
    }
    // Toca el piso o algo que lo frenó.
    if (v.y < -a.caida * 0.6 && j.pos.y > j.medio.y + 0.6) return true;
    this.estallar(j.pos, a.tamano);
    return false;
  }

  private volcan(): boolean {
    for (const r of this.rocas) if ((r.resta -= DT) <= 0) this.estallar(r.pos, ACCIONES.volcan.tamano);
    this.rocas = this.rocas.filter((r) => r.resta > 0);
    return this.rocas.length > 0;
  }

  private titan(): boolean {
    const a = ACCIONES.titan;
    const { sim } = this;
    if (this.tiempo <= DT * 1.5) this.rayo = { desde: { ...sim.jugador.pos }, saltos: 0, espera: 0 };
    const centro = this.rayo!.desde;
    const radio = this.tiempo * a.velocidad;
    for (const m of sim.trafico) {
      if (m.estado === 'fuera' || this.tocados.has(m.id) || lejos(m.pos, centro) > radio) continue;
      this.tocados.add(m.id);
      // Solo sacude lo que está sobre el piso.
      if (m.pos.y > m.medio.y + 2) continue;
      this.tomar(m);
      const v = m.cuerpo.linvel();
      const al = () => (sim.azar() - 0.5) * 2;
      const f = Math.min(1.1, Math.max(0.6, 3000 / m.masa));
      m.cuerpo.setLinvel({ x: v.x * 0.6, y: a.sube * f, z: v.z * 0.6 }, true);
      m.cuerpo.setAngvel({ x: (al() * 5) / m.medio.z, y: al(), z: al() * 2 * f }, true);
      sim.sumarDano(m, a.dano, 0.6);
    }
    sim.romperCerca(centro, Math.min(radio, a.alcance), 1);
    return radio < a.alcance;
  }

  // ---------------------------------------------------------------- piezas comunes

  /** Vehículos sin explotar, del más cercano al más lejano. */
  private sanos(p: Pos, alcance: number): Movil[] {
    return this.sim.trafico
      .filter((m) => m.estado !== 'fuera' && !m.explotado && lejos(m.pos, p) < alcance)
      .sort((a, b) => lejos(a.pos, p) - lejos(b.pos, p));
  }

  /** Lo saca de su carril y lo cuenta como mío. */
  private tomar(m: Movil, como: 'directo' | 'detonado' = 'detonado'): void {
    this.sim.soltar(m);
    this.sim.contar(m, 1, como);
  }

  private volarlo(m: Movil): void {
    this.tomar(m);
    if (!m.explotado) this.sim.explotar(m);
  }

  private estallar(p: V3, tamano: number): void {
    const { sim } = this;
    const pos = { ...p };
    for (const m of sim.trafico) if (m.estado !== 'fuera' && lejos(m.pos, pos) < ajustes.explosionRadio * tamano * 0.8) this.tomar(m);
    sim.eventos.push({ clase: 'explosion', id: ID_NADIE, pos, tamano, color: 0x4a4038 });
    sim.explosiones++;
    sim.onda(pos, tamano, 1, null, 1.3, 1.2);
  }

  /** Mantiene mi auto derecho, sobre el piso y a velocidad fija hacia dir. */
  private rodar(velocidad: number): void {
    const j = this.sim.jugador;
    const v = j.cuerpo.linvel();
    j.cuerpo.setRotation(giroY(Math.atan2(-this.dir.x, -this.dir.z)), true);
    j.cuerpo.setAngvel({ x: 0, y: 0, z: 0 }, true);
    j.cuerpo.setLinvel({ x: this.dir.x * velocidad, y: Math.min(0, v.y) - 20 * DT, z: this.dir.z * velocidad }, true);
  }

  /** Avienta hacia los lados lo que queda en una franja frente a mi auto. Cuenta como golpe directo. */
  private barrer(frente: number, ancho: number, avanza: number, avienta: number, sube: number, dano: number): void {
    const { sim, dir } = this;
    const j = sim.jugador;
    for (const m of sim.trafico) {
      if (m.estado === 'fuera' || this.tocados.has(m.id) || Math.abs(m.pos.y - j.pos.y) > 4) continue;
      const dx = m.pos.x - j.pos.x;
      const dz = m.pos.z - j.pos.z;
      const f = dx * dir.x + dz * dir.z;
      const l = dx * -dir.z + dz * dir.x;
      // Los largos se alcanzan antes de llegar a su centro.
      const extra = Math.max(0, m.medio.z - 2.3) * 0.7;
      if (f < -2 - extra || f > frente + extra || Math.abs(l) > ancho + extra) continue;
      this.tocados.add(m.id);
      this.tomar(m, 'directo');
      const s = l >= 0 ? 1 : -1;
      const k = Math.min(1.15, Math.max(0.6, 3000 / m.masa));
      m.cuerpo.setLinvel({ x: (-dir.z * s * avienta + dir.x * avanza) * k, y: sube * k, z: (dir.x * s * avienta + dir.z * avanza) * k }, true);
      m.cuerpo.setAngvel({ x: (dir.z * 9) / m.medio.z, y: (s * 5) / m.medio.z, z: (-dir.x * 9) / m.medio.z }, true);
      sim.sumarDano(m, dano, 0.25);
      sim.eventos.push({ clase: 'golpe', id: m.id, pos: { ...m.pos }, vel: { ...m.cuerpo.linvel() }, cambio: 14, masa: m.masa, color: m.color });
    }
  }

  /** Lanza al más pesado que tenga cerca hacia donde hay más vehículos juntos. */
  private cornear(): void {
    const a = ACCIONES.rino;
    const { sim } = this;
    const m = this.sanos(sim.jugador.pos, a.alcance).sort((x, y) => y.masa - x.masa)[0];
    if (!m) return;
    const otros = this.sanos(m.pos, a.maximo).filter((o) => o !== m && lejos(o.pos, m.pos) > a.minimo);
    let blanco: Movil | null = null;
    let mejor = 0;
    for (const o of otros) {
      const n = otros.filter((x) => lejos(x.pos, o.pos) < a.vecindad).length;
      if (n > mejor) {
        mejor = n;
        blanco = o;
      }
    }
    const destino = blanco?.pos ?? v3(m.pos.x + this.dir.x * 30, 0, m.pos.z + this.dir.z * 30);
    const d = lejos(destino, m.pos);
    const t = 0.55 + d / a.rapidez;
    this.tomar(m);
    m.cuerpo.setLinvel({ x: (destino.x - m.pos.x) / t, y: (ajustes.gravedad * t) / 2, z: (destino.z - m.pos.z) / t }, true);
    m.cuerpo.setAngvel({ x: 2.5, y: 1.2, z: 1.8 }, true);
    // La mecha se apaga: explota al caer, no antes.
    m.mecha = -1;
    this.bala = { m, resta: t };
  }

  private erupcion(): void {
    const { rocas, alcance, primero, entre, vuelo } = ACCIONES.volcan;
    const { sim } = this;
    const j = sim.jugador;
    const blancos = this.sanos(j.pos, alcance);
    for (let i = 0; i < rocas; i++) {
      const espera = primero + i * entre;
      const t = espera + vuelo;
      const m = blancos.length ? blancos.splice(Math.floor(sim.azar() * blancos.length), 1)[0]! : null;
      const g = sim.azar() * Math.PI * 2;
      const r = 12 + sim.azar() * 22;
      // Apunta a donde va a estar el vehículo cuando caiga la roca.
      const pos = m ? v3(m.pos.x + m.velPrevia.x * (m.estado === 'ruta' ? t : t * 0.4), 0.8, m.pos.z + m.velPrevia.z * (m.estado === 'ruta' ? t : t * 0.4))
        : v3(j.pos.x + Math.cos(g) * r, 0.8, j.pos.z + Math.sin(g) * r);
      this.rocas.push({ resta: t, pos });
      sim.eventos.push({ clase: 'roca', desde: { ...j.pos }, hasta: pos, espera, dura: vuelo });
    }
  }
}
