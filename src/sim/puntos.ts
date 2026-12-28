import { TIPOS, VEHICULOS, type TipoVehiculo } from '../config/vehiculos';

export interface RenglonPuntos {
  tipo: TipoVehiculo;
  cantidad: number;
  puntos: number;
}

/** Lleva la cuenta de un intento. Cada vehículo cuenta una sola vez. */
export class Marcador {
  private vistos = new Map<number, TipoVehiculo>();
  total = 0;

  get vehiculos(): number {
    return this.vistos.size;
  }

  /** Registra un golpe y devuelve los puntos ganados (0 si ya había contado). */
  golpear(id: number, tipo: TipoVehiculo): number {
    if (this.vistos.has(id)) return 0;
    this.vistos.set(id, tipo);
    const p = VEHICULOS[tipo].puntos;
    this.total += p;
    return p;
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
    this.total = 0;
  }
}
