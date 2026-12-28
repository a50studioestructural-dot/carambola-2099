import type { Mandos } from '../sim/simulacion';

/** Teclado de manejo. Usa la posición física de la tecla, no la letra. */
export class Entrada {
  private readonly teclas = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.teclas.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.teclas.delete(e.code));
    window.addEventListener('blur', () => this.teclas.clear());
  }

  leer(m: Mandos): void {
    const t = (...codigos: string[]) => (codigos.some((c) => this.teclas.has(c)) ? 1 : 0);
    m.acelerar = t('KeyW', 'ArrowUp');
    m.frenar = t('KeyS', 'ArrowDown');
    m.girar = t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft');
    m.frenoMano = t('Space') === 1;
  }
}
