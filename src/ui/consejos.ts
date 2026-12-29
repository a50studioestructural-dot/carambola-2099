/** Instrucciones al centro de la pantalla. Cada una aparece una sola vez y no vuelve a salir. */
export const CONSEJOS = {
  arrancar: { texto: 'Pulsa W para arrancar', dura: 5 },
  nitro: { texto: 'Mantén Shift: nitro', dura: 2.2 },
  control: { texto: 'Mueve tu auto con WASD', dura: 2.5 },
  bonus: { texto: 'Choca los que traen un rombo', dura: 3 },
  explosion: { texto: 'Clic: EXPLOSIÓN', dura: 4 },
} as const;

export type Consejo = keyof typeof CONSEJOS;
type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

const CLAVE = 'carambola2099:consejos';

export class Consejos {
  actual: Consejo | null = null;
  private resta = 0;
  private readonly vistos = new Set<string>();
  private readonly almacen: Almacen | null;

  constructor(almacen: Almacen | null) {
    this.almacen = almacen;
    try {
      const x: unknown = JSON.parse(almacen?.getItem(CLAVE) ?? '[]');
      if (Array.isArray(x)) for (const c of x) this.vistos.add(String(c));
    } catch { /* guardado dañado o bloqueado: se muestran otra vez */ }
  }

  /** pide: el consejo que viene al caso en este momento, o null. */
  actualizar(dt: number, pide: Consejo | null): void {
    // Si ya no viene al caso, se quita antes de tiempo.
    if (this.actual && ((this.resta -= dt) <= 0 || pide !== this.actual)) this.actual = null;
    if (this.actual || !pide || this.vistos.has(pide)) return;
    this.actual = pide;
    this.resta = CONSEJOS[pide].dura;
    this.vistos.add(pide);
    try {
      this.almacen?.setItem(CLAVE, JSON.stringify([...this.vistos]));
    } catch { /* sin guardado, solo se recuerda durante esta visita */ }
  }
}
