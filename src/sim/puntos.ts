import { PUNTUACION } from '../config/puntuacion';
import { TIPOS, VEHICULOS, type TipoVehiculo } from '../config/vehiculos';
import { Combo } from './combo';

export interface RenglonPuntos {
  tipo: TipoVehiculo;
  cantidad: number;
  puntos: number;
}

/**
 * Valor extra por la posición en la carambola. Eslabón 1: lo golpeé yo; 2: lo golpeó
 * uno que yo golpeé; y así. Cada eslabón vale más que el anterior.
 */
export function valorCarambola(eslabon: number): number {
  const e = Math.min(PUNTUACION.carambolaMax, Math.max(1, eslabon));
  return 1 + PUNTUACION.bonoCarambola * (e - 1);
}

/** Lleva la cuenta de un intento. Cada vehículo cuenta una sola vez. */
export class Marcador {
  readonly combo = new Combo();
  /** Suma de los valores base de los vehículos. */
  base = 0;
  /** Lo que agregaron las carambolas y los golpes con impulso. */
  bonos = 0;
  /** Vuelos, pipas y vehículos bonus. */
  acciones = 0;
  /** Postes, barriles, robots y demás mobiliario roto. */
  objetos = 0;
  puntosObjetos = 0;
  carambolaMayor = 0;
  private vistos = new Map<number, TipoVehiculo>();

  get vehiculos(): number {
    return this.vistos.size;
  }

  get subtotal(): number {
    return this.base + this.bonos + this.acciones + this.puntosObjetos;
  }

  get total(): number {
    return Math.round(this.subtotal * this.combo.multiplicador);
  }

  /** Registra un golpe y devuelve los puntos ganados sin multiplicar (0 si ya había contado). */
  golpear(id: number, tipo: TipoVehiculo, eslabon = 1, conImpulso = false): number {
    if (this.vistos.has(id)) return 0;
    this.vistos.set(id, tipo);
    const base = VEHICULOS[tipo].puntos;
    const puntos = Math.round(base * valorCarambola(eslabon) * (conImpulso ? 1 + PUNTUACION.bonoImpulso : 1));
    this.base += base;
    this.bonos += puntos - base;
    this.carambolaMayor = Math.max(this.carambolaMayor, eslabon);
    return puntos;
  }

  sumarAccion(puntos: number): void {
    this.acciones += Math.round(puntos);
  }

  romper(puntos: number): void {
    this.objetos++;
    this.puntosObjetos += puntos;
  }

  desglose(): RenglonPuntos[] {
    return TIPOS.map((tipo) => {
      let cantidad = 0;
      for (const t of this.vistos.values()) if (t === tipo) cantidad++;
      return { tipo, cantidad, puntos: cantidad * VEHICULOS[tipo].puntos };
    }).filter((r) => r.cantidad > 0);
  }

  reiniciar(): void {
    this.vistos.clear();
    this.combo.reiniciar();
    this.base = this.bonos = this.acciones = this.carambolaMayor = this.objetos = this.puntosObjetos = 0;
  }
}
