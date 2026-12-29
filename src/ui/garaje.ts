import { AUTOS, IDS_AUTO, type DatosAuto, type IdAuto } from '../config/autos';
import { CRUCES, NOMBRE_MEDALLA } from '../config/progreso';
import type { Partida } from '../guardado/guardado';
import { comprar } from '../guardado/progreso';
import { numero } from './hud';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Barras del auto, como fracción del mejor de todos. */
const MEDIDAS: [string, (a: DatosAuto) => number][] = [
  ['Peso', (a) => a.masa], ['Velocidad', (a) => a.velocidad], ['Aceleración', (a) => a.aceleracion],
  ['Manejo', (a) => a.manejo], ['Vuelo', (a) => a.vuelo], ['Explosión', (a) => a.explosion],
];
const TOPES = MEDIDAS.map(([, f]) => Math.max(...IDS_AUTO.map((id) => f(AUTOS[id]))));

/** Menú del garaje: ver, comprar y elegir auto. */
export class MenuGaraje {
  actual: IdAuto = 'relampago';
  private readonly partida: Partida;
  private readonly alVer: (id: IdAuto) => void;
  private readonly alUsar: (id: IdAuto) => void;
  private readonly alGuardar: () => void;

  constructor(partida: Partida, acciones: { ver: (id: IdAuto) => void; usar: (id: IdAuto) => void; guardar: () => void }) {
    this.partida = partida;
    this.alVer = acciones.ver;
    this.alUsar = acciones.usar;
    this.alGuardar = acciones.guardar;
    $('garaje-antes').addEventListener('click', () => this.pasar(-1));
    $('garaje-despues').addEventListener('click', () => this.pasar(1));
    $('garaje-accion').addEventListener('click', () => this.accion());
    $('garaje-stats').replaceChildren(...MEDIDAS.map(([nombre]) => {
      const fila = document.createElement('div');
      const texto = document.createElement('span');
      const barra = document.createElement('div');
      texto.textContent = nombre;
      barra.className = 'barra';
      barra.append(document.createElement('i'));
      fila.append(texto, barra);
      return fila;
    }));
  }

  abrir(id: IdAuto): void {
    this.actual = id;
    this.pintar();
  }

  pasar(paso: number): void {
    this.actual = IDS_AUTO[(IDS_AUTO.indexOf(this.actual) + paso + IDS_AUTO.length) % IDS_AUTO.length]!;
    this.pintar();
  }

  accion(): void {
    if (!this.partida.autos.includes(this.actual) && !comprar(this.partida, this.actual)) return;
    this.partida.auto = this.actual;
    this.alGuardar();
    this.alUsar(this.actual);
    this.pintar();
  }

  private pintar(): void {
    const a = AUTOS[this.actual];
    const p = this.partida;
    const mio = p.autos.includes(this.actual);
    $('garaje-creditos').textContent = `${numero(p.creditos)} créditos`;
    $('garaje-clase').textContent = `${a.clase}, ${IDS_AUTO.indexOf(this.actual) + 1} de ${IDS_AUTO.length}`;
    $('garaje-nombre').textContent = a.nombre;
    $('garaje-texto').textContent = a.descripcion;
    const nombre = document.createElement('b');
    nombre.textContent = a.accion;
    $('garaje-especial').replaceChildren(nombre, a.accionTexto);
    [...$('garaje-stats').querySelectorAll('i')].forEach((b, i) => { b.style.transform = `scaleX(${MEDIDAS[i]![1](a) / TOPES[i]!})`; });
    const boton = $<HTMLButtonElement>('garaje-accion');
    const falta = a.precio === undefined ? 0 : a.precio - p.creditos;
    boton.disabled = mio ? p.auto === this.actual : a.precio === undefined || falta > 0;
    boton.textContent = mio ? (p.auto === this.actual ? 'En uso' : 'Usar') : a.precio !== undefined ? `Comprar por ${numero(a.precio)}` : `Medalla de ${NOMBRE_MEDALLA[a.medalla!].toLowerCase()}`;
    $('garaje-nota').textContent = mio ? '' : a.medalla ? `Se gana con ${numero(CRUCES.avenidas.medallas[a.medalla])} puntos en ${CRUCES.avenidas.nombre}` : falta > 0 ? `Te faltan ${numero(falta)} créditos` : '';
    this.alVer(this.actual);
  }
}
