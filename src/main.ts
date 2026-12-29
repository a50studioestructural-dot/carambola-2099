import './estilo.css';
import * as THREE from 'three';
import { Sonido } from './audio/sonido';
import { ajustes } from './config/ajustes';
import { AUTOS, type IdAuto } from './config/autos';
import { OBJETOS } from './config/objetos';
import { PARTIDA } from './config/partida';
import { COLOR_BONUS } from './config/vehiculos';
import { cargar, guardar } from './guardado/guardado';
import { registrar } from './guardado/progreso';
import { Camara } from './render/camara';
import { Escena } from './render/escena';
import { Garaje } from './render/garaje';
import { DT, ID_JUGADOR, Simulacion, iniciarFisica } from './sim/simulacion';
import type { V3 } from './sim/vec';
import { Consejos, type Consejo } from './ui/consejos';
import { Entrada } from './ui/entrada';
import { MenuGaraje } from './ui/garaje';
import { Hud } from './ui/hud';
import { Panel } from './ui/panel';

/** Color con que se anuncia y se dibuja la acción de cada auto. */
const COLOR_ACCION: Record<IdAuto, number> = {
  relampago: 0x7fc4ff, tractor: 0x7dff6b, ejecutivo: 0x4dffc3, bravio: 0xffc13d, rino: 0xff8a3c, centella: 0x4fe3ff, volcan: 0xff6a2a, titan: 0xff5252,
};

type Estado = 'menu' | 'jugando' | 'pausa' | 'garaje';

/** Velocidad del tiempo según los segundos reales desde el primer impacto. */
export function camaraLenta(t: number): number {
  const { camaraLentaVelocidad: v, camaraLentaDuracion: d, camaraLentaSalida: s } = ajustes;
  // Un instante casi congelado hace que el golpe se sienta sólido.
  if (t < 0.07) return Math.min(v, 0.02);
  if (t < d) return v;
  if (t < d + s) {
    const k = (t - d) / s;
    return v + (1 - v) * k * k;
  }
  return 1;
}

/** Algunos navegadores bloquean el guardado; el juego sigue funcionando sin él. */
function guardado(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function arrancar(): Promise<void> {
  await iniciarFisica();
  const lienzo = document.getElementById('juego') as HTMLCanvasElement;
  const almacen = guardado();
  const partida = cargar(almacen);
  const sim = new Simulacion();
  sim.elegirAuto(partida.auto);
  const escena = new Escena(lienzo, sim);
  const camara = new Camara();
  const sonido = new Sonido();
  const hud = new Hud();
  const consejos = new Consejos(almacen);
  const entrada = new Entrada();
  let estado: Estado = 'menu';
  /** Cohetes y rocas en vuelo. */
  const cohetes: { desde: THREE.Vector3; objetivo: { pos: V3 }; t: number; dura: number; tamano: number }[] = [];
  const garaje = new Garaje(escena.reflejo);
  const menuGaraje = new MenuGaraje(partida, {
    ver: (id) => garaje.mostrar(id),
    usar: usarAuto,
    guardar: () => void guardar(almacen, partida),
  });
  let desdeImpacto = Infinity;
  let desdeDetonacion = Infinity;
  let conNitro = false;
  let reloj = 0;
  let siguienteEfecto = 0;
  let siguienteLlama = 0;
  let turnoLlama = 0;
  let mayorCarambola = 3;
  let acumulado = 0;
  let anterior = performance.now();
  const lado = new THREE.Vector3();
  const hacia = new THREE.Vector3();

  const panel = new Panel(escena.renderer, sim, () => {
    sonido.activar();
    hud.pantalla(null);
    hud.limpiar();
    escena.reparar();
    desdeImpacto = desdeDetonacion = Infinity;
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
    cohetes.length = 0;
    camara.cortar();
    escena.reparar();
    hud.limpiar();
    hud.pantalla(null);
    desdeImpacto = desdeDetonacion = Infinity;
    acumulado = 0;
    estado = 'jugando';
  }

  function usarAuto(id: IdAuto): void {
    sim.elegirAuto(id);
    escena.cambiarAuto(id);
  }

  function abrirGaraje(): void {
    estado = 'garaje';
    // El auto recién ganado, o el que se está usando.
    menuGaraje.abrir(partida.auto);
    hud.pantalla('garaje');
  }

  function abrirInicio(): void {
    sim.reiniciar('vista');
    escena.reparar();
    cohetes.length = 0;
    estado = 'menu';
    hud.inicio(partida);
    hud.pantalla('inicio');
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
  document.getElementById('abrir-garaje')!.addEventListener('click', abrirGaraje);
  document.getElementById('final-garaje')!.addEventListener('click', abrirGaraje);
  document.getElementById('garaje-jugar')!.addEventListener('click', () => empezar('vista'));
  document.getElementById('continuar')!.addEventListener('click', continuar);
  document.getElementById('reiniciar')!.addEventListener('click', () => empezar('aproximacion'));
  document.getElementById('reintentar')!.addEventListener('click', () => empezar('aproximacion'));

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) pausar();
  });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === lienzo) camara.moverMouse(e.movementX, e.movementY);
  });
  lienzo.addEventListener('mousedown', (e) => {
    if (estado !== 'jugando' || sim.fase === 'prueba') return;
    if (!document.pointerLockElement) capturarMouse();
    if (e.button !== 0) return;
    if (sim.fase === 'vista') empezar('aproximacion');
    else sim.detonar();
  });
  window.addEventListener('blur', pausar);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') {
      e.preventDefault();
      panel.alternar();
      return;
    }
    if (e.repeat || sim.fase === 'prueba') return;
    if (estado === 'garaje') {
      if (e.code === 'Escape') abrirInicio();
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') menuGaraje.pasar(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') menuGaraje.pasar(1);
      return;
    }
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

  /** Distancia a la cámara y lado (-1 a 1) por donde se oye un punto. */
  function ubicar(p: { x: number; y: number; z: number }): { distancia: number; donde: number } {
    const distancia = camara.cam.position.distanceTo(hacia.set(p.x, p.y, p.z));
    hacia.sub(camara.cam.position).normalize();
    lado.set(1, 0, 0).applyQuaternion(camara.cam.quaternion);
    return { distancia, donde: hacia.dot(lado) };
  }

  /** Dibuja los cohetes del pirotécnico en su arco hacia el blanco. */
  function volarCohetes(dt: number): void {
    for (let i = cohetes.length - 1; i >= 0; i--) {
      const c = cohetes[i]!;
      c.t += dt;
      if (c.t < 0) continue;
      const k = c.t / c.dura;
      if (k >= 1) {
        cohetes.splice(i, 1);
        continue;
      }
      hacia.set(c.objetivo.pos.x, c.objetivo.pos.y, c.objetivo.pos.z);
      lado.copy(c.desde).lerp(hacia, k);
      lado.y += Math.sin(k * Math.PI) * 13;
      escena.fuego.estela(lado, c.tamano);
    }
  }

  /** Lo que se ve mientras dura la acción de mi auto. */
  function animarAccion(dt: number): void {
    const { acciones, jugador } = sim;
    escena.rayos.actualizar(dt);
    if (!acciones.activa || (siguienteEfecto -= dt) > 0) return;
    siguienteEfecto = 0.03;
    const { actual } = acciones;
    if (actual === 'ejecutivo') {
      for (const m of acciones.hackeados) escena.rayos.lanzar(escena.posJugador, m.pos, COLOR_ACCION.ejecutivo, 0.07, 0.17, 0.3);
    } else if (actual === 'bravio' || actual === 'centella') {
      for (const s of [-0.6, 0, 0.6]) escena.fuego.estela(hacia.set(s, 0, jugador.medio.z).applyQuaternion(escena.rotJugador).add(escena.posJugador), 0.85);
    } else if (actual === 'tractor') {
      // Hoja de energía al frente, a lo ancho del arado.
      const { x, y } = hacia.set(-3.6, -0.3, -jugador.medio.z - 0.6).applyQuaternion(escena.rotJugador).add(escena.posJugador);
      const desde = { x, y, z: hacia.z };
      lado.set(3.6, -0.3, -jugador.medio.z - 0.6).applyQuaternion(escena.rotJugador).add(escena.posJugador);
      escena.rayos.lanzar(desde, lado, COLOR_ACCION.tractor, 0.08, 0.42, 0.25);
      escena.particulas.chispear(desde, jugador.velPrevia, 2);
      escena.particulas.chispear(lado, jugador.velPrevia, 2);
    } else if (actual === 'volcan' && acciones.tiempo < 0.9) {
      escena.fuego.llama(escena.posJugador, false);
    }
  }

  /** Fuego que sigue ardiendo en los quemados y llamas del escape con turbo. */
  function avivar(dt: number): void {
    siguienteLlama -= dt;
    if (siguienteLlama > 0) return;
    const chorro = (sim.turbo > 0 && sim.fase === 'aproximacion') || sim.nitroActivo;
    siguienteLlama = chorro ? 0.016 : 0.05;
    if (chorro) {
      for (const s of [-0.6, 0.6]) escena.fuego.llama(hacia.set(s, -0.2, sim.jugador.medio.z + 0.15).applyQuaternion(escena.rotJugador).add(escena.posJugador), true, sim.jugador.velPrevia);
      if ((turnoLlama = (turnoLlama + 1) % 3) > 0) return;
    }
    escena.particulas.cadaArdiente((p) => escena.fuego.estela(p));
    const quemados = sim.trafico.filter((m) => m.explotado && m.estado !== 'fuera');
    for (let i = 0; i < Math.min(3, quemados.length); i++) {
      const m = quemados[Math.floor(Math.random() * quemados.length)]!;
      escena.fuego.llama(hacia.set(m.pos.x, m.pos.y + m.medio.y * 0.6, m.pos.z), false);
    }
  }

  function atenderEventos(tiempo: number): void {
    for (const e of sim.eventos) {
      if (e.clase === 'impacto') {
        desdeImpacto = 0;
        mayorCarambola = 3;
        camara.sacudir(1);
        camara.empujar(-14);
      } else if (e.clase === 'turbo') {
        sonido.turbo();
        camara.sacudir(0.35);
        camara.empujar(8);
      } else if (e.clase === 'roce') {
        sonido.roce(e.fuerza, ubicar(e.pos).donde);
        escena.particulas.chispear(e.pos, e.vel, 4);
        camara.sacudir(0.05);
      } else if (e.clase === 'explosion') {
        const { distancia, donde } = ubicar(e.pos);
        sonido.explosion(e.tamano, distancia, donde, tiempo);
        escena.fuego.explotar(e.pos, e.tamano);
        escena.particulas.desarmar(e.pos, e.tamano, e.color);
        escena.quemar(e.id);
        camara.sacudir((0.85 * e.tamano * 40) / (40 + distancia));
      } else if (e.clase === 'puntos') {
        // Con decenas de choques a la vez, solo se anuncian los míos, los grandes y los récords de cadena.
        if (e.eslabon === 1 || e.puntos >= 2000 || e.eslabon > mayorCarambola) hud.sumar(e.pos, e.puntos, e.eslabon > mayorCarambola ? `Carambola de ${e.eslabon}` : '');
        mayorCarambola = Math.max(mayorCarambola, e.eslabon);
        camara.atender(e.pos.x, e.pos.z);
      } else if (e.clase === 'accion') {
        hud.sumar(e.pos, e.puntos, e.cual === 'pipa' ? 'Pipa' : `Vuelo de ${e.segundos.toFixed(1)} s`, true);
      } else if (e.clase === 'objeto') {
        const { alto, ancho, largo, color, entero } = OBJETOS[e.cual];
        const { distancia, donde } = ubicar(e.pos);
        const volumen = Math.min(1, (alto * ancho * largo) / 14);
        const conVidrio = e.cual === 'caseta' || e.cual === 'parada';
        sonido.golpe(entero ? 0.32 : 0.75, entero ? 0 : 0.25, distancia, donde, tiempo);
        if (e.cual !== 'explosivo') escena.particulas.astillar(e.pos, e.vel, entero ? volumen * 0.4 : volumen, color, conVidrio);
        camara.sacudir((entero ? 0.06 : 0.3) * (20 / (20 + distancia)));
      } else if (e.clase === 'bonus') {
        const color = COLOR_BONUS[e.cual];
        escena.gastar(e.id);
        escena.fuego.anillo(e.pos, color, 26);
        sonido.turbo();
        const nombre = { cohetes: 'COHETES', iman: 'IMÁN', valores: `${sim.creditosExtra} créditos`, energia: 'ENERGÍA LLENA' }[e.cual];
        hud.gritar(e.pos, nombre, color);
        if (e.cual === 'valores') escena.particulas.billetes(e.pos);
      } else if (e.clase === 'cohete') {
        cohetes.push({ desde: new THREE.Vector3(e.desde.x, e.desde.y + 1.5, e.desde.z), objetivo: e.objetivo, t: -e.espera, dura: e.dura, tamano: 0.34 });
      } else if (e.clase === 'roca') {
        cohetes.push({ desde: new THREE.Vector3(e.desde.x, e.desde.y, e.desde.z), objetivo: { pos: e.hasta }, t: -e.espera, dura: e.dura, tamano: 1.1 });
      } else if (e.clase === 'rayo') {
        // Descarga entre vehículos y otra que baja del cielo.
        escena.rayos.lanzar(e.desde, e.hasta, 0xcfeeff, 0.6, 0.26);
        escena.rayos.lanzar({ x: e.hasta.x + 4, y: e.hasta.y + 38, z: e.hasta.z - 3 }, e.hasta, 0x6fb0ff, 0.6, 0.55, 2.6);
        sonido.rayo(ubicar(e.hasta).donde);
        camara.sacudir(0.25);
      } else if (e.clase === 'accionAuto') {
        const { accion } = AUTOS[e.cual];
        hud.gritar(e.pos, accion.toUpperCase(), COLOR_ACCION[e.cual]);
        if (e.cual === 'titan') {
          sonido.retumbo();
          for (const [r, t] of [[20, 0.5], [34, 0.8], [46, 1.1]] as const) escena.fuego.anillo(e.pos, COLOR_ACCION.titan, r, t);
          camara.sacudir(1);
        } else if (e.cual === 'volcan') sonido.retumbo();
        else if (e.cual === 'tractor' || e.cual === 'bravio' || e.cual === 'centella') sonido.turbo();
        else if (e.cual === 'ejecutivo') sonido.rayo(0, 1.8);
      } else if (e.clase === 'barraLlena') {
        sonido.barraLlena();
      } else if (e.clase === 'detonacion') {
        desdeDetonacion = 0;
        sonido.explosion(2.2, 0, 0, tiempo);
        escena.fuego.explotar(e.pos, 1, 0x35e0ff, 1.7);
        escena.particulas.desarmar(e.pos, 2, sim.jugador.color);
        camara.sacudir(1);
        camara.empujar(14);
      } else if (e.clase === 'fin') {
        const r = registrar(partida, 'avenidas', sim.marcador.total, sim.creditosExtra);
        guardar(almacen, partida);
        hud.resultado(sim, e.motivo === 'sinImpacto', r);
        hud.pantalla('final');
        if (document.pointerLockElement) document.exitPointerLock();
      } else {
        const fuerza = Math.min(1, e.cambio / 17);
        const { distancia, donde } = ubicar(e.pos);
        const peso = Math.min(1, e.masa / 14000);
        sonido.golpe(fuerza, peso, distancia, donde, tiempo);
        if (e.cambio > 4) escena.abollar(e.id, e.cambio);
        // Los pesados mueven la cámara aunque cambien poco de velocidad.
        const empuje = Math.min(1, fuerza * (0.5 + peso * 2.2));
        camara.sacudir((empuje * (e.id === ID_JUGADOR ? 0.75 : 0.45) * 22) / (22 + distancia));
        if (e.cambio > 3.5) escena.particulas.golpe(e.pos, e.vel, fuerza, peso, e.color);
      }
    }
    sim.eventos.length = 0;
  }

  /** La instrucción que viene al caso en este momento, si la hay. */
  function consejoDelMomento(): Consejo | null {
    if (estado !== 'jugando') return null;
    if (sim.fase === 'vista') return 'arrancar';
    if (sim.fase === 'aproximacion' && sim.tiempoFase > 0.4) return 'nitro';
    if (sim.fase !== 'choque') return null;
    if (sim.carga >= 1) return 'explosion';
    if (sim.control <= 0) return null;
    return desdeImpacto > 3.2 ? 'bonus' : desdeImpacto > 0.4 ? 'control' : null;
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
    const corre = estado !== 'pausa' && estado !== 'garaje';
    if (estado === 'garaje') garaje.actualizar(dt, window.innerWidth / window.innerHeight);

    const t0 = performance.now();
    let tiempo = 1;
    if (corre) {
      entrada.leer(sim.mandos);
      sim.rumboCamara = camara.direccion;
      reloj += dt;
      desdeImpacto += dt;
      desdeDetonacion += dt;
      if (sim.fase === 'choque') tiempo = Math.min(camaraLenta(desdeImpacto), desdeDetonacion < 0.3 ? 0.25 : 1);
      acumulado += dt * tiempo;
      while (acumulado >= DT) {
        sim.paso();
        acumulado -= DT;
      }
      if (sim.nitroActivo && !conNitro) {
        sonido.turbo();
        camara.empujar(6);
      }
      conNitro = sim.nitroActivo;
      atenderEventos(tiempo);
      if (estado === 'menu' && sim.tiempoFase > 60) sim.reiniciar('vista');
      if (estado === 'jugando' && sim.fase === 'vista' && sim.tiempoFase > PARTIDA.vistaPrevia) empezar('aproximacion');
    }
    const t1 = performance.now();

    if (corre) {
      escena.actualizar(acumulado / DT);
      avivar(dt * tiempo);
      volarCohetes(dt * tiempo);
      animarAccion(dt * tiempo);
      escena.animar(reloj);
      escena.particulas.actualizar(dt * tiempo, ajustes.gravedad);
      escena.fuego.actualizar(dt * tiempo, camara.cam.position);
      sonido.actualizar(
        estado === 'jugando' && sim.fase === 'aproximacion',
        sim.velocidadJugador / sim.velocidadAuto, sim.mandos.acelerar, sim.turbo > 0 || sim.nitroActivo, sim.nitroActivo, tiempo,
      );
      camara.actualizar(dt, sim, escena.posJugador, escena.rotJugador);
      if (sim.fase === 'vista' || sim.fase === 'prueba') escena.enfocarSombras(0, 0);
      else escena.enfocarSombras(escena.posJugador.x, escena.posJugador.z - 18);
      hud.actualizar(dt, sim, camara.cam, window.innerWidth, window.innerHeight);
      consejos.actualizar(dt, consejoDelMomento());
      hud.avisar(consejos.actual);
    }
    if (!dibujar) return;
    panel.gpu.empezar();
    if (estado === 'garaje') escena.renderer.render(garaje.escena, garaje.camara);
    else escena.renderer.render(escena.escena, camara.cam);
    panel.gpu.terminar();
    const t2 = performance.now();

    if (panel.registrar(real, t1 - t0, t2 - t1)) {
      abrirInicio();
    }
  }

  escena.cambiarAuto(partida.auto);
  abrirInicio();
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
    Object.assign(window, { carambola: { sim, avanzar, reanudar, partida } });
  }
}

arrancar().catch((error: unknown) => {
  console.error(error);
  document.getElementById('cargando')!.textContent =
    'El juego no pudo iniciar. Actualiza tu navegador y revisa que la aceleración por hardware esté activada.';
});
