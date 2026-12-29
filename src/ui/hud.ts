import * as THREE from 'three';
import { ajustes } from '../config/ajustes';
import { VEHICULOS } from '../config/vehiculos';
import type { Simulacion } from '../sim/simulacion';
import type { V3 } from '../sim/vec';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export const numero = (n: number): string => Math.round(n).toLocaleString('es-MX');

interface Letrero { el: HTMLElement; pos: THREE.Vector3; vida: number }

/** Todo lo que se escribe sobre la imagen del juego. */
export class Hud {
  private readonly letreros: Letrero[] = [];
  private siguiente = 0;
  private mostrado = 0;
  private readonly v = new THREE.Vector3();
  private readonly velocidad = $('velocidad');
  private readonly puntos = $('puntos');
  private readonly cuenta = $('cuenta');
  private readonly aviso = $('aviso');
  private readonly control = $('control');
  private readonly nivel = $('control-nivel');

  constructor() {
    const capa = $('letreros');
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'letrero';
      capa.append(el);
      this.letreros.push({ el, pos: new THREE.Vector3(), vida: 0 });
    }
  }

  pantalla(cual: 'inicio' | 'pausa' | 'final' | null): void {
    for (const p of ['inicio', 'pausa', 'final']) $(p).hidden = p !== cual;
    $('marcador').hidden = cual === 'inicio' || cual === 'final';
  }

  avisar(texto: string): void {
    if (this.aviso.textContent === texto) return;
    this.aviso.textContent = texto;
    this.aviso.classList.toggle('turbo', texto === 'TURBO');
  }

  limpiar(): void {
    this.mostrado = 0;
    for (const l of this.letreros) { l.vida = 0; l.el.style.opacity = '0'; }
  }

  sumar(pos: V3, puntos: number): void {
    const l = this.letreros[this.siguiente]!;
    this.siguiente = (this.siguiente + 1) % this.letreros.length;
    l.pos.set(pos.x, pos.y + 2, pos.z);
    l.vida = 1.3;
    l.el.textContent = `+${numero(puntos)}`;
    l.el.classList.toggle('grande', puntos >= 2000);
  }

  actualizar(dt: number, sim: Simulacion, camara: THREE.Camera, ancho: number, alto: number): void {
    this.velocidad.textContent = String(Math.round(sim.velocidadJugador * 3.6));
    this.control.hidden = sim.fase !== 'choque';
    this.nivel.style.transform = `scaleX(${sim.control / ajustes.controlDuracion})`;
    this.mostrado += (sim.marcador.total - this.mostrado) * (1 - Math.exp(-9 * dt));
    if (Math.abs(sim.marcador.total - this.mostrado) < 5) this.mostrado = sim.marcador.total;
    this.puntos.textContent = numero(this.mostrado);
    const n = sim.marcador.vehiculos;
    this.cuenta.textContent = `${n} ${n === 1 ? 'vehículo' : 'vehículos'}`;
    for (const l of this.letreros) {
      if (l.vida <= 0) continue;
      l.vida -= dt;
      l.pos.y += dt * 2.2;
      this.v.copy(l.pos).project(camara);
      const visible = l.vida > 0 && this.v.z < 1;
      l.el.style.opacity = visible ? String(Math.min(1, l.vida * 2.5)) : '0';
      if (visible) l.el.style.transform = `translate(${((this.v.x + 1) / 2) * ancho}px, ${((1 - this.v.y) / 2) * alto}px) translate(-50%, -50%)`;
    }
  }

  resultado(sim: Simulacion, sinImpacto: boolean): void {
    const filas = sim.marcador.desglose();
    const n = sim.marcador.vehiculos;
    $('final-titulo').textContent = sinImpacto ? 'Se acabó el tiempo' : n === 0 ? 'No le diste a nadie' : `${n} ${n === 1 ? 'vehículo destrozado' : 'vehículos destrozados'}`;
    $('final-total').textContent = numero(sim.marcador.total);
    const tabla = $('final-desglose');
    tabla.replaceChildren(
      ...filas.map((f) => {
        const tr = document.createElement('tr');
        const d = VEHICULOS[f.tipo];
        for (const t of [f.cantidad === 1 ? d.nombre : d.plural, `${f.cantidad} × ${numero(d.puntos)}`, numero(f.puntos)]) {
          const td = document.createElement('td');
          td.textContent = t;
          tr.append(td);
        }
        return tr;
      }),
    );
  }
}
