import './estilo.css';
import * as THREE from 'three';
import { Sonido } from './audio/sonido';
import { ajustes } from './config/ajustes';
import { PARTIDA } from './config/partida';
import { Camara } from './render/camara';
import { Escena } from './render/escena';
import { DT, ID_JUGADOR, Simulacion, iniciarFisica } from './sim/simulacion';
import { Entrada } from './ui/entrada';
import { Hud } from './ui/hud';
import { Panel } from './ui/panel';

type Estado = 'menu' | 'jugando' | 'pausa';

/** Velocidad del tiempo según los segundos reales desde el primer impacto. */
export function camaraLenta(t: number): number {
  const { camaraLentaVelocidad: v, camaraLentaDuracion: d, camaraLentaSalida: s } = ajustes;
  if (t < d) return v;
  if (t < d + s) {
    const k = (t - d) / s;
    return v + (1 - v) * k * k;
  }
  return 1;
}

async function arrancar(): Promise<void> {
  await iniciarFisica();
  const lienzo = document.getElementById('juego') as HTMLCanvasElement;
  const sim = new Simulacion();
  const escena = new Escena(lienzo, sim);
  const camara = new Camara();
  const sonido = new Sonido();
  const hud = new Hud();
  const entrada = new Entrada();
  let estado: Estado = 'menu';
  let desdeImpacto = Infinity;
  let acumulado = 0;
  let anterior = performance.now();
  const lado = new THREE.Vector3();
  const hacia = new THREE.Vector3();

  const panel = new Panel(escena.renderer, sim, () => {
    sonido.activar();
    hud.pantalla(null);
    hud.limpiar();
    escena.particulas.limpiar();
    desdeImpacto = Infinity;
    sim.iniciarPrueba();
    estado = 'jugando';
  });

  function capturarMouse(): void {
    // Puede fallar si se pide muy pronto después de Esc; el siguiente clic lo reintenta.
    try {
      void Promise.resolve(lienzo.requestPointerLock()).catch(() => undefined);
    } catch { /* el juego funciona igual sin capturar el mouse */ }
  }

  function empezar(fase: 'vista' | 'aproximacion'): void {
    sonido.activar();
    capturarMouse();
    sim.reiniciar(fase);
    camara.cortar();
    escena.particulas.limpiar();
    hud.limpiar();
    hud.pantalla(null);
    desdeImpacto = Infinity;
    acumulado = 0;
    estado = 'jugando';
  }

  function pausar(): void {
    if (estado !== 'jugando' || sim.fase === 'final' || sim.fase === 'prueba') return;
    estado = 'pausa';
    sonido.pausar();
    hud.pantalla('pausa');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function continuar(): void {
    if (estado !== 'pausa') return;
    estado = 'jugando';
    sonido.activar();
    hud.pantalla(null);
    capturarMouse();
  }

  document.getElementById('jugar')!.addEventListener('click', () => empezar('vista'));
  document.getElementById('continuar')!.addEventListener('click', continuar);
  document.getElementById('reiniciar')!.addEventListener('click', () => empezar('aproximacion'));
  document.getElementById('reintentar')!.addEventListener('click', () => empezar('aproximacion'));

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) pausar();
  });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === lienzo) camara.moverMouse(e.movementX, e.movementY);
  });
  lienzo.addEventListener('mousedown', () => {
    if (estado !== 'jugando' || sim.fase === 'prueba') return;
    if (!document.pointerLockElement) capturarMouse();
    if (sim.fase === 'vista') empezar('aproximacion');
  });
  window.addEventListener('blur', pausar);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') {
      e.preventDefault();
      panel.alternar();
      return;
    }
    if (e.repeat || sim.fase === 'prueba') return;
    if (e.code === 'Escape') {
      if (estado === 'pausa') continuar();
      else pausar();
    } else if (e.code === 'KeyR' && estado !== 'menu') {
      empezar('aproximacion');
    } else if (estado === 'jugando' && sim.fase === 'vista' && ['KeyW', 'ArrowUp', 'Space', 'Enter'].includes(e.code)) {
      empezar('aproximacion');
    }
  });

  function medir(): void {
    escena.medir(window.innerWidth, window.innerHeight);
    camara.cam.aspect = window.innerWidth / window.innerHeight;
    camara.cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', medir);
  medir();

  function atenderEventos(tiempo: number): void {
    for (const e of sim.eventos) {
      if (e.clase === 'impacto') {
        desdeImpacto = 0;
        camara.sacudir(1);
      } else if (e.clase === 'puntos') {
        hud.sumar(e.pos, e.puntos);
        camara.atender(e.pos.x, e.pos.z);
      } else if (e.clase === 'fin') {
        hud.resultado(sim, e.motivo === 'sinImpacto');
        hud.pantalla('final');
        if (document.pointerLockElement) document.exitPointerLock();
      } else {
        const fuerza = Math.min(1, e.cambio / 26);
        const distancia = camara.cam.position.distanceTo(hacia.set(e.pos.x, e.pos.y, e.pos.z));
        hacia.sub(camara.cam.position).normalize();
        lado.set(1, 0, 0).applyQuaternion(camara.cam.quaternion);
        const peso = Math.min(1, e.masa / 14000);
        sonido.golpe(fuerza, peso, distancia, hacia.dot(lado), tiempo);
        // Los pesados mueven la cámara aunque cambien poco de velocidad.
        const empuje = Math.min(1, fuerza * (0.5 + peso * 2.2));
        camara.sacudir((empuje * (e.id === ID_JUGADOR ? 0.75 : 0.45) * 22) / (22 + distancia));
        if (e.cambio > 3.5) escena.particulas.golpe(e.pos, e.vel, fuerza, e.color);
      }
    }
    sim.eventos.length = 0;
  }

  function textoAviso(): string {
    if (estado !== 'jugando') return '';
    if (sim.fase === 'vista') return 'Mira el tráfico. Pulsa W para arrancar';
    if (sim.fase === 'aproximacion' && sim.tiempoFase < 3) return 'Estréllate contra el tráfico del cruce';
    if (sim.fase === 'prueba') return 'Prueba de 40 vehículos';
    return '';
  }

  let manual = false;
  function ciclo(ahora: number): void {
    if (manual) return;
    requestAnimationFrame(ciclo);
    cuadro(ahora);
  }

  function cuadro(ahora: number, dibujar = true): void {
    const real = ahora - anterior;
    anterior = ahora;
    const dt = Math.min(0.1, real / 1000);
    const corre = estado !== 'pausa';

    const t0 = performance.now();
    let tiempo = 1;
    if (corre) {
      entrada.leer(sim.mandos);
      desdeImpacto += dt;
      if (sim.fase === 'choque') tiempo = camaraLenta(desdeImpacto);
      acumulado += dt * tiempo;
      while (acumulado >= DT) {
        sim.paso();
        acumulado -= DT;
      }
      atenderEventos(tiempo);
      if (estado === 'menu' && sim.tiempoFase > 60) sim.reiniciar('vista');
      if (estado === 'jugando' && sim.fase === 'vista' && sim.tiempoFase > PARTIDA.vistaPrevia) empezar('aproximacion');
    }
    const t1 = performance.now();

    if (corre) {
      escena.actualizar(acumulado / DT);
      escena.particulas.actualizar(dt * tiempo, ajustes.gravedad);
      camara.actualizar(dt, sim, escena.posJugador, escena.rotJugador);
      if (sim.fase === 'vista' || sim.fase === 'prueba') escena.enfocarSombras(0, 0);
      else escena.enfocarSombras(escena.posJugador.x, escena.posJugador.z - 18);
      hud.actualizar(dt, sim, camara.cam, window.innerWidth, window.innerHeight);
      hud.avisar(textoAviso());
    }
    if (!dibujar) return;
    panel.gpu.empezar();
    escena.renderer.render(escena.escena, camara.cam);
    panel.gpu.terminar();
    const t2 = performance.now();

    if (panel.registrar(real, t1 - t0, t2 - t1)) {
      sim.reiniciar('vista');
      escena.particulas.limpiar();
      estado = 'menu';
      hud.pantalla('inicio');
    }
  }

  hud.pantalla('inicio');
  document.getElementById('cargando')!.hidden = true;
  requestAnimationFrame(ciclo);

  // Solo para las pruebas automáticas en navegador.
  if (new URLSearchParams(location.search).has('prueba')) {
    /** Adelanta el juego sin esperar el reloj y dibuja solo el último cuadro. */
    const avanzar = (segundos: number): void => {
      manual = true;
      const n = Math.max(1, Math.round(segundos * 60));
      for (let i = 1; i <= n; i++) cuadro(anterior + 1000 / 60, i === n);
    };
    const reanudar = (): void => {
      manual = false;
      anterior = performance.now();
      requestAnimationFrame(ciclo);
    };
    Object.assign(window, { carambola: { sim, avanzar, reanudar } });
  }
}

arrancar().catch((error: unknown) => {
  console.error(error);
  document.getElementById('cargando')!.textContent =
    'El juego no pudo iniciar. Actualiza tu navegador y revisa que la aceleración por hardware esté activada.';
});
