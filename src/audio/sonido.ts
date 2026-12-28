import { ajustes } from '../config/ajustes';
import { sintetizarGrave, sintetizarMetal, sintetizarVidrio } from './sintesis';

const MAX_VOCES = 26;

export class Sonido {
  private ctx: AudioContext | null = null;
  private salida: GainNode | null = null;
  private metal: AudioBuffer[] = [];
  private grave: AudioBuffer | null = null;
  private vidrio: AudioBuffer | null = null;
  private voces = 0;
  private ultimo = 0;

  /** El navegador solo permite sonido después de un clic o una tecla. */
  activar(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.salida = ctx.createGain();
    const limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -12;
    limitador.ratio.value = 9;
    limitador.attack.value = 0.002;
    limitador.release.value = 0.18;
    this.salida.connect(limitador).connect(ctx.destination);
    const aBuffer = (s: Float32Array): AudioBuffer => {
      const b = ctx.createBuffer(1, s.length, ctx.sampleRate);
      b.getChannelData(0).set(s);
      return b;
    };
    this.metal = [11, 23, 37, 58].map((x) => aBuffer(sintetizarMetal(ctx.sampleRate, x)));
    this.grave = aBuffer(sintetizarGrave(ctx.sampleRate));
    this.vidrio = aBuffer(sintetizarVidrio(ctx.sampleRate));
  }

  pausar(): void {
    void this.ctx?.suspend();
  }

  /**
   * fuerza 0 a 1; peso 0 (ligero) a 1 (tráiler); lado -1 a 1; tiempo = velocidad del juego.
   */
  golpe(fuerza: number, peso: number, distancia: number, lado: number, tiempo: number): void {
    const { ctx, salida } = this;
    if (!ctx || !salida || this.voces >= MAX_VOCES) return;
    const nivel = (fuerza ** 1.3 * 26) / (26 + distancia);
    if (nivel < 0.012) return;
    // Golpes casi simultáneos: solo pasan los que destacan.
    if (ctx.currentTime - this.ultimo < 0.025 && fuerza < 0.6) return;
    this.ultimo = ctx.currentTime;
    salida.gain.value = ajustes.volumen;
    const lento = 0.55 + 0.45 * tiempo;
    const azar = 0.9 + Math.random() * 0.22;
    const metal = this.metal[Math.floor(Math.random() * this.metal.length)]!;
    this.tocar(metal, nivel, (1.12 - peso * 0.5) * azar * lento, lado);
    if (fuerza > 0.16) this.tocar(this.grave!, nivel * (0.75 + peso * 0.6), (1.15 - peso * 0.4) * lento, lado * 0.4);
    if (fuerza > 0.4) this.tocar(this.vidrio!, nivel * 0.4, azar * lento, lado, 0.03);
  }

  private tocar(buffer: AudioBuffer, nivel: number, tono: number, lado: number, retraso = 0): void {
    const ctx = this.ctx!;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.playbackRate.value = tono;
    const g = ctx.createGain();
    g.gain.value = Math.min(1.2, nivel);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, lado));
    fuente.connect(g).connect(pan).connect(this.salida!);
    this.voces++;
    fuente.onended = () => {
      this.voces--;
      pan.disconnect();
    };
    fuente.start(ctx.currentTime + retraso);
  }
}
