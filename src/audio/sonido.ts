import { ajustes } from '../config/ajustes';
import { sintetizarAviso, sintetizarEco, sintetizarExplosion, sintetizarMetal, sintetizarRayo, sintetizarRetumbo, sintetizarTurbo, sintetizarVidrio } from './sintesis';

const MAX_VOCES = 34;

interface Motor {
  bajo: OscillatorNode;
  alto: OscillatorNode;
  filtro: BiquadFilterNode;
  nivel: GainNode;
  viento: GainNode;
}

/**
 * Mezcla del juego. Los golpes pasan por un filtro que se cierra en cámara lenta,
 * por saturación (los engorda), por el eco de la ciudad y por un limitador.
 */
export class Sonido {
  private ctx: AudioContext | null = null;
  private salida!: GainNode;
  private volumen!: GainNode;
  private efectos!: BiquadFilterNode;
  private motor: Motor | null = null;
  private metal: AudioBuffer[] = [];
  private explosiones: AudioBuffer[] = [];
  private vidrio!: AudioBuffer;
  private turboB!: AudioBuffer;
  private avisoB!: AudioBuffer;
  private rayoB!: AudioBuffer;
  private retumboB!: AudioBuffer;
  private voces = 0;
  private ultimo = 0;
  private ultimoRoce = 0;

  /** El navegador solo permite sonido después de un clic o una tecla. */
  activar(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const hz = ctx.sampleRate;
    const aBuffer = (s: Float32Array): AudioBuffer => {
      const b = ctx.createBuffer(1, s.length, hz);
      b.getChannelData(0).set(s);
      return b;
    };
    this.metal = [11, 23, 37, 58].map((x) => aBuffer(sintetizarMetal(hz, x)));
    this.explosiones = [5, 14, 29].map((x) => aBuffer(sintetizarExplosion(hz, x)));
    this.vidrio = aBuffer(sintetizarVidrio(hz));
    this.turboB = aBuffer(sintetizarTurbo(hz));
    this.avisoB = aBuffer(sintetizarAviso(hz));
    this.rayoB = aBuffer(sintetizarRayo(hz));
    this.retumboB = aBuffer(sintetizarRetumbo(hz));

    this.salida = ctx.createGain();
    const limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -14;
    limitador.knee.value = 8;
    limitador.ratio.value = 14;
    limitador.attack.value = 0.003;
    limitador.release.value = 0.22;
    // El volumen va después del limitador; antes, el limitador compensaría la reducción.
    this.volumen = ctx.createGain();
    this.volumen.gain.value = ajustes.volumen * 1.25;
    this.salida.connect(limitador).connect(this.volumen).connect(ctx.destination);

    this.efectos = ctx.createBiquadFilter();
    this.efectos.type = 'lowpass';
    this.efectos.frequency.value = 18000;
    const saturar = ctx.createWaveShaper();
    const curva = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) curva[i] = Math.tanh((i / 512 - 1) * 1.9) / Math.tanh(1.9);
    saturar.curve = curva;
    const cuerpo = ctx.createBiquadFilter();
    cuerpo.type = 'lowshelf';
    cuerpo.frequency.value = 130;
    cuerpo.gain.value = 5;
    this.efectos.connect(saturar).connect(cuerpo).connect(this.salida);

    const ir = ctx.createBuffer(2, Math.floor(hz * 2.4), hz);
    for (const c of [0, 1]) ir.getChannelData(c).set(sintetizarEco(hz, c));
    const eco = ctx.createConvolver();
    eco.buffer = ir;
    const nivelEco = ctx.createGain();
    nivelEco.gain.value = 0.5;
    cuerpo.connect(eco).connect(nivelEco).connect(this.salida);
    this.motor = this.crearMotor(ctx);
  }

  private crearMotor(ctx: AudioContext): Motor {
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 3;
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    const crear = (tipo: OscillatorType, g: number) => {
      const o = ctx.createOscillator();
      o.type = tipo;
      const v = ctx.createGain();
      v.gain.value = g;
      o.connect(v).connect(filtro);
      o.start();
      return o;
    };
    const bajo = crear('sawtooth', 0.5);
    const alto = crear('square', 0.22);
    filtro.connect(nivel).connect(this.salida);

    const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 700;
    banda.Q.value = 0.6;
    const viento = ctx.createGain();
    viento.gain.value = 0;
    fuente.connect(banda).connect(viento).connect(this.salida);
    fuente.start();
    return { bajo, alto, filtro, nivel, viento };
  }

  pausar(): void {
    void this.ctx?.suspend();
  }

  /** Se llama en cada cuadro. rapidez 0 a 1.4; acelera 0 a 1; tiempo = velocidad del juego. */
  actualizar(encendido: boolean, rapidez: number, acelera: number, turbo: boolean, nitro: boolean, tiempo: number): void {
    const { ctx, motor } = this;
    if (!ctx || !motor) return;
    const t = ctx.currentTime;
    this.volumen.gain.setTargetAtTime(ajustes.volumen * 1.25, t, 0.03);
    this.efectos.frequency.setTargetAtTime(tiempo < 0.9 ? 700 + 5200 * tiempo : 18000, t, tiempo < 0.9 ? 0.05 : 0.18);
    // Cinco marchas: el tono sube y cae, como un motor que cambia.
    const marcha = Math.min(4.999, rapidez * 5);
    const vuelta = 0.45 + 0.55 * (marcha % 1) + Math.floor(marcha) * 0.07;
    const f = 44 + 92 * vuelta + (turbo ? 30 : 0);
    motor.bajo.frequency.setTargetAtTime(f, t, 0.05);
    motor.alto.frequency.setTargetAtTime(f * 1.503, t, 0.05);
    motor.filtro.frequency.setTargetAtTime(260 + 900 * vuelta * (0.4 + 0.6 * acelera) + (turbo ? 1100 : 0), t, 0.06);
    motor.nivel.gain.setTargetAtTime(encendido ? 0.1 + 0.1 * acelera + (turbo ? 0.06 : 0) : 0, t, encendido ? 0.08 : 0.03);
    motor.viento.gain.setTargetAtTime((encendido ? 0.16 * rapidez * rapidez : 0) + (nitro ? 0.4 : 0), t, nitro ? 0.04 : 0.1);
  }

  /** fuerza 0 a 1; peso 0 (ligero) a 1 (tráiler); lado -1 a 1. */
  golpe(fuerza: number, peso: number, distancia: number, lado: number, tiempo: number): void {
    const { ctx } = this;
    if (!ctx || this.voces >= MAX_VOCES) return;
    const nivel = (fuerza * 45) / (45 + distancia);
    if (nivel < 0.03) return;
    // Golpes casi simultáneos: solo pasan los que destacan.
    if (ctx.currentTime - this.ultimo < 0.03 && fuerza < 0.6) return;
    this.ultimo = ctx.currentTime;
    const lento = 0.6 + 0.4 * tiempo;
    const azar = 0.88 + Math.random() * 0.26;
    const metal = this.metal[Math.floor(Math.random() * this.metal.length)]!;
    this.tocar(metal, nivel, (1.1 - peso * 0.5) * azar * lento, lado);
    if (fuerza > 0.3) this.tocar(this.vidrio, nivel * 0.45, azar * lento, lado, 0.03);
    // Un golpe fuerte lleva debajo el cuerpo grave de una explosión, a menor volumen.
    if (fuerza > 0.5) this.tocar(this.explosiones[0]!, nivel * 0.5, (1.5 - peso * 0.5) * lento, lado * 0.4);
  }

  explosion(tamano: number, distancia: number, lado: number, tiempo: number): void {
    if (!this.ctx) return;
    const b = this.explosiones[Math.floor(Math.random() * this.explosiones.length)]!;
    this.tocar(b, (1.25 * tamano * 75) / (75 + distancia), (1.12 - 0.2 * tamano) * (0.85 + Math.random() * 0.3) * (0.7 + 0.3 * tiempo), lado * 0.7);
  }

  turbo(): void {
    if (this.ctx) this.tocar(this.turboB, 0.9, 1, 0);
  }

  rayo(lado: number, tono = 1): void {
    if (this.ctx) this.tocar(this.rayoB, 0.8, tono * (0.9 + Math.random() * 0.25), lado);
  }

  retumbo(): void {
    if (this.ctx) this.tocar(this.retumboB, 1.2, 1, 0);
  }

  barraLlena(): void {
    if (this.ctx) this.tocar(this.avisoB, 0.45, 1, 0);
  }

  roce(fuerza: number, lado: number): void {
    const { ctx } = this;
    if (!ctx || ctx.currentTime - this.ultimoRoce < 0.07) return;
    this.ultimoRoce = ctx.currentTime;
    this.tocar(this.metal[1]!, 0.12 + 0.12 * fuerza, 1.7 + Math.random() * 0.6, lado, 0, 0.12);
  }

  private tocar(buffer: AudioBuffer, nivel: number, tono: number, lado: number, retraso = 0, corte = 0): void {
    const ctx = this.ctx!;
    if (this.voces >= MAX_VOCES) return;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.playbackRate.value = tono;
    const g = ctx.createGain();
    g.gain.value = Math.min(1.5, nivel);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, lado));
    fuente.connect(g).connect(pan).connect(this.efectos);
    this.voces++;
    fuente.onended = () => {
      this.voces--;
      pan.disconnect();
    };
    const t = ctx.currentTime + retraso;
    fuente.start(t);
    if (corte > 0) {
      g.gain.setTargetAtTime(0, t + corte * 0.5, corte * 0.3);
      fuente.stop(t + corte * 2);
    }
  }
}
