import type { WebGLRenderer } from 'three';
import { AJUSTES_INICIALES, CONTROLES_AJUSTE, ajustes } from '../config/ajustes';
import type { Simulacion } from '../sim/simulacion';

interface Muestra { cuadro: number; fisica: number; dibujo: number }

export interface Resumen {
  fps: number;
  /** Fps del 1 % de cuadros más lentos: mide los tirones. */
  fpsPeor: number;
  fisica: number;
  fisicaMax: number;
  dibujo: number;
  gpu: number | null;
}

export function resumir(muestras: readonly Muestra[], gpu: number | null): Resumen {
  const n = muestras.length || 1;
  const suma = (f: (m: Muestra) => number) => muestras.reduce((s, m) => s + f(m), 0) / n;
  const orden = muestras.map((m) => m.cuadro).sort((a, b) => b - a);
  const peores = orden.slice(0, Math.max(1, Math.ceil(orden.length / 100)));
  const lento = peores.reduce((s, x) => s + x, 0) / (peores.length || 1);
  return {
    fps: 1000 / (suma((m) => m.cuadro) || 1000),
    fpsPeor: 1000 / (lento || 1000),
    fisica: suma((m) => m.fisica),
    fisicaMax: muestras.reduce((s, m) => Math.max(s, m.fisica), 0),
    dibujo: suma((m) => m.dibujo),
    gpu,
  };
}

/** Tiempo real de la tarjeta gráfica, si el navegador lo permite. */
class RelojGpu {
  private readonly gl: WebGL2RenderingContext;
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private pendientes: WebGLQuery[] = [];
  private activa: WebGLQuery | null = null;
  ms: number | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }

  empezar(): void {
    if (!this.ext || this.pendientes.length > 4) return;
    this.activa = this.gl.createQuery();
    if (this.activa) this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.activa);
  }

  terminar(): void {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.activa) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      this.pendientes.push(this.activa);
      this.activa = null;
    }
    const q = this.pendientes[0];
    if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const x = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        this.ms = this.ms === null ? x : this.ms * 0.93 + x * 0.07;
      }
      gl.deleteQuery(q);
      this.pendientes.shift();
    }
  }
}

const f1 = (x: number) => x.toFixed(1);
const f2 = (x: number) => x.toFixed(2);

/** Panel F3: mediciones, reporte para copiar, prueba de carga y ajustes del choque. */
export class Panel {
  visible = false;
  readonly gpu: RelojGpu;
  private readonly raiz = document.getElementById('panel')!;
  private readonly datos = document.getElementById('panel-datos')!;
  private readonly estado = document.getElementById('panel-estado')!;
  private readonly muestras: Muestra[] = [];
  private prueba: { muestras: Muestra[]; resta: number; resumen: string } | null = null;
  private ultimaPrueba = 'no realizada';
  private refresco = 0;
  private readonly renderer: WebGLRenderer;
  private readonly sim: Simulacion;

  constructor(renderer: WebGLRenderer, sim: Simulacion, alProbar: () => void) {
    this.renderer = renderer;
    this.sim = sim;
    this.gpu = new RelojGpu(renderer.getContext() as WebGL2RenderingContext);
    document.getElementById('copiar')!.addEventListener('click', () => void this.copiar());
    document.getElementById('probar')!.addEventListener('click', () => {
      this.prueba = { muestras: [], resta: 10, resumen: '' };
      this.estado.textContent = 'Probando durante 10 segundos…';
      alProbar();
    });
    document.getElementById('restaurar')!.addEventListener('click', () => {
      Object.assign(ajustes, AJUSTES_INICIALES);
      this.crearControles();
    });
    this.crearControles();
  }

  alternar(): void {
    this.visible = !this.visible;
    this.raiz.hidden = !this.visible;
  }

  /** Devuelve true en el cuadro en que termina la prueba de carga. */
  registrar(cuadro: number, fisica: number, dibujo: number): boolean {
    // Con la pestaña oculta el navegador detiene el juego: ese hueco no es un cuadro lento.
    if (cuadro > 1000) return false;
    const m = { cuadro, fisica, dibujo };
    this.muestras.push(m);
    if (this.muestras.length > 240) this.muestras.shift();
    this.refresco -= cuadro;
    if (this.visible && this.refresco <= 0) {
      this.refresco = 250;
      this.datos.textContent = this.lineas(resumir(this.muestras, this.gpu.ms)).join('\n');
    }
    if (!this.prueba) return false;
    this.prueba.muestras.push(m);
    this.prueba.resta -= cuadro / 1000;
    if (this.prueba.resta > 0) return false;
    // Los primeros cuadros incluyen el arranque; no representan la prueba.
    const r = resumir(this.prueba.muestras.slice(5), this.gpu.ms);
    this.ultimaPrueba = `${f1(r.fps)} fps, peores ${f1(r.fpsPeor)} fps, física ${f2(r.fisica)} ms (máx. ${f2(r.fisicaMax)}), dibujo ${f2(r.dibujo)} ms`;
    this.estado.textContent = `Prueba de carga: ${this.ultimaPrueba}`;
    this.prueba = null;
    return true;
  }

  private lineas(r: Resumen): string[] {
    const i = this.renderer.info.render;
    return [
      `Fps               ${f1(r.fps)}  (peores: ${f1(r.fpsPeor)})`,
      `Física            ${f2(r.fisica)} ms  (máx. ${f2(r.fisicaMax)})`,
      `Dibujo procesador ${f2(r.dibujo)} ms`,
      `Dibujo tarjeta    ${r.gpu === null ? 'no disponible' : f2(r.gpu) + ' ms'}`,
      `Vehículos activos ${this.sim.activos}  (física libre: ${this.sim.conFisicaLibre})`,
      `Triángulos        ${i.triangles.toLocaleString('es-MX')} en ${i.calls} llamadas`,
    ];
  }

  private reporte(): string {
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const tarjeta = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const cambios = CONTROLES_AJUSTE.filter((c) => ajustes[c.clave] !== AJUSTES_INICIALES[c.clave]).map((c) => `${c.clave}=${ajustes[c.clave]}`);
    const lienzo = this.renderer.domElement;
    return [
      `CARAMBOLA 2099, reporte (versión ${__VERSION__})`,
      ...this.lineas(resumir(this.muestras, this.gpu.ms)),
      `Prueba de carga   ${this.sim.trafico.length} vehículos: ${this.ultimaPrueba}`,
      `Resolución        ${lienzo.width} x ${lienzo.height}`,
      `Tarjeta           ${tarjeta}`,
      `Núcleos           ${navigator.hardwareConcurrency}`,
      `Ajustes cambiados ${cambios.length ? cambios.join(', ') : 'ninguno'}`,
    ].join('\n');
  }

  private async copiar(): Promise<void> {
    const texto = this.reporte();
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const t = document.createElement('textarea');
      t.value = texto;
      document.body.append(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    this.estado.textContent = 'Reporte copiado. Pégalo en el chat con Ctrl+V.';
  }

  private crearControles(): void {
    const caja = document.getElementById('panel-ajustes')!;
    caja.replaceChildren(
      ...CONTROLES_AJUSTE.map((c) => {
        const fila = document.createElement('label');
        const nombre = document.createElement('span');
        const valor = document.createElement('output');
        const barra = document.createElement('input');
        nombre.textContent = c.nombre;
        barra.type = 'range';
        barra.min = String(c.min);
        barra.max = String(c.max);
        barra.step = String(c.paso);
        barra.value = String(ajustes[c.clave]);
        valor.textContent = barra.value;
        barra.addEventListener('input', () => {
          ajustes[c.clave] = Number(barra.value);
          valor.textContent = barra.value;
        });
        fila.append(nombre, valor, barra);
        return fila;
      }),
    );
  }
}
