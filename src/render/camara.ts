import * as THREE from 'three';
import { ajustes } from '../config/ajustes';
import type { Simulacion } from '../sim/simulacion';

/** Cámara que sigue al auto, se gira con el mouse y tiembla con los golpes. */
export class Camara {
  readonly cam = new THREE.PerspectiveCamera(62, 1, 0.3, 700);
  private readonly pos = new THREE.Vector3();
  private readonly mira = new THREE.Vector3();
  private readonly velMira = new THREE.Vector3();
  private rumbo = 0;
  private mouseX = 0;
  private mouseY = 0;
  private sinMouse = 9;
  private trauma = 0;
  private reloj = 0;
  private corte = true;
  /** Dónde está ocurriendo la carambola y cuánto la mira la cámara (0 a 1). */
  private readonly accion = new THREE.Vector3();
  private interes = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  moverMouse(dx: number, dy: number): void {
    this.mouseX -= dx * 0.0028;
    this.mouseY = THREE.MathUtils.clamp(this.mouseY + dy * 0.0022, -0.35, 0.95);
    this.sinMouse = 0;
  }

  sacudir(cantidad: number): void {
    this.trauma = Math.min(1, this.trauma + cantidad);
  }

  /** Avisa de un choque nuevo, para que la cámara no se pierda la acción. */
  atender(x: number, z: number): void {
    const c = THREE.MathUtils.clamp;
    this.accion.lerp(this.a.set(c(x, -20, 20), 0.5, c(z, -30, 20)), 0.3);
  }

  /** Salta a su lugar sin transición (al reiniciar). */
  cortar(): void {
    this.corte = true;
    this.trauma = 0;
    this.mouseX = this.mouseY = 0;
    this.accion.set(0, 0.5, 0);
    this.interes = 0;
  }

  actualizar(dt: number, sim: Simulacion, objetivo: THREE.Vector3, rot: THREE.Quaternion): void {
    this.reloj += dt;
    this.sinMouse += dt;
    if (sim.fase === 'vista' || sim.fase === 'prueba') {
      // Vaivén sobre la avenida, sin meterse entre los edificios.
      const a = Math.sin(this.reloj * 0.22) * 0.17;
      this.cam.position.set(Math.sin(a) * 60, 36, Math.cos(a) * 60);
      this.cam.lookAt(0, 0, 0);
      this.ajustarFov(55, 1);
      this.corte = true;
      return;
    }

    const manejando = sim.fase === 'aproximacion';
    if (manejando) {
      const f = this.a.set(0, 0, -1).applyQuaternion(rot);
      const r = Math.atan2(-f.x, -f.z);
      const d = Math.atan2(Math.sin(r - this.rumbo), Math.cos(r - this.rumbo));
      this.rumbo += this.corte ? d : d * (1 - Math.exp(-7 * dt));
      if (this.sinMouse > 1.1) {
        const k = Math.exp(-3.5 * dt);
        this.mouseX *= k;
        this.mouseY *= k;
      }
    }
    const rapidez = Math.min(1, sim.velocidadJugador / ajustes.velocidadMax);
    // Cuando mi auto ya casi no se mueve, la cámara voltea a ver la carambola.
    if (!manejando && (this.interes > 0 || (sim.velocidadJugador < 7 && sim.tiempoFase > 1))) {
      this.interes = Math.min(1, this.interes + dt / 1.4);
    }
    const i = this.interes * this.interes * (3 - 2 * this.interes);
    const lejos = manejando ? 6.6 + rapidez * 1.6 : 15 + 17 * i;
    const alto = (manejando ? 0.27 : 0.42 + 0.16 * i) + this.mouseY;
    const giro = this.rumbo + this.mouseX;

    // Tras el impacto la cámara persigue con más calma, para que se vea el vuelo.
    const k = this.corte ? 1 : 1 - Math.exp(-(manejando ? 22 : 6) * dt);
    this.b.copy(objetivo).lerp(this.accion, i * 0.88);
    this.b.y += manejando ? 1.1 : 0.6;
    this.mira.lerp(this.b, k);
    this.velMira.set(Math.sin(giro) * Math.cos(alto), Math.sin(alto), Math.cos(giro) * Math.cos(alto)).multiplyScalar(lejos);
    const libre = this.distancia(sim, this.mira, this.velMira);
    this.a.copy(this.mira).addScaledVector(this.velMira, libre);
    if (this.a.y < 0.7) this.a.y = 0.7;
    this.pos.lerp(this.a, this.corte ? 1 : 1 - Math.exp(-(manejando ? 16 : 4.5) * dt));
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.mira);
    this.ajustarFov(manejando ? 60 + rapidez * rapidez * 20 : 60, this.corte ? 1 : 1 - Math.exp(-5 * dt));
    this.corte = false;

    this.trauma = Math.max(0, this.trauma - dt * 1.3);
    const s = this.trauma * this.trauma * ajustes.sacudida;
    if (s > 0.0001) {
      const t = this.reloj * 34;
      this.cam.position.x += s * 0.55 * Math.sin(t * 1.1 + 1);
      this.cam.position.y += s * 0.55 * Math.sin(t * 1.37 + 4);
      this.cam.rotateZ(s * 0.05 * Math.sin(t * 0.93));
      this.cam.rotateX(s * 0.03 * Math.sin(t * 1.21 + 2));
    }
  }

  /** Fracción (0 a 1) del trayecto que está libre de edificios. */
  private distancia(sim: Simulacion, desde: THREE.Vector3, hacia: THREE.Vector3): number {
    const l = hacia.length();
    const d = { x: hacia.x / l, y: hacia.y / l, z: hacia.z / l };
    return Math.min(1, Math.max(0.12, (sim.distanciaLibre(desde, d, l + 0.5) - 0.5) / l));
  }

  private ajustarFov(fov: number, k: number): void {
    this.cam.fov += (fov - this.cam.fov) * k;
    this.cam.updateProjectionMatrix();
  }
}
