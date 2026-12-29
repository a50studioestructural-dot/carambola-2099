import * as THREE from 'three';
import { AUTOS } from '../config/autos';
import { NOMBRE_MEDALLA } from '../config/progreso';
import { PUNTUACION } from '../config/puntuacion';
import type { Partida } from '../guardado/guardado';
import type { Resultado } from '../guardado/progreso';
import type { Simulacion } from '../sim/simulacion';
import type { V3 } from '../sim/vec';
import { CONSEJOS, type Consejo } from './consejos';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export const numero = (n: number): string => Math.round(n).toLocaleString('es-MX');

/** Mantiene un letrero dentro de la pantalla. */
const dentro = (x: number, margen: number): number => Math.min(1 - margen, Math.max(margen, x));

interface Letrero { el: HTMLElement; pos: THREE.Vector3; vida: number }

/** Todo lo que se escribe sobre la imagen del juego. */
export class Hud {
  private readonly letreros: Letrero[] = [];
  private siguiente = 0;
  private mostrado = 0;
  private readonly v = new THREE.Vector3();
  private readonly velocidad = $('velocidad');
  private readonly puntos = $('puntos');
  private readonly tablero = $('tablero');
  private readonly tacometro = $('tacometro');
  private readonly aviso = $('aviso');
  private readonly barras = Object.fromEntries((['explosion', 'nitro'] as const).map((b) => [b, { caja: $(b), nivel: $(`${b}-nivel`) }]));
  private readonly combo = $('combo');
  private readonly mult = $('mult');
  private readonly comboNivel = $('combo-nivel');

  constructor() {
    const capa = $('letreros');
    for (let i = 0; i < 6; i++) {
      const el = document.createElement('div');
      el.className = 'letrero';
      capa.append(el);
      this.letreros.push({ el, pos: new THREE.Vector3(), vida: 0 });
    }
  }

  pantalla(cual: 'inicio' | 'pausa' | 'final' | 'garaje' | null): void {
    for (const p of ['inicio', 'pausa', 'final', 'garaje']) $(p).hidden = p !== cual;
    $('marcador').hidden = cual !== null && cual !== 'pausa';
  }

  avisar(cual: Consejo | null): void {
    const texto = cual ? CONSEJOS[cual].texto : '';
    if (this.aviso.textContent === texto) return;
    this.aviso.textContent = texto;
    // Toma el color de su barra, para relacionarlos sin más letreros.
    this.aviso.className = cual ?? '';
  }

  limpiar(): void {
    this.mostrado = 0;
    for (const l of this.letreros) { l.vida = 0; l.el.style.opacity = '0'; }
  }

  private llenar(cual: 'explosion' | 'nitro', cuanto: number, visible: boolean): void {
    const b = this.barras[cual]!;
    b.caja.hidden = !visible;
    b.caja.classList.toggle('llena', cuanto >= 1);
    b.nivel.style.transform = `scaleX(${cuanto})`;
  }

  sumar(pos: V3, puntos: number, nota = '', grande = puntos >= 2000): void {
    const l = this.letreros[this.siguiente]!;
    this.siguiente = (this.siguiente + 1) % this.letreros.length;
    l.pos.set(pos.x, pos.y + 2, pos.z);
    l.vida = 1.3;
    l.el.textContent = nota ? `${nota} +${numero(puntos)}` : `+${numero(puntos)}`;
    l.el.classList.toggle('grande', grande);
    l.el.style.color = '';
  }

  /** Letrero de un bonus, con su color. */
  gritar(pos: V3, texto: string, color: number): void {
    // Si hay otro recién puesto, este sale más arriba para no encimarse.
    const otros = this.letreros.filter((x) => x.vida > 1.3).length;
    const l = this.letreros[this.siguiente]!;
    this.sumar({ x: pos.x, y: pos.y + otros * 3, z: pos.z }, 0, '', true);
    l.vida = 2;
    l.el.textContent = texto;
    l.el.style.color = `#${color.toString(16).padStart(6, '0')}`;
  }

  actualizar(dt: number, sim: Simulacion, camara: THREE.Camera, ancho: number, alto: number): void {
    this.velocidad.textContent = String(Math.round(sim.velocidadJugador * 3.6));
    const choque = sim.fase === 'choque';
    this.llenar('explosion', sim.carga, choque);
    this.llenar('nitro', sim.nitro, choque || sim.fase === 'aproximacion');
    // Cada momento muestra solo lo que sirve: velocidad al llegar, puntos al chocar.
    this.tacometro.hidden = sim.fase !== 'aproximacion';
    this.tablero.hidden = !choque;
    const { combo } = sim.marcador;
    this.combo.hidden = combo.multiplicador <= 1;
    this.mult.textContent = `x${combo.multiplicador.toFixed(1)}`;
    this.comboNivel.style.transform = `scaleX(${combo.resta / PUNTUACION.combo.ventana})`;
    this.mostrado += (sim.marcador.total - this.mostrado) * (1 - Math.exp(-9 * dt));
    if (Math.abs(sim.marcador.total - this.mostrado) < 5) this.mostrado = sim.marcador.total;
    this.puntos.textContent = numero(this.mostrado);
    for (const l of this.letreros) {
      if (l.vida <= 0) continue;
      l.vida -= dt;
      l.pos.y += dt * 2.2;
      this.v.copy(l.pos).project(camara);
      const visible = l.vida > 0 && this.v.z < 1 && Math.abs(this.v.x) < 1.15 && Math.abs(this.v.y) < 0.95;
      l.el.style.opacity = visible ? String(Math.min(1, l.vida * 2.5)) : '0';
      if (visible) l.el.style.transform = `translate(${dentro((this.v.x + 1) / 2, 0.13) * ancho}px, ${((1 - this.v.y) / 2) * alto}px) translate(-50%, -50%)`;
    }
  }

  inicio(p: Partida): void {
    const c = p.cruces.avenidas;
    $('inicio-avance').textContent = c ? `Récord ${numero(c.mejor)}${c.medalla ? `, medalla de ${NOMBRE_MEDALLA[c.medalla].toLowerCase()}` : ''}. ${numero(p.creditos)} créditos` : '';
  }

  resultado(sim: Simulacion, sinImpacto: boolean, r: Resultado): void {
    const m = sim.marcador;
    const n = m.vehiculos;
    const filas: [string, string, string][] = [];
    if (n > 0) filas.push(['Vehículos', '', numero(m.base)]);
    if (m.objetos > 0) filas.push(['Cosas rotas', String(m.objetos), numero(m.puntosObjetos)]);
    if (m.bonos > 0) filas.push(['Carambolas', m.carambolaMayor > 1 ? `la mayor, de ${m.carambolaMayor}` : '', numero(m.bonos)]);
    if (m.acciones > 0) filas.push(['Vuelos, pipas y bonus', '', numero(m.acciones)]);
    if (m.total > 0) filas.push(['Multiplicador', '', `x${m.combo.multiplicador.toFixed(1)}`]);
    $('final-titulo').textContent = sinImpacto ? 'Se acabó el tiempo' : n === 0 ? 'No le diste a nadie' : `${n} ${n === 1 ? 'vehículo destrozado' : 'vehículos destrozados'}`;
    $('final-total').textContent = numero(m.total);

    const medalla = $('final-medalla');
    medalla.className = r.medalla ?? '';
    medalla.replaceChildren([r.medalla ? `Medalla de ${NOMBRE_MEDALLA[r.medalla].toLowerCase()}${r.medallaNueva ? ', nueva' : ''}` : '', r.record && n > 0 ? 'récord' : ''].filter(Boolean).join(', ').replace(/^r/, 'R'));
    if (r.meta) {
      const meta = document.createElement('small');
      meta.textContent = `${NOMBRE_MEDALLA[r.meta.medalla]} a los ${numero(r.meta.puntos)}`;
      medalla.append(meta);
    }
    $('final-creditos').textContent = `+${numero(r.creditos)} créditos`;
    $('final-premio').textContent = r.autosNuevos.length ? `Ganaste: ${r.autosNuevos.map((a) => AUTOS[a].nombre).join(' y ')}` : '';
    $('final-desglose').replaceChildren(
      ...filas.map((f) => {
        const tr = document.createElement('tr');
        for (const t of f) {
          const td = document.createElement('td');
          td.textContent = t;
          tr.append(td);
        }
        return tr;
      }),
    );
  }
}
