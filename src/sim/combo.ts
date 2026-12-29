import { PUNTUACION } from '../config/puntuacion';

export type AccionCombo = keyof typeof PUNTUACION.combo.sube;

/**
 * Multiplicador por encadenar acciones con menos de 3 s entre ellas.
 * La primera acción abre la cadena; las siguientes suben el multiplicador.
 *
 * - En CRUCE y CAOS (seCorta = false) lo ganado no se pierde: todo el intento es un evento.
 * - En LIBRE (seCorta = true), al pasar la ventana el combo termina y vuelve a x1.
 */
export class Combo {
  readonly seCorta: boolean;
  multiplicador = 1;
  /** Acciones de la cadena actual. */
  cadena = 0;
  /** Segundos que quedan para encadenar la siguiente. */
  resta = 0;

  constructor(seCorta = false) {
    this.seCorta = seCorta;
  }

  accion(cual: AccionCombo): void {
    const { ventana, max, sube } = PUNTUACION.combo;
    if (this.resta > 0) this.multiplicador = Math.min(max, this.multiplicador + sube[cual]);
    this.cadena++;
    this.resta = ventana;
  }

  /** Avanza el tiempo. Devuelve true justo cuando el combo termina. */
  avanzar(dt: number): boolean {
    if (this.resta <= 0) return false;
    this.resta -= dt;
    if (this.resta > 0) return false;
    this.resta = 0;
    this.cadena = 0;
    if (this.seCorta) this.multiplicador = 1;
    return true;
  }

  reiniciar(): void {
    this.multiplicador = 1;
    this.cadena = 0;
    this.resta = 0;
  }
}
